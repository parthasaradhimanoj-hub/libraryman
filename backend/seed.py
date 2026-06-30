import bcrypt
from db import get_db, init_db

def seed():
    init_db()
    conn = get_db()
    c = conn.cursor()

    # Seed admin
    c.execute("SELECT COUNT(*) FROM admin")
    if c.fetchone()[0] == 0:
        hashed = bcrypt.hashpw("admin123".encode(), bcrypt.gensalt()).decode()
        c.execute("INSERT INTO admin (username, password) VALUES (?, ?)", ("admin", hashed))
        print("[OK] Admin seeded  ->  username: admin  |  password: admin123")

    # Seed sample books
    c.execute("SELECT COUNT(*) FROM books")
    if c.fetchone()[0] == 0:
        books = [
            ("The Pragmatic Programmer", "David Thomas & Andrew Hunt", "978-0135957059", "Technology", 3, 3),
            ("Clean Code", "Robert C. Martin", "978-0132350884", "Technology", 2, 2),
            ("Introduction to Algorithms", "Cormen et al.", "978-0262046305", "Computer Science", 4, 4),
            ("The Alchemist", "Paulo Coelho", "978-0062315007", "Fiction", 5, 5),
            ("Sapiens: A Brief History", "Yuval Noah Harari", "978-0062316097", "History", 3, 3),
            ("Design Patterns", "Gang of Four", "978-0201633610", "Technology", 2, 2),
            ("1984", "George Orwell", "978-0451524935", "Fiction", 4, 4),
        ]
        c.executemany(
            "INSERT INTO books (title, author, isbn, genre, total_copies, available_copies) VALUES (?,?,?,?,?,?)",
            books
        )
        print(f"[OK] {len(books)} sample books seeded")

    conn.commit()
    conn.close()
    print("[OK] Database ready")

if __name__ == "__main__":
    seed()
