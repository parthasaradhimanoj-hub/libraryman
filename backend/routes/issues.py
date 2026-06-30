from flask import Blueprint, request, jsonify
from datetime import datetime, timedelta
from db import get_db
from middleware.auth_middleware import token_required

issues_bp = Blueprint("issues", __name__)

# ── GET all issues (active + history) ─────────────────────────────────────────
@issues_bp.route("/", methods=["GET"])
@token_required
def get_issues():
    conn = get_db()
    rows = conn.execute(
        """SELECT i.*, b.title AS book_title, b.author AS book_author
           FROM issues i
           JOIN books b ON b.id = i.book_id
           ORDER BY i.issued_at DESC"""
    ).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

# ── GET active issues only ─────────────────────────────────────────────────────
@issues_bp.route("/active", methods=["GET"])
@token_required
def get_active_issues():
    conn = get_db()
    rows = conn.execute(
        """SELECT i.*, b.title AS book_title, b.author AS book_author
           FROM issues i
           JOIN books b ON b.id = i.book_id
           WHERE i.returned_at IS NULL
           ORDER BY i.due_date ASC"""
    ).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

# ── POST issue a book ──────────────────────────────────────────────────────────
@issues_bp.route("/issue", methods=["POST"])
@token_required
def issue_book():
    data = request.get_json()
    required = ["book_id", "student_name", "student_id"]
    for field in required:
        if not data.get(field):
            return jsonify({"error": f"{field} is required"}), 400

    conn = get_db()
    book = conn.execute("SELECT * FROM books WHERE id = ?", (data["book_id"],)).fetchone()
    if not book:
        conn.close()
        return jsonify({"error": "Book not found"}), 404

    if book["available_copies"] <= 0:
        conn.close()
        return jsonify({"error": "No copies available for this book"}), 400

    due_date = datetime.utcnow() + timedelta(days=14)  # 2-week loan period

    cur = conn.execute(
        """INSERT INTO issues (book_id, student_name, student_id, due_date)
           VALUES (?, ?, ?, ?)""",
        (data["book_id"], data["student_name"], data["student_id"], due_date.isoformat()),
    )
    conn.execute(
        "UPDATE books SET available_copies = available_copies - 1 WHERE id = ?",
        (data["book_id"],),
    )
    conn.commit()

    issue_id = cur.lastrowid
    row = conn.execute(
        """SELECT i.*, b.title AS book_title, b.author AS book_author
           FROM issues i JOIN books b ON b.id = i.book_id
           WHERE i.id = ?""",
        (issue_id,),
    ).fetchone()
    conn.close()
    return jsonify(dict(row)), 201

# ── POST return a book ─────────────────────────────────────────────────────────
@issues_bp.route("/return/<int:issue_id>", methods=["POST"])
@token_required
def return_book(issue_id):
    conn = get_db()
    issue = conn.execute(
        "SELECT * FROM issues WHERE id = ?", (issue_id,)
    ).fetchone()

    if not issue:
        conn.close()
        return jsonify({"error": "Issue record not found"}), 404

    if issue["returned_at"]:
        conn.close()
        return jsonify({"error": "Book already returned"}), 400

    now = datetime.utcnow().isoformat()
    conn.execute(
        "UPDATE issues SET returned_at = ? WHERE id = ?", (now, issue_id)
    )
    conn.execute(
        "UPDATE books SET available_copies = available_copies + 1 WHERE id = ?",
        (issue["book_id"],),
    )
    conn.commit()

    updated = conn.execute(
        """SELECT i.*, b.title AS book_title, b.author AS book_author
           FROM issues i JOIN books b ON b.id = i.book_id
           WHERE i.id = ?""",
        (issue_id,),
    ).fetchone()
    conn.close()
    return jsonify(dict(updated))

# ── GET dashboard stats ────────────────────────────────────────────────────────
@issues_bp.route("/stats", methods=["GET"])
@token_required
def get_stats():
    conn = get_db()
    total_books    = conn.execute("SELECT COUNT(*) FROM books").fetchone()[0]
    total_copies   = conn.execute("SELECT COALESCE(SUM(total_copies),0) FROM books").fetchone()[0]
    available      = conn.execute("SELECT COALESCE(SUM(available_copies),0) FROM books").fetchone()[0]
    active_issues  = conn.execute("SELECT COUNT(*) FROM issues WHERE returned_at IS NULL").fetchone()[0]
    total_issues   = conn.execute("SELECT COUNT(*) FROM issues").fetchone()[0]
    overdue        = conn.execute(
        "SELECT COUNT(*) FROM issues WHERE returned_at IS NULL AND due_date < datetime('now')"
    ).fetchone()[0]
    conn.close()
    return jsonify({
        "total_books":   total_books,
        "total_copies":  total_copies,
        "available":     available,
        "active_issues": active_issues,
        "total_issues":  total_issues,
        "overdue":       overdue,
    })
