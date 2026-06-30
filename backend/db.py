import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "db", "library.db")

def get_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row  # rows behave like dicts
    conn.execute("PRAGMA foreign_keys = ON")
    return conn

def init_db():
    conn = get_db()
    c = conn.cursor()

    c.executescript("""
        CREATE TABLE IF NOT EXISTS admin (
            id       INTEGER PRIMARY KEY,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS books (
            id               INTEGER PRIMARY KEY AUTOINCREMENT,
            title            TEXT NOT NULL,
            author           TEXT NOT NULL,
            isbn             TEXT UNIQUE,
            genre            TEXT,
            total_copies     INTEGER DEFAULT 1,
            available_copies INTEGER DEFAULT 1,
            created_at       DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS issues (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            book_id      INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
            student_name TEXT NOT NULL,
            student_id   TEXT NOT NULL,
            issued_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
            due_date     DATETIME,
            returned_at  DATETIME
        );
    """)

    conn.commit()
    conn.close()
