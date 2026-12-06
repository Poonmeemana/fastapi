-- schema.sql : ตาราง, constraint และ index
-- (init_db.py สร้างฐานข้อมูลและเลือกฐานข้อมูลให้เอง
--  ถ้ารันเองใน SSMS / Azure Data Studio ให้เลือกฐานข้อมูลก่อน)
--
-- หมายเหตุ: ข้อความทั้งหมดใช้ NVARCHAR เพื่อรองรับภาษาไทย
--           เงินใช้ DECIMAL(12,2) ไม่ใช้ FLOAT เพื่อไม่ให้เศษทศนิยมเพี้ยน

IF OBJECT_ID(N'dbo.categories', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.categories (
        id         INT           IDENTITY(1,1) NOT NULL,
        name       NVARCHAR(100) NOT NULL,
        created_at DATETIME2(0)  NOT NULL CONSTRAINT DF_categories_created_at DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_categories PRIMARY KEY (id),
        CONSTRAINT UQ_categories_name UNIQUE (name)
    );
END
GO

IF OBJECT_ID(N'dbo.suppliers', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.suppliers (
        id         INT           IDENTITY(1,1) NOT NULL,
        name       NVARCHAR(150) NOT NULL,
        phone      NVARCHAR(30)  NULL,
        email      NVARCHAR(150) NULL,
        created_at DATETIME2(0)  NOT NULL CONSTRAINT DF_suppliers_created_at DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_suppliers PRIMARY KEY (id),
        CONSTRAINT UQ_suppliers_name UNIQUE (name)
    );
END
GO

IF OBJECT_ID(N'dbo.products', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.products (
        id            INT            IDENTITY(1,1) NOT NULL,
        sku           NVARCHAR(50)   NULL,
        name          NVARCHAR(200)  NOT NULL,
        description   NVARCHAR(1000) NOT NULL CONSTRAINT DF_products_description DEFAULT N'',
        price         DECIMAL(12,2)  NOT NULL,
        quantity      INT            NOT NULL CONSTRAINT DF_products_quantity DEFAULT 0,
        reorder_level INT            NOT NULL CONSTRAINT DF_products_reorder_level DEFAULT 5,
        category_id   INT            NULL,
        supplier_id   INT            NULL,
        is_active     BIT            NOT NULL CONSTRAINT DF_products_is_active DEFAULT 1,
        created_at    DATETIME2(0)   NOT NULL CONSTRAINT DF_products_created_at DEFAULT SYSUTCDATETIME(),
        updated_at    DATETIME2(0)   NOT NULL CONSTRAINT DF_products_updated_at DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_products PRIMARY KEY (id),
        CONSTRAINT CK_products_price    CHECK (price >= 0),
        CONSTRAINT CK_products_quantity CHECK (quantity >= 0),
        CONSTRAINT CK_products_reorder  CHECK (reorder_level >= 0),
        CONSTRAINT FK_products_category FOREIGN KEY (category_id) REFERENCES dbo.categories (id),
        CONSTRAINT FK_products_supplier FOREIGN KEY (supplier_id) REFERENCES dbo.suppliers (id)
    );
END
GO

-- SKU ต้องไม่ซ้ำ แต่ยอมให้เป็น NULL ได้หลายแถว (filtered unique index)
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_products_sku' AND object_id = OBJECT_ID(N'dbo.products'))
    CREATE UNIQUE NONCLUSTERED INDEX UX_products_sku ON dbo.products (sku) WHERE sku IS NOT NULL;
GO

-- ใช้ตอน JOIN/กรองตามหมวดหมู่ (INCLUDE เพื่อให้ query รายงานไม่ต้องย้อนไปอ่านตารางหลัก)
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_products_category' AND object_id = OBJECT_ID(N'dbo.products'))
    CREATE NONCLUSTERED INDEX IX_products_category ON dbo.products (category_id) INCLUDE (price, quantity, is_active);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_products_supplier' AND object_id = OBJECT_ID(N'dbo.products'))
    CREATE NONCLUSTERED INDEX IX_products_supplier ON dbo.products (supplier_id);
GO

-- ประวัติการเคลื่อนไหวสต็อก (เพิ่มได้อย่างเดียว ไม่แก้/ไม่ลบ)
IF OBJECT_ID(N'dbo.stock_movements', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.stock_movements (
        id              BIGINT        IDENTITY(1,1) NOT NULL,
        product_id      INT           NOT NULL,
        movement_type   VARCHAR(10)   NOT NULL,
        quantity_change INT           NOT NULL,   -- บวก = รับเข้า, ลบ = จ่ายออก
        quantity_after  INT           NOT NULL,   -- ยอดคงเหลือหลังรายการนี้
        reason          NVARCHAR(200) NULL,
        created_at      DATETIME2(0)  NOT NULL CONSTRAINT DF_stock_movements_created_at DEFAULT SYSUTCDATETIME(),
        CONSTRAINT PK_stock_movements PRIMARY KEY (id),
        CONSTRAINT FK_stock_movements_product FOREIGN KEY (product_id) REFERENCES dbo.products (id),
        CONSTRAINT CK_stock_movements_after CHECK (quantity_after >= 0),
        CONSTRAINT CK_stock_movements_type CHECK (
               (movement_type = 'RECEIVE' AND quantity_change > 0)
            OR (movement_type = 'ISSUE'   AND quantity_change < 0)
            OR (movement_type = 'ADJUST'  AND quantity_change <> 0)
        )
    );
END
GO

-- ดูประวัติของสินค้าตัวเดียว (เรียงล่าสุดก่อน)
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_stock_movements_product_created' AND object_id = OBJECT_ID(N'dbo.stock_movements'))
    CREATE NONCLUSTERED INDEX IX_stock_movements_product_created
        ON dbo.stock_movements (product_id, created_at DESC) INCLUDE (movement_type, quantity_change, quantity_after);
GO

-- รายงานสินค้าที่จ่ายออกมากที่สุดในช่วงเวลาหนึ่ง
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_stock_movements_type_created' AND object_id = OBJECT_ID(N'dbo.stock_movements'))
    CREATE NONCLUSTERED INDEX IX_stock_movements_type_created
        ON dbo.stock_movements (movement_type, created_at) INCLUDE (product_id, quantity_change);
GO
