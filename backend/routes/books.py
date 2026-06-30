from flask import Blueprint, request, jsonify
from db import get_db
from middleware.auth_middleware import token_required

books_bp = Blueprint("books", __name__)

# ── GET all books ──────────────────────────────────────────────────────────────
@books_bp.route("/", methods=["GET"])
@token_required
def get_books():
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM books ORDER BY created_at DESC"
    ).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

# ── GET single book ────────────────────────────────────────────────────────────
@books_bp.route("/<int:book_id>", methods=["GET"])
@token_required
def get_book(book_id):
    conn = get_db()
    row = conn.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
    conn.close()
    if not row:
        return jsonify({"error": "Book not found"}), 404
    return jsonify(dict(row))

# ── POST add book ──────────────────────────────────────────────────────────────
@books_bp.route("/", methods=["POST"])
@token_required
def add_book():
    data = request.get_json()
    required = ["title", "author"]
    for field in required:
        if not data.get(field):
            return jsonify({"error": f"{field} is required"}), 400

    copies = int(data.get("total_copies", 1))
    conn = get_db()
    try:
        cur = conn.execute(
            """INSERT INTO books (title, author, isbn, genre, total_copies, available_copies)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (
                data["title"],
                data["author"],
                data.get("isbn"),
                data.get("genre"),
                copies,
                copies,
            ),
        )
        conn.commit()
        new_id = cur.lastrowid
        row = conn.execute("SELECT * FROM books WHERE id = ?", (new_id,)).fetchone()
        conn.close()
        return jsonify(dict(row)), 201
    except Exception as e:
        conn.close()
        return jsonify({"error": str(e)}), 400

# ── PUT update book ────────────────────────────────────────────────────────────
@books_bp.route("/<int:book_id>", methods=["PUT"])
@token_required
def update_book(book_id):
    data = request.get_json()
    conn = get_db()
    row = conn.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
    if not row:
        conn.close()
        return jsonify({"error": "Book not found"}), 404

    title    = data.get("title",    row["title"])
    author   = data.get("author",   row["author"])
    isbn     = data.get("isbn",     row["isbn"])
    genre    = data.get("genre",    row["genre"])
    new_total = int(data.get("total_copies", row["total_copies"]))

    # Adjust available copies proportionally
    issued = row["total_copies"] - row["available_copies"]
    new_avail = max(0, new_total - issued)

    conn.execute(
        """UPDATE books SET title=?, author=?, isbn=?, genre=?,
           total_copies=?, available_copies=? WHERE id=?""",
        (title, author, isbn, genre, new_total, new_avail, book_id),
    )
    conn.commit()
    updated = conn.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
    conn.close()
    return jsonify(dict(updated))

# ── DELETE book ────────────────────────────────────────────────────────────────
@books_bp.route("/<int:book_id>", methods=["DELETE"])
@token_required
def delete_book(book_id):
    conn = get_db()
    row = conn.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
    if not row:
        conn.close()
        return jsonify({"error": "Book not found"}), 404

    # Check for active issues
    active = conn.execute(
        "SELECT COUNT(*) FROM issues WHERE book_id=? AND returned_at IS NULL", (book_id,)
    ).fetchone()[0]
    if active > 0:
        conn.close()
        return jsonify({"error": "Cannot delete book with active issues"}), 400

    conn.execute("DELETE FROM books WHERE id = ?", (book_id,))
    conn.commit()
    conn.close()
    return jsonify({"message": "Book deleted successfully"})
