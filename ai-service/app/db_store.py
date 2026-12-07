from __future__ import annotations

import json
import os
import sqlite3
from datetime import datetime, timezone
from typing import Any

try:
    import psycopg2
except Exception:  # pragma: no cover
    psycopg2 = None  # type: ignore


def _use_pg() -> bool:
    return bool(os.getenv("DB_HOST", "").strip()) and psycopg2 is not None


def _pg_conn():
    return psycopg2.connect(
        host=os.getenv("DB_HOST", "postgres"),
        port=int(os.getenv("DB_PORT", "5432")),
        dbname=os.getenv("DB_NAME", "shetisutra_ai"),
        user=os.getenv("DB_USER", "shetisutra"),
        password=os.getenv("DB_PASSWORD", "shetisutra"),
        sslmode=os.getenv("DB_SSLMODE", "prefer"),
        connect_timeout=5,
    )


_PG_TABLES_READY = False


def ensure_ai_tables(db_path: str) -> None:
    global _PG_TABLES_READY
    if _use_pg():
        if _PG_TABLES_READY:
            return
        with _pg_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT pg_advisory_lock(88421);")
                try:
                    cur.execute(
                        """
                        CREATE TABLE IF NOT EXISTS scans (
                            id BIGSERIAL PRIMARY KEY,
                            farmer_id BIGINT NOT NULL,
                            scan_type TEXT NOT NULL,
                            crop TEXT NOT NULL,
                            result_json TEXT NOT NULL,
                            created_at TEXT NOT NULL
                        );
                        CREATE TABLE IF NOT EXISTS ai_memory (
                            farmer_id BIGINT PRIMARY KEY,
                            memory_json TEXT NOT NULL,
                            updated_at TEXT NOT NULL
                        );
                        CREATE TABLE IF NOT EXISTS ai_recommendations (
                            id BIGSERIAL PRIMARY KEY,
                            farmer_id BIGINT NOT NULL,
                            category TEXT NOT NULL,
                            reason TEXT NOT NULL,
                            supporting_data TEXT NOT NULL,
                            recommendation_json TEXT NOT NULL,
                            confidence TEXT NOT NULL,
                            data_source_type TEXT NOT NULL,
                            suggested_action TEXT NOT NULL,
                            route TEXT NOT NULL,
                            status TEXT NOT NULL DEFAULT 'active',
                            correction_note TEXT,
                            created_at TEXT NOT NULL
                        );
                        CREATE TABLE IF NOT EXISTS ai_chat_logs (
                            id BIGSERIAL PRIMARY KEY,
                            farmer_id BIGINT,
                            lang TEXT NOT NULL,
                            crop TEXT NOT NULL,
                            question TEXT NOT NULL,
                            answer_json TEXT NOT NULL,
                            route TEXT NOT NULL,
                            engine TEXT NOT NULL,
                            created_at TEXT NOT NULL
                        );
                        CREATE TABLE IF NOT EXISTS digital_twin_runs (
                            id BIGSERIAL PRIMARY KEY,
                            farmer_id BIGINT NOT NULL,
                            request_json TEXT NOT NULL,
                            result_json TEXT NOT NULL,
                            created_at TEXT NOT NULL
                        );
                        """
                    )
                    conn.commit()
                    _PG_TABLES_READY = True
                finally:
                    cur.execute("SELECT pg_advisory_unlock(88421);")
                    conn.commit()
        return

    with sqlite3.connect(db_path, timeout=15.0) as conn:
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("PRAGMA busy_timeout=5000")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS scans (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                farmer_id INTEGER NOT NULL,
                scan_type TEXT NOT NULL,
                crop TEXT NOT NULL,
                result_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS ai_memory (
                farmer_id INTEGER PRIMARY KEY,
                memory_json TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS ai_recommendations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                farmer_id INTEGER NOT NULL,
                category TEXT NOT NULL,
                reason TEXT NOT NULL,
                supporting_data TEXT NOT NULL,
                recommendation_json TEXT NOT NULL,
                confidence TEXT NOT NULL,
                data_source_type TEXT NOT NULL,
                suggested_action TEXT NOT NULL,
                route TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'active',
                correction_note TEXT,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS ai_chat_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                farmer_id INTEGER,
                lang TEXT NOT NULL,
                crop TEXT NOT NULL,
                question TEXT NOT NULL,
                answer_json TEXT NOT NULL,
                route TEXT NOT NULL,
                engine TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS digital_twin_runs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                farmer_id INTEGER NOT NULL,
                request_json TEXT NOT NULL,
                result_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.commit()


def insert_scan(db_path: str, farmer_id: int, scan_type: str, crop: str, result: dict) -> int:
    ensure_ai_tables(db_path)
    now = datetime.now(timezone.utc).isoformat()
    payload = json.dumps(result)
    if _use_pg():
        with _pg_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "INSERT INTO scans (farmer_id, scan_type, crop, result_json, created_at) VALUES (%s, %s, %s, %s, %s) RETURNING id",
                    (farmer_id, scan_type, crop, payload, now),
                )
                row_id = int(cur.fetchone()[0])
            conn.commit()
        return row_id
    with sqlite3.connect(db_path, timeout=15.0) as conn:
        cur = conn.execute(
            "INSERT INTO scans (farmer_id, scan_type, crop, result_json, created_at) VALUES (?, ?, ?, ?, ?)",
            (farmer_id, scan_type, crop, payload, now),
        )
        conn.commit()
        return int(cur.lastrowid)


def fetch_scans(db_path: str, farmer_id: int, scan_type: str | None = None, limit: int = 20) -> list[dict]:
    ensure_ai_tables(db_path)
    if _use_pg():
        with _pg_conn() as conn:
            with conn.cursor() as cur:
                if scan_type:
                    cur.execute(
                        "SELECT id, scan_type, crop, result_json, created_at FROM scans WHERE farmer_id = %s AND scan_type = %s ORDER BY id DESC LIMIT %s",
                        (farmer_id, scan_type, limit),
                    )
                else:
                    cur.execute(
                        "SELECT id, scan_type, crop, result_json, created_at FROM scans WHERE farmer_id = %s ORDER BY id DESC LIMIT %s",
                        (farmer_id, limit),
                    )
                rows = cur.fetchall()
    else:
        with sqlite3.connect(db_path, timeout=15.0) as conn:
            if scan_type:
                rows = conn.execute(
                    "SELECT id, scan_type, crop, result_json, created_at FROM scans WHERE farmer_id = ? AND scan_type = ? ORDER BY id DESC LIMIT ?",
                    (farmer_id, scan_type, limit),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT id, scan_type, crop, result_json, created_at FROM scans WHERE farmer_id = ? ORDER BY id DESC LIMIT ?",
                    (farmer_id, limit),
                ).fetchall()
    out: list[dict] = []
    for row_id, stype, crop, rjson, created_at in rows:
        item = json.loads(rjson)
        item["id"] = row_id
        item["scanType"] = stype
        item["crop"] = item.get("crop") or crop
        item["createdAt"] = created_at
        out.append(item)
    return out


def fetch_memory_row(db_path: str, farmer_id: int) -> tuple[str, str] | None:
    ensure_ai_tables(db_path)
    if _use_pg():
        with _pg_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT memory_json, updated_at FROM ai_memory WHERE farmer_id = %s", (farmer_id,))
                row = cur.fetchone()
                return (row[0], row[1]) if row else None
    with sqlite3.connect(db_path, timeout=15.0) as conn:
        row = conn.execute("SELECT memory_json, updated_at FROM ai_memory WHERE farmer_id = ?", (farmer_id,)).fetchone()
        return (row[0], row[1]) if row else None


def upsert_memory(db_path: str, farmer_id: int, data: dict[str, Any]) -> str:
    ensure_ai_tables(db_path)
    now = datetime.now(timezone.utc).isoformat()
    raw = json.dumps(data)
    if _use_pg():
        with _pg_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO ai_memory (farmer_id, memory_json, updated_at)
                    VALUES (%s, %s, %s)
                    ON CONFLICT (farmer_id) DO UPDATE SET memory_json = EXCLUDED.memory_json, updated_at = EXCLUDED.updated_at
                    """,
                    (farmer_id, raw, now),
                )
            conn.commit()
        return now
    with sqlite3.connect(db_path, timeout=15.0) as conn:
        conn.execute(
            """
            INSERT INTO ai_memory (farmer_id, memory_json, updated_at)
            VALUES (?, ?, ?)
            ON CONFLICT(farmer_id) DO UPDATE SET memory_json = excluded.memory_json, updated_at = excluded.updated_at
            """,
            (farmer_id, raw, now),
        )
        conn.commit()
    return now


def ensure_and_list_recommendations(
    db_path: str,
    farmer_id: int,
    seed_items: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    ensure_ai_tables(db_path)
    now = datetime.now(timezone.utc).isoformat()
    if _use_pg():
        with _pg_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) FROM ai_recommendations WHERE farmer_id = %s AND status = 'active'", (farmer_id,))
                cnt = int(cur.fetchone()[0])
                if cnt == 0:
                    for item in seed_items:
                        cur.execute(
                            """
                            INSERT INTO ai_recommendations
                            (farmer_id, category, reason, supporting_data, recommendation_json, confidence, data_source_type, suggested_action, route, status, created_at)
                            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'active', %s)
                            """,
                            (
                                farmer_id, item["category"], item["reason"], item["supportingData"],
                                json.dumps(item["recommendation"]), item["confidence"], item["dataSourceType"],
                                item["suggestedAction"], item["route"], now,
                            ),
                        )
                    conn.commit()
                cur.execute(
                    """
                    SELECT id, category, reason, supporting_data, recommendation_json, confidence, data_source_type, suggested_action, route, status, correction_note, created_at
                    FROM ai_recommendations WHERE farmer_id = %s ORDER BY id DESC LIMIT 12
                    """,
                    (farmer_id,),
                )
                rows = cur.fetchall()
    else:
        with sqlite3.connect(db_path, timeout=15.0) as conn:
            cnt = conn.execute(
                "SELECT COUNT(*) FROM ai_recommendations WHERE farmer_id = ? AND status = 'active'",
                (farmer_id,),
            ).fetchone()[0]
            if cnt == 0:
                for item in seed_items:
                    conn.execute(
                        """
                        INSERT INTO ai_recommendations
                        (farmer_id, category, reason, supporting_data, recommendation_json, confidence, data_source_type, suggested_action, route, status, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
                        """,
                        (
                            farmer_id, item["category"], item["reason"], item["supportingData"],
                            json.dumps(item["recommendation"]), item["confidence"], item["dataSourceType"],
                            item["suggestedAction"], item["route"], now,
                        ),
                    )
                conn.commit()
            rows = conn.execute(
                """
                SELECT id, category, reason, supporting_data, recommendation_json, confidence, data_source_type, suggested_action, route, status, correction_note, created_at
                FROM ai_recommendations WHERE farmer_id = ? ORDER BY id DESC LIMIT 12
                """,
                (farmer_id,),
            ).fetchall()

    return [
        {
            "id": r[0], "category": r[1], "reason": r[2], "supportingData": r[3],
            "recommendation": json.loads(r[4]), "confidence": r[5], "dataSourceType": r[6],
            "suggestedAction": r[7], "route": r[8], "status": r[9], "correctionNote": r[10],
            "createdAt": r[11],
        }
        for r in rows
    ]


def update_recommendation(db_path: str, farmer_id: int, rec_id: int, clean_status: str, correction_note: str | None) -> None:
    ensure_ai_tables(db_path)
    if _use_pg():
        with _pg_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE ai_recommendations SET status = %s, correction_note = COALESCE(%s, correction_note) WHERE id = %s AND farmer_id = %s",
                    (clean_status, correction_note, rec_id, farmer_id),
                )
            conn.commit()
        return
    with sqlite3.connect(db_path, timeout=15.0) as conn:
        conn.execute(
            "UPDATE ai_recommendations SET status = ?, correction_note = COALESCE(?, correction_note) WHERE id = ? AND farmer_id = ?",
            (clean_status, correction_note, rec_id, farmer_id),
        )
        conn.commit()


def save_chat_log(
    db_path: str,
    farmer_id: int | None,
    lang: str,
    crop: str,
    question: str,
    answer: dict[str, Any],
    route: str,
    engine: str,
) -> None:
    ensure_ai_tables(db_path)
    now = datetime.now(timezone.utc).isoformat()
    ans_raw = json.dumps(answer)
    if _use_pg():
        with _pg_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "INSERT INTO ai_chat_logs (farmer_id, lang, crop, question, answer_json, route, engine, created_at) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
                    (farmer_id, lang, crop, question, ans_raw, route, engine, now),
                )
            conn.commit()
        return
    with sqlite3.connect(db_path, timeout=15.0) as conn:
        conn.execute(
            "INSERT INTO ai_chat_logs (farmer_id, lang, crop, question, answer_json, route, engine, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (farmer_id, lang, crop, question, ans_raw, route, engine, now),
        )
        conn.commit()


def fetch_chat_history(db_path: str, farmer_id: int, limit: int = 12) -> list[dict[str, Any]]:
    ensure_ai_tables(db_path)
    if _use_pg():
        with _pg_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT id, lang, crop, question, answer_json, route, engine, created_at FROM ai_chat_logs WHERE farmer_id = %s ORDER BY id DESC LIMIT %s",
                    (farmer_id, limit),
                )
                rows = cur.fetchall()
    else:
        with sqlite3.connect(db_path, timeout=15.0) as conn:
            rows = conn.execute(
                "SELECT id, lang, crop, question, answer_json, route, engine, created_at FROM ai_chat_logs WHERE farmer_id = ? ORDER BY id DESC LIMIT ?",
                (farmer_id, limit),
            ).fetchall()
    items = [
        {
            "id": r[0], "lang": r[1], "crop": r[2], "question": r[3],
            "answer": json.loads(r[4]), "route": r[5], "engine": r[6], "createdAt": r[7],
        }
        for r in reversed(rows)
    ]
    return items


def save_twin_run(db_path: str, farmer_id: int, req_data: dict[str, Any], result_data: dict[str, Any]) -> None:
    ensure_ai_tables(db_path)
    now = datetime.now(timezone.utc).isoformat()
    if _use_pg():
        with _pg_conn() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "INSERT INTO digital_twin_runs (farmer_id, request_json, result_json, created_at) VALUES (%s, %s, %s, %s)",
                    (farmer_id, json.dumps(req_data), json.dumps(result_data), now),
                )
            conn.commit()
        return
    with sqlite3.connect(db_path, timeout=15.0) as conn:
        conn.execute(
            "INSERT INTO digital_twin_runs (farmer_id, request_json, result_json, created_at) VALUES (?, ?, ?, ?)",
            (farmer_id, json.dumps(req_data), json.dumps(result_data), now),
        )
        conn.commit()
