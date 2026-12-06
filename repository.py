"""ชั้นเรียก SQL / stored procedure ทั้งหมดอยู่ที่นี่ (main.py มีแต่ route)"""
from decimal import Decimal
from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Connection, Row

PRODUCT_SELECT = """
    SELECT p.id, p.sku, p.name, p.description, p.price, p.quantity, p.reorder_level,
           p.category_id, c.name AS category_name,
           p.supplier_id, s.name AS supplier_name,
           p.is_active, p.created_at, p.updated_at
    FROM dbo.products AS p
    LEFT JOIN dbo.categories AS c ON c.id = p.category_id
    LEFT JOIN dbo.suppliers  AS s ON s.id = p.supplier_id
"""


def _to_dict(row: Row) -> dict[str, Any]:
    # DECIMAL จากฐานข้อมูลเป็น Decimal -> แปลงเป็น float ให้ JSON
    return {k: float(v) if isinstance(v, Decimal) else v for k, v in row._mapping.items()}


def _rows(conn: Connection, sql: str, params: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    return [_to_dict(r) for r in conn.execute(text(sql), params or {})]


def _product_params(data: dict[str, Any]) -> dict[str, Any]:
    return {
        "name": data["name"],
        "description": data.get("description") or "",
        "price": Decimal(str(data["price"])).quantize(Decimal("0.01")),
        "quantity": data["quantity"],
        "sku": data.get("sku"),
        "reorder_level": data.get("reorder_level", 5),
        "category_id": data.get("category_id"),
        "supplier_id": data.get("supplier_id"),
    }


# ---------- สินค้า ----------
def list_products(conn: Connection) -> list[dict[str, Any]]:
    return _rows(conn, PRODUCT_SELECT + " WHERE p.is_active = 1 ORDER BY p.id")


def get_product(conn: Connection, product_id: int) -> dict[str, Any] | None:
    rows = _rows(
        conn,
        PRODUCT_SELECT + " WHERE p.id = :id AND p.is_active = 1",
        {"id": product_id},
    )
    return rows[0] if rows else None


def create_product(conn: Connection, data: dict[str, Any]) -> int:
    return conn.execute(
        text(
            """
            EXEC dbo.sp_CreateProduct
                @Name = :name, @Description = :description, @Price = :price,
                @InitialQuantity = :quantity, @Sku = :sku, @ReorderLevel = :reorder_level,
                @CategoryId = :category_id, @SupplierId = :supplier_id
            """
        ),
        _product_params(data),
    ).scalar_one()


def update_product(conn: Connection, product_id: int, data: dict[str, Any]) -> None:
    conn.execute(
        text(
            """
            EXEC dbo.sp_UpdateProduct
                @Id = :id, @Name = :name, @Description = :description, @Price = :price,
                @Quantity = :quantity, @Sku = :sku, @ReorderLevel = :reorder_level,
                @CategoryId = :category_id, @SupplierId = :supplier_id
            """
        ),
        {**_product_params(data), "id": product_id},
    )


def deactivate_product(conn: Connection, product_id: int) -> None:
    conn.execute(text("EXEC dbo.sp_DeactivateProduct @Id = :id"), {"id": product_id})


# ---------- สต็อก ----------
def receive_stock(conn: Connection, product_id: int, quantity: int, reason: str | None) -> int:
    return conn.execute(
        text("EXEC dbo.sp_ReceiveStock @ProductId = :id, @Quantity = :qty, @Reason = :reason"),
        {"id": product_id, "qty": quantity, "reason": reason},
    ).scalar_one()


def issue_stock(conn: Connection, product_id: int, quantity: int, reason: str | None) -> int:
    return conn.execute(
        text("EXEC dbo.sp_IssueStock @ProductId = :id, @Quantity = :qty, @Reason = :reason"),
        {"id": product_id, "qty": quantity, "reason": reason},
    ).scalar_one()


def list_movements(conn: Connection, product_id: int) -> list[dict[str, Any]]:
    return _rows(
        conn,
        """
        SELECT TOP (200) id, movement_type, quantity_change, quantity_after, reason, created_at
        FROM dbo.stock_movements
        WHERE product_id = :id
        ORDER BY id DESC
        """,
        {"id": product_id},
    )


# ---------- หมวดหมู่ / ผู้จัดจำหน่าย ----------
def list_categories(conn: Connection) -> list[dict[str, Any]]:
    return _rows(conn, "SELECT id, name FROM dbo.categories ORDER BY name")


def create_category(conn: Connection, name: str) -> dict[str, Any]:
    return _rows(
        conn,
        "INSERT INTO dbo.categories (name) OUTPUT INSERTED.id, INSERTED.name VALUES (:name)",
        {"name": name},
    )[0]


def list_suppliers(conn: Connection) -> list[dict[str, Any]]:
    return _rows(conn, "SELECT id, name, phone, email FROM dbo.suppliers ORDER BY name")


def create_supplier(conn: Connection, data: dict[str, Any]) -> dict[str, Any]:
    return _rows(
        conn,
        """
        INSERT INTO dbo.suppliers (name, phone, email)
        OUTPUT INSERTED.id, INSERTED.name, INSERTED.phone, INSERTED.email
        VALUES (:name, :phone, :email)
        """,
        data,
    )[0]


# ---------- รายงาน ----------
def low_stock_report(conn: Connection) -> list[dict[str, Any]]:
    return _rows(conn, "EXEC dbo.sp_GetLowStockReport")


def value_by_category_report(conn: Connection) -> list[dict[str, Any]]:
    return _rows(conn, "EXEC dbo.sp_GetInventoryValueByCategory")


def top_issued_report(conn: Connection, days: int, top: int) -> list[dict[str, Any]]:
    return _rows(
        conn,
        "EXEC dbo.sp_GetTopIssuedByCategory @Days = :days, @TopN = :top",
        {"days": days, "top": top},
    )
