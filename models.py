from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ProductBase(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=1000)
    price: float = Field(ge=0, le=100_000_000)
    quantity: int = Field(ge=0, le=2_000_000_000)
    sku: str | None = Field(default=None, max_length=50)
    reorder_level: int = Field(default=5, ge=0, le=2_000_000_000)
    category_id: int | None = None
    supplier_id: int | None = None

    @field_validator("sku")
    @classmethod
    def blank_sku_to_none(cls, value: str | None) -> str | None:
        # SKU ว่างให้เก็บเป็น NULL (ฐานข้อมูลยอมให้ NULL ซ้ำได้ แต่ห้ามสตริงว่างซ้ำ)
        return value or None


class ProductCreate(ProductBase):
    """ข้อมูลที่รับตอนเพิ่มสินค้า (quantity = สต็อกเริ่มต้น)"""


class ProductUpdate(ProductBase):
    """ข้อมูลที่รับตอนแก้ไขสินค้า (ฟิลด์ที่ไม่ส่งมา จะคงค่าเดิมไว้)"""


class Product(ProductBase):
    id: int
    category_name: str | None = None
    supplier_name: str | None = None
    is_active: bool
    created_at: datetime
    updated_at: datetime


class StockChange(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    quantity: int = Field(gt=0, le=2_000_000_000)
    reason: str | None = Field(default=None, max_length=200)


class StockResult(BaseModel):
    quantity: int


class StockMovement(BaseModel):
    id: int
    movement_type: str
    quantity_change: int
    quantity_after: int
    reason: str | None = None
    created_at: datetime


class CategoryCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=100)


class Category(BaseModel):
    id: int
    name: str


class SupplierCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=150)
    phone: str | None = Field(default=None, max_length=30)
    email: str | None = Field(default=None, max_length=150)


class Supplier(BaseModel):
    id: int
    name: str
    phone: str | None = None
    email: str | None = None


class LowStockItem(BaseModel):
    id: int
    sku: str | None = None
    name: str
    quantity: int
    reorder_level: int
    shortage: int
    category_name: str | None = None
    supplier_name: str | None = None


class CategoryValue(BaseModel):
    category_name: str
    product_count: int
    total_units: int
    total_value: float


class TopIssuedItem(BaseModel):
    category_name: str
    product_id: int
    product_name: str
    units_issued: int
    rank_in_category: int
