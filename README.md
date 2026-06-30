# 📚 LibraryMan — Library Management System

A full-stack Library Management System built as a college project.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML + CSS + Vanilla JavaScript |
| Backend | Python + Flask |
| Database | SQLite (via `sqlite3`) |
| Auth | JWT (PyJWT) + bcrypt |

## Features

- 🔐 **Admin Login** — JWT-based authentication with bcrypt password hashing
- 📚 **Books Management** — Add, edit, delete books with copy tracking
- 🔍 **Live Search** — Filter books by title, author, or genre instantly
- 🎓 **Issue System** — Issue books to students with automatic 14-day due date
- ↩️ **Return System** — Mark books as returned, available count updates live
- 📊 **Dashboard** — Real-time stats: total books, available, issued, overdue
- ⚠️ **Overdue Detection** — Books past due date flagged automatically
- 🎨 **Premium Dark UI** — Glassmorphism design with smooth animations

## Project Structure

```
libraryman/
├── backend/
│   ├── middleware/
│   │   └── auth_middleware.py   # JWT verification
│   ├── routes/
│   │   ├── auth.py              # Login endpoint
│   │   ├── books.py             # CRUD for books
│   │   └── issues.py            # Issue/return + stats
│   ├── db.py                    # SQLite schema + connection
│   ├── seed.py                  # Seeds admin + sample books
│   └── server.py                # Flask app entry point
│
└── frontend/
    ├── index.html               # Single-page app
    ├── style.css                # Dark theme CSS
    └── app.js                   # Frontend logic
```

## Getting Started

### Prerequisites
- Python 3.10+
- pip

### Installation

```bash
# 1. Install Python dependencies
pip install flask flask-cors bcrypt PyJWT

# 2. Go to backend folder
cd backend

# 3. Seed the database (run once)
python seed.py

# 4. Start the server
python server.py
```

### Usage

Open your browser and go to: **http://localhost:5000**

Default credentials:
- **Username:** `admin`
- **Password:** `admin123`

## API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/login` | ❌ | Admin login |
| GET | `/api/books/` | ✅ | List all books |
| POST | `/api/books/` | ✅ | Add a book |
| PUT | `/api/books/:id` | ✅ | Update a book |
| DELETE | `/api/books/:id` | ✅ | Delete a book |
| GET | `/api/issues/` | ✅ | All issue records |
| GET | `/api/issues/active` | ✅ | Active issues only |
| GET | `/api/issues/stats` | ✅ | Dashboard stats |
| POST | `/api/issues/issue` | ✅ | Issue a book to student |
| POST | `/api/issues/return/:id` | ✅ | Return a book |
