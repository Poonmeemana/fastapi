import os
from contextlib import asynccontextmanager, contextmanager
from typing import Iterator, NoReturn

from fastapi import BackgroundTasks, FastAPI, HTTPException, Query, Response, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.engine import Connection
from sqlalchemy.exc import DBAPIError, IntegrityError

import repository as repo
from alerts import crossed_reorder_level, send_low_stock_alert
from database import engine
from models import (
    Category,
    CategoryCreate,
    CategoryValue,
    LowStockItem,
    Product,
    ProductCreate,
    ProductUpdate,
    StockChange,
    StockMovement,
    StockResult,
    Supplier,
    SupplierCreate,
    TopIssuedItem,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    # เช็กการเชื่อมต่อตั้งแต่เริ่ม ถ้ายังไม่ได้สร้างฐานข้อมูล ให้รัน: python database/init_db.py
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    yield


app = FastAPI(title="Product Inventory API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        # Deployed frontends, comma-separated, e.g. https://inventory-system.vercel.app
        *[o.strip() for o in os.getenv("ALLOWED_ORIGINS", "").split(",") if o.strip()],
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


def translate_db_error(exc: DBAPIError) -> NoReturn:
    """แปลง error จาก SQL Server (รวมรหัสที่ THROW ใน stored procedure) เป็น HTTP error"""
    message = str(exc.orig)
    if "(50001)" in message:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "ไม่พบสินค้า") from exc
    if "(50002)" in message:
        raise HTTPException(status.HTTP_409_CONFLICT, "สต็อกไม่เพียงพอ") from exc
    if "(50003)" in message:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "จำนวนต้องมากกว่า 0") from exc
    if isinstance(exc, IntegrityError):
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "ข้อมูลซ้ำหรือไม่ถูกต้อง เช่น SKU/ชื่อซ้ำ หรือไม่พบหมวดหมู่/ผู้จัดจำหน่ายที่เลือก",
        ) from exc
    raise exc


@contextmanager
def db() -> Iterator[Connection]:
    try:
        with engine.connect() as conn:
            yield conn
    except DBAPIError as exc:
        translate_db_error(exc)


def require_product(conn: Connection, product_id: int) -> dict:
    product = repo.get_product(conn, product_id)
    if product is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "ไม่พบสินค้า")
    return product


@app.get("/")
def greet():
    return {"status": "ok", "service": "Product Inventory API"}


# ---------- สินค้า ----------
@app.get("/products", response_model=list[Product])
def get_all_products():
    with db() as conn:
        return repo.list_products(conn)


@app.get("/products/{product_id}", response_model=Product)
def get_product(product_id: int):
    with db() as conn:
        return require_product(conn, product_id)


@app.post("/products", response_model=Product, status_code=status.HTTP_201_CREATED)
def add_product(payload: ProductCreate):
    with db() as conn:
        new_id = repo.create_product(conn, payload.model_dump())
        return require_product(conn, new_id)


@app.put("/products/{product_id}", response_model=Product)
def update_product(product_id: int, payload: ProductUpdate):
    with db() as conn:
        current = require_product(conn, product_id)
        # ฟิลด์ที่ client ไม่ได้ส่งมา (เช่น sku, category) ให้คงค่าเดิม
        merged = {**current, **payload.model_dump(exclude_unset=True)}
        repo.update_product(conn, product_id, merged)
        return require_product(conn, product_id)


@app.delete("/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(product_id: int):
    with db() as conn:
        repo.deactivate_product(conn, product_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- สต็อก ----------
@app.post("/products/{product_id}/receive", response_model=StockResult)
def receive_stock(product_id: int, payload: StockChange):
    with db() as conn:
        quantity = repo.receive_stock(conn, product_id, payload.quantity, payload.reason)
        return {"quantity": quantity}


@app.post("/products/{product_id}/issue", response_model=StockResult)
def issue_stock(product_id: int, payload: StockChange, background: BackgroundTasks):
    with db() as conn:
        quantity = repo.issue_stock(conn, product_id, payload.quantity, payload.reason)
        product = repo.get_product(conn, product_id)
    before = quantity + payload.quantity
    if product and crossed_reorder_level(before, quantity, product["reorder_level"]):
        # Runs after the response is sent, so the alert never slows down or breaks the issue.
        background.add_task(send_low_stock_alert, {**product, "quantity": quantity})
    return {"quantity": quantity}


@app.get("/products/{product_id}/movements", response_model=list[StockMovement])
def get_movements(product_id: int):
    with db() as conn:
        require_product(conn, product_id)
        return repo.list_movements(conn, product_id)


# ---------- หมวดหมู่ / ผู้จัดจำหน่าย ----------
@app.get("/categories", response_model=list[Category])
def get_categories():
    with db() as conn:
        return repo.list_categories(conn)


@app.post("/categories", response_model=Category, status_code=status.HTTP_201_CREATED)
def add_category(payload: CategoryCreate):
    with db() as conn:
        return repo.create_category(conn, payload.name)


@app.get("/suppliers", response_model=list[Supplier])
def get_suppliers():
    with db() as conn:
        return repo.list_suppliers(conn)


@app.post("/suppliers", response_model=Supplier, status_code=status.HTTP_201_CREATED)
def add_supplier(payload: SupplierCreate):
    with db() as conn:
        return repo.create_supplier(conn, payload.model_dump())


# ---------- รายงาน ----------
@app.get("/reports/low-stock", response_model=list[LowStockItem])
def low_stock_report():
    with db() as conn:
        return repo.low_stock_report(conn)


@app.get("/reports/value-by-category", response_model=list[CategoryValue])
def value_by_category_report():
    with db() as conn:
        return repo.value_by_category_report(conn)


@app.get("/reports/top-issued", response_model=list[TopIssuedItem])
def top_issued_report(
    days: int = Query(30, ge=1, le=3650),
    top: int = Query(3, ge=1, le=20),
):
    with db() as conn:
        return repo.top_issued_report(conn, days, top)
