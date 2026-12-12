import os

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.engine import URL

load_dotenv()


def _require(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise RuntimeError(f"{name} is not set. Check your .env file.")
    return value


url = URL.create(
    "mssql+pyodbc",
    username=_require("DB_USER"),
    password=_require("DB_PASSWORD"),
    host=os.getenv("DB_SERVER", "localhost"),
    port=int(os.getenv("DB_PORT", "1433")),
    database=os.getenv("DB_NAME", "InventoryDB"),
    query={
        "driver": os.getenv("DB_DRIVER", "ODBC Driver 18 for SQL Server"),
        # yes = ใช้ตอนพัฒนา (SQL Server ใช้ใบรับรองที่เซ็นเอง), no = ตรวจใบรับรองจริง (Azure SQL)
        "TrustServerCertificate": os.getenv("DB_TRUST_SERVER_CERTIFICATE", "yes"),
    },
)

# AUTOCOMMIT: ให้ stored procedure เป็นผู้คุม transaction เอง (BEGIN/COMMIT/ROLLBACK ในตัว procedure)
engine = create_engine(url, pool_pre_ping=True, isolation_level="AUTOCOMMIT")
