import sys
import os

# Make sure backend root is on the path
sys.path.insert(0, os.path.dirname(__file__))

from flask import Flask, send_from_directory
from flask_cors import CORS

from db import init_db
from routes.auth import auth_bp
from routes.books import books_bp
from routes.issues import issues_bp

app = Flask(
    __name__,
    static_folder=os.path.join(os.path.dirname(__file__), "..", "frontend"),
    static_url_path=""
)
CORS(app, resources={r"/api/*": {"origins": "*"}})

# Register blueprints
app.register_blueprint(auth_bp,   url_prefix="/api/auth")
app.register_blueprint(books_bp,  url_prefix="/api/books")
app.register_blueprint(issues_bp, url_prefix="/api/issues")

@app.route("/api/health")
def health():
    return {"status": "ok", "message": "LibraryMan API is running"}

# Serve the frontend for any non-API route (SPA catch-all)
@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_frontend(path):
    frontend_dir = os.path.join(os.path.dirname(__file__), "..", "frontend")
    if path and os.path.exists(os.path.join(frontend_dir, path)):
        return send_from_directory(frontend_dir, path)
    return send_from_directory(frontend_dir, "index.html")

if __name__ == "__main__":
    init_db()
    print("[OK] LibraryMan backend running on http://localhost:5000")
    app.run(debug=True, port=5000)
