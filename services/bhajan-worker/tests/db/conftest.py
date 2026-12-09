"""Real-PostgreSQL test fixture: a fresh database, Supabase stand-ins, then EVERY repo migration in order."""
import pathlib
import re

import psycopg2
import pytest

pgserver = pytest.importorskip("pgserver")
ROOT = pathlib.Path(__file__).resolve().parents[4]
MIGRATIONS = sorted((ROOT / "supabase" / "migrations").glob("*.sql"))
HERE = pathlib.Path(__file__).parent


@pytest.fixture(scope="session")
def pg():
    srv = pgserver.get_server(pathlib.Path("C:/Windows/TEMP/claude/pgdata_test"), cleanup_mode="stop")
    base = srv.get_uri()
    admin = psycopg2.connect(base)
    admin.autocommit = True
    with admin.cursor() as c:
        c.execute("drop database if exists bhajan_test with (force)")
        c.execute("create database bhajan_test")
    admin.close()
    uri = re.sub(r"/postgres$", "/bhajan_test", base)
    conn = psycopg2.connect(uri)
    conn.autocommit = True
    with conn.cursor() as c:
        c.execute((HERE / "supabase_stubs.sql").read_text(encoding="utf-8"))
        for m in MIGRATIONS:
            try:
                sql = m.read_text(encoding="utf-8")
                # The only deviation from the real migrations: this portable PostgreSQL build ships without the
                # pgcrypto extension, and nothing in the migrations uses its functions (gen_random_uuid is core).
                sql = sql.replace("create extension if not exists pgcrypto;", "-- (pgcrypto skipped in the local harness)")
                c.execute(sql)
            except Exception as e:  # surface which migration broke
                raise RuntimeError(f"migration {m.name} failed: {e}") from e
    yield conn
    conn.close()
