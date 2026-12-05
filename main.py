from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Response, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

import database_models
from database import engine, session
from models import Product, ProductCreate, ProductUpdate

# ตั้งเป็น False ถ้าไม่ต้องการข้อมูลตัวอย่างตอนตารางว่าง
SEED_SAMPLE_DATA = True

SAMPLE_PRODUCTS = [
    {"name": "Phone", "description": "Budget phone", "price": 99.99, "quantity": 10},
    {"name": "Laptop", "description": "Gaming laptop", "price": 999.99, "quantity": 6},
]


def get_db():
    db = session()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    database_models.Base.metadata.create_all(bind=engine)
    db = session()
    try:
        if SEED_SAMPLE_DATA and db.query(database_models.Product).count() == 0:
            db.add_all(database_models.Product(**p) for p in SAMPLE_PRODUCTS)
            db.commit()

        # ซิงก์ลำดับ id ของ PostgreSQL ให้ตรงกับข้อมูลจริง
        # (กันปัญหา id ซ้ำ ถ้าเคยใส่ id เองมาก่อน)
        db.execute(
            text(
                "SELECT setval(pg_get_serial_sequence('product', 'id'), "
                "COALESCE((SELECT MAX(id) FROM product), 0) + 1, false)"
            )
        )
        db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title="Product Inventory API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_or_404(db: Session, product_id: int) -> database_models.Product:
    db_product = (
        db.query(database_models.Product)
        .filter(database_models.Product.id == product_id)
        .first()
    )
    if not db_product:
        raise HTTPException(status_code=404, detail="ไม่พบสินค้า")
    return db_product


@app.get("/")
def greet():
    return {"status": "ok", "service": "Product Inventory API"}


@app.get("/products", response_model=list[Product])
def get_all_products(db: Session = Depends(get_db)):
    return db.query(database_models.Product).order_by(database_models.Product.id).all()


@app.get("/products/{product_id}", response_model=Product)
def get_product(product_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, product_id)


@app.post("/products", response_model=Product, status_code=status.HTTP_201_CREATED)
def add_product(product: ProductCreate, db: Session = Depends(get_db)):
    db_product = database_models.Product(**product.model_dump())
    db.add(db_product)
    db.commit()
    db.refresh(db_product)
    return db_product


@app.put("/products/{product_id}", response_model=Product)
def update_product(product_id: int, product: ProductUpdate, db: Session = Depends(get_db)):
    db_product = get_or_404(db, product_id)
    for field, value in product.model_dump().items():
        setattr(db_product, field, value)
    db.commit()
    db.refresh(db_product)
    return db_product


@app.delete("/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(product_id: int, db: Session = Depends(get_db)):
    db_product = get_or_404(db, product_id)
    db.delete(db_product)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
