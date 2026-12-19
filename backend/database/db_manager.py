import os
import sqlite3
from datetime import datetime

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(CURRENT_DIR, "deepguard.db")


def get_connection():
    """Returns a SQLite database connection with row factory enabled."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    """Initializes the database schema and ensures all visual telemetry columns exist."""
    conn = get_connection()
    cursor = conn.cursor()

    # Create table if not present
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp TEXT NOT NULL,
            filename TEXT,
            model_used TEXT,
            verdict TEXT NOT NULL,
            confidence REAL NOT NULL,
            latency_ms REAL,
            face_detected BOOLEAN,
            cropped_face TEXT,
            gradcam_overlay TEXT
        )
    """)
    conn.commit()

    # Migration safety: ensure cropped_face and gradcam_overlay exist if table predated them
    cursor.execute("PRAGMA table_info(audit_logs)")
    columns = [col["name"] for col in cursor.fetchall()]

    if "cropped_face" not in columns:
        cursor.execute("ALTER TABLE audit_logs ADD COLUMN cropped_face TEXT")
    if "gradcam_overlay" not in columns:
        cursor.execute("ALTER TABLE audit_logs ADD COLUMN gradcam_overlay TEXT")

    conn.commit()
    conn.close()


def log_verification(model_used, verdict, confidence, latency_ms, face_detected, cropped_face=None, gradcam_overlay=None, filename="Uploaded_Image.jpg"):
    """Inserts a scan record including raw Base64 visual buffers."""
    init_db()
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        INSERT INTO audit_logs (
            timestamp, filename, model_used, verdict, confidence,
            latency_ms, face_detected, cropped_face, gradcam_overlay
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        datetime.utcnow().isoformat(),
        filename,
        model_used,
        verdict,
        float(confidence),
        float(latency_ms) if latency_ms is not None else None,
        1 if face_detected else 0,
        cropped_face or "",
        gradcam_overlay or ""
    ))

    conn.commit()
    inserted_id = cursor.lastrowid
    conn.close()
    return inserted_id


def get_all_records():
    """Fetches all audit records ordered by most recent first."""
    init_db()
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        SELECT 
            id,
            timestamp,
            filename,
            model_used,
            verdict,
            confidence,
            latency_ms,
            face_detected,
            cropped_face,
            gradcam_overlay
        FROM audit_logs
        ORDER BY id DESC
    """)

    rows = cursor.fetchall()
    conn.close()

    records = []
    for row in rows:
        records.append({
            "id": row["id"],
            "timestamp": row["timestamp"],
            "filename": row["filename"] or "Uploaded_Image.jpg",
            "model_used": row["model_used"],
            "verdict": row["verdict"],
            "confidence": row["confidence"],
            "latency_ms": row["latency_ms"],
            "face_detected": bool(row["face_detected"]),
            "cropped_face": row["cropped_face"] or "",
            "gradcam_overlay": row["gradcam_overlay"] or ""
        })
    return records


# Initialize on import
init_db()