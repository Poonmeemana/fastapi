from pydantic import BaseModel, ConfigDict, Field


class ProductBase(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=1000)
    price: float = Field(ge=0)
    quantity: int = Field(ge=0)


class ProductCreate(ProductBase):
    """ข้อมูลที่รับตอนเพิ่มสินค้า (ไม่มี id เพราะฐานข้อมูลสร้างให้)"""


class ProductUpdate(ProductBase):
    """ข้อมูลที่รับตอนแก้ไขสินค้า"""


class Product(ProductBase):
    """ข้อมูลที่ส่งกลับไปให้ frontend"""

    id: int
    model_config = ConfigDict(from_attributes=True)
