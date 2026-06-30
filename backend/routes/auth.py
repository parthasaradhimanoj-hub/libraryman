import jwt
import bcrypt
import os
from datetime import datetime, timedelta, timezone
from flask import Blueprint, request, jsonify
from db import get_db

auth_bp = Blueprint("auth", __name__)
SECRET = os.environ.get("JWT_SECRET", "libraryman_super_secret_key_2024_secure_32bytes!")

@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json()
    if not data or not data.get("username") or not data.get("password"):
        return jsonify({"error": "Username and password required"}), 400

    conn = get_db()
    row = conn.execute(
        "SELECT * FROM admin WHERE username = ?", (data["username"],)
    ).fetchone()
    conn.close()

    if not row:
        return jsonify({"error": "Invalid credentials"}), 401

    if not bcrypt.checkpw(data["password"].encode(), row["password"].encode()):
        return jsonify({"error": "Invalid credentials"}), 401

    payload = {
        "sub": str(row["id"]),
        "username": row["username"],
        "exp": datetime.now(timezone.utc) + timedelta(hours=12),
    }
    token = jwt.encode(payload, SECRET, algorithm="HS256")
    return jsonify({"token": token, "username": row["username"]})
