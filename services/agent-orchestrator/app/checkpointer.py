# Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

from __future__ import annotations

import os
from contextlib import AbstractContextManager
from dataclasses import dataclass
from typing import Any


@dataclass
class CheckpointerHandle:
    saver: Any
    backend_name: str
    pool: Any | None = None

    def ping(self) -> bool:
        if self.pool is None:
            return True
        try:
            with self.pool.connection() as conn:
                with conn.cursor() as cur:
                    cur.execute("SELECT 1")
                    cur.fetchone()
            return True
        except Exception:
            return False

    def close(self) -> None:
        if self.pool is not None:
            try:
                self.pool.close()
            except Exception:
                pass


def normalize_postgres_uri(raw_uri: str) -> str:
    uri = (raw_uri or "").strip()
    if uri.startswith("jdbc:postgresql://"):
        uri = "postgresql://" + uri[len("jdbc:postgresql://") :]
    elif uri.startswith("postgres://"):
        uri = "postgresql://" + uri[len("postgres://") :]
    return uri


def create_postgres_checkpointer(postgres_uri: str | None = None) -> CheckpointerHandle:
    """
    Create and initialize a durable PostgreSQL LangGraph checkpointer.
    Fails closed when PostgreSQL configuration is missing; never falls back to MemorySaver.
    """
    raw = postgres_uri or os.getenv("LANGGRAPH_POSTGRES_URI") or os.getenv("DATABASE_URL") or ""
    normalized = normalize_postgres_uri(raw)
    if not normalized or not normalized.startswith("postgresql://"):
        raise RuntimeError(
            "LANGGRAPH_POSTGRES_URI (or postgresql:// DATABASE_URL) is required for durable LangGraph checkpoints."
        )

    from psycopg_pool import ConnectionPool  # type: ignore
    from langgraph.checkpoint.postgres import PostgresSaver  # type: ignore

    pool = ConnectionPool(
        conninfo=normalized,
        min_size=1,
        max_size=int(os.getenv("LANGGRAPH_PG_POOL_MAX", "8")),
        kwargs={"autocommit": True, "prepare_threshold": 0},
        open=True,
    )
    saver = PostgresSaver(pool)
    saver.setup()
    return CheckpointerHandle(saver=saver, backend_name="POSTGRES_SAVER", pool=pool)
