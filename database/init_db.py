"""สร้างฐานข้อมูล + ตาราง + stored procedures + ข้อมูลตัวอย่างบน SQL Server

วิธีใช้ (รันที่โฟลเดอร์รากของโปรเจกต์):
    python database/init_db.py            # สร้าง/อัปเดต (รันซ้ำได้)
    python database/init_db.py --reset    # ลบฐานข้อมูลทิ้งแล้วสร้างใหม่ทั้งหมด
"""
import os
import re
import sys
from pathlib import Path

import pyodbc
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = Path(__file__).resolve().parent
SCRIPTS = ["schema.sql", "procedures.sql", "mcp.sql", "seed.sql"]

load_dotenv(ROOT / ".env")

server = os.getenv("DB_SERVER", "localhost")
port = os.getenv("DB_PORT", "1433")
db_name = os.getenv("DB_NAME", "InventoryDB")
user = os.getenv("DB_USER", "sa")
password = os.getenv("DB_PASSWORD", "")
driver = os.getenv("DB_DRIVER", "ODBC Driver 18 for SQL Server")
trust_certificate = os.getenv("DB_TRUST_SERVER_CERTIFICATE", "yes")  # "no" for Azure SQL

if not password:
    sys.exit("DB_PASSWORD is not set. Check your .env file.")


def quote_name(name: str) -> str:
    return "[" + name.replace("]", "]]") + "]"


def run_batch(cursor: pyodbc.Cursor, sql: str) -> None:
    cursor.execute(sql)
    # error ที่เกิดหลัง result set แรกจะโผล่ตอน nextset() เท่านั้น จึงต้องไล่ให้ครบ
    while cursor.nextset():
        pass


def split_batches(script: str) -> list[str]:
    parts = re.split(r"^\s*GO\s*$", script, flags=re.IGNORECASE | re.MULTILINE)
    return [p.strip() for p in parts if p.strip()]


def run_scripts(cursor: pyodbc.Cursor) -> None:
    for filename in SCRIPTS:
        text = (SCRIPTS_DIR / filename).read_text(encoding="utf-8-sig")
        batches = split_batches(text)
        for batch in batches:
            run_batch(cursor, batch)
        print(f"OK  {filename} ({len(batches)} batches)")


def main() -> None:
    reset = "--reset" in sys.argv
    escaped_pwd = "{" + password.replace("}", "}}") + "}"
    # Azure SQL Database: the database is created in the Azure portal, and USE is not
    # supported, so connect to it directly and only run the scripts.
    hosted = server.lower().endswith(".database.windows.net")
    conn_str = (
        f"DRIVER={{{driver}}};SERVER={server},{port};DATABASE={db_name if hosted else 'master'};"
        f"UID={user};PWD={escaped_pwd};TrustServerCertificate={trust_certificate};"
    )
    conn = pyodbc.connect(conn_str, autocommit=True)
    cursor = conn.cursor()
    db = quote_name(db_name)

    if hosted:
        if reset:
            sys.exit("--reset is not supported on Azure SQL; recreate the database in the portal.")
        run_scripts(cursor)
        conn.close()
        print("Done.")
        return

    if reset:
        print(f"Dropping database {db_name} ...")
        run_batch(
            cursor,
            f"IF DB_ID(N'{db_name}') IS NOT NULL BEGIN "
            f"ALTER DATABASE {db} SET SINGLE_USER WITH ROLLBACK IMMEDIATE; "
            f"DROP DATABASE {db}; END",
        )

    run_batch(cursor, f"IF DB_ID(N'{db_name}') IS NULL CREATE DATABASE {db}")
    run_batch(cursor, f"USE {db}")
    print(f"Using database {db_name}")

    run_scripts(cursor)
    conn.close()
    print("Done.")


if __name__ == "__main__":
    main()
