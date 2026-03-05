import json
import os
import uuid
from datetime import date, datetime
from decimal import Decimal
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

import psycopg2
from psycopg2.extras import RealDictCursor
from psycopg2 import sql


DB_HOST = os.getenv("QBUSTER_DB_HOST", "voicebot-postgres-db.czewi6wwk3h5.ap-southeast-1.rds.amazonaws.com")
DB_PORT = int(os.getenv("QBUSTER_DB_PORT", "5432"))
DB_NAME = os.getenv("QBUSTER_DB_NAME", "postgres")
DB_USER = os.getenv("QBUSTER_DB_USER", "postgres")
DB_PASSWORD = os.getenv("QBUSTER_DB_PASSWORD", "VoiceBot2025")
TABLE_NAME = os.getenv("QBUSTER_DB_TABLE", "qbuster_customer_callbacks")
SERVER_PORT = int(os.getenv("QBUSTER_SERVER_PORT", "8000"))


def to_json_safe(value):
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, uuid.UUID):
        return str(value)
    return value


def fetch_rows():
    conn = psycopg2.connect(
        host=DB_HOST,
        port=DB_PORT,
        dbname=DB_NAME,
        user=DB_USER,
        password=DB_PASSWORD,
        connect_timeout=10,
    )
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            query = sql.SQL("SELECT * FROM {} ORDER BY created_at ASC NULLS LAST").format(sql.Identifier(TABLE_NAME))
            cur.execute(query)
            rows = cur.fetchall()
            out = []
            for row in rows:
                out.append({k: to_json_safe(v) for k, v in row.items()})
            return out
    finally:
        conn.close()


class Handler(SimpleHTTPRequestHandler):
    def _send_json(self, status_code, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/health":
            return self._send_json(200, {"ok": True})

        if parsed.path == "/api/callbacks":
            try:
                rows = fetch_rows()
                return self._send_json(200, {"ok": True, "count": len(rows), "rows": rows})
            except Exception as exc:
                return self._send_json(500, {"ok": False, "error": str(exc)})

        return super().do_GET()


if __name__ == "__main__":
    print(f"Serving dashboard + API at http://localhost:{SERVER_PORT}")
    print(f"DB target: {DB_HOST}:{DB_PORT}/{DB_NAME} table={TABLE_NAME}")
    server = ThreadingHTTPServer(("0.0.0.0", SERVER_PORT), Handler)
    server.serve_forever()
