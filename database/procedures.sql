-- procedures.sql : stored procedures
-- ทุก procedure ที่แก้ข้อมูลใช้รูปแบบเดียวกัน:
--   SET NOCOUNT ON  -> ไม่ส่งจำนวนแถวที่กระทบกลับไปให้ไดรเวอร์
--   BEGIN TRY / TRANSACTION / COMMIT, และ CATCH -> ROLLBACK แล้ว THROW ต่อ
--   WITH (UPDLOCK, ROWLOCK) -> ล็อกแถวสินค้าก่อนอ่านยอด กัน 2 คำสั่งแย่งตัดสต็อกพร้อมกัน
--
-- รหัส error ที่เรากำหนดเอง (Python จะแปลงเป็น HTTP status):
--   50001 = ไม่พบสินค้า        -> 404
--   50002 = สต็อกไม่เพียงพอ    -> 409
--   50003 = จำนวนไม่ถูกต้อง     -> 422

CREATE OR ALTER PROCEDURE dbo.sp_CreateProduct
    @Name            NVARCHAR(200),
    @Description     NVARCHAR(1000) = N'',
    @Price           DECIMAL(12,2),
    @InitialQuantity INT            = 0,
    @Sku             NVARCHAR(50)   = NULL,
    @ReorderLevel    INT            = 5,
    @CategoryId      INT            = NULL,
    @SupplierId      INT            = NULL
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        INSERT INTO dbo.products
            (sku, name, description, price, quantity, reorder_level, category_id, supplier_id)
        VALUES
            (@Sku, @Name, @Description, @Price, @InitialQuantity, @ReorderLevel, @CategoryId, @SupplierId);

        DECLARE @NewId INT = CAST(SCOPE_IDENTITY() AS INT);

        IF @InitialQuantity > 0
            INSERT INTO dbo.stock_movements (product_id, movement_type, quantity_change, quantity_after, reason)
            VALUES (@NewId, 'RECEIVE', @InitialQuantity, @InitialQuantity, N'สต็อกเริ่มต้น');

        COMMIT TRANSACTION;

        SELECT @NewId AS id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

-- แก้ข้อมูลสินค้า ถ้าจำนวนเปลี่ยนจะบันทึกเป็นรายการ ADJUST ในประวัติให้อัตโนมัติ
CREATE OR ALTER PROCEDURE dbo.sp_UpdateProduct
    @Id           INT,
    @Name         NVARCHAR(200),
    @Description  NVARCHAR(1000),
    @Price        DECIMAL(12,2),
    @Quantity     INT,
    @Sku          NVARCHAR(50) = NULL,
    @ReorderLevel INT          = 5,
    @CategoryId   INT          = NULL,
    @SupplierId   INT          = NULL
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @OldQuantity INT;

        SELECT @OldQuantity = quantity
        FROM dbo.products WITH (UPDLOCK, ROWLOCK)
        WHERE id = @Id AND is_active = 1;

        IF @OldQuantity IS NULL
            THROW 50001, N'ไม่พบสินค้า', 1;

        UPDATE dbo.products
        SET sku           = @Sku,
            name          = @Name,
            description   = @Description,
            price         = @Price,
            quantity      = @Quantity,
            reorder_level = @ReorderLevel,
            category_id   = @CategoryId,
            supplier_id   = @SupplierId,
            updated_at    = SYSUTCDATETIME()
        WHERE id = @Id;

        IF @Quantity <> @OldQuantity
            INSERT INTO dbo.stock_movements (product_id, movement_type, quantity_change, quantity_after, reason)
            VALUES (@Id, 'ADJUST', @Quantity - @OldQuantity, @Quantity, N'ปรับยอดจากการแก้ไขสินค้า');

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

-- "ลบ" สินค้า = soft delete เพราะสินค้าที่มีประวัติสต็อกแล้วลบจริงไม่ได้ (ติด foreign key)
CREATE OR ALTER PROCEDURE dbo.sp_DeactivateProduct
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;

    UPDATE dbo.products
    SET is_active = 0, updated_at = SYSUTCDATETIME()
    WHERE id = @Id AND is_active = 1;

    IF @@ROWCOUNT = 0
        THROW 50001, N'ไม่พบสินค้า', 1;
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_ReceiveStock
    @ProductId INT,
    @Quantity  INT,
    @Reason    NVARCHAR(200) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @Quantity IS NULL OR @Quantity <= 0
        THROW 50003, N'จำนวนต้องมากกว่า 0', 1;

    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @Current INT;

        SELECT @Current = quantity
        FROM dbo.products WITH (UPDLOCK, ROWLOCK)
        WHERE id = @ProductId AND is_active = 1;

        IF @Current IS NULL
            THROW 50001, N'ไม่พบสินค้า', 1;

        DECLARE @NewQuantity INT = @Current + @Quantity;

        UPDATE dbo.products
        SET quantity = @NewQuantity, updated_at = SYSUTCDATETIME()
        WHERE id = @ProductId;

        INSERT INTO dbo.stock_movements (product_id, movement_type, quantity_change, quantity_after, reason)
        VALUES (@ProductId, 'RECEIVE', @Quantity, @NewQuantity, @Reason);

        COMMIT TRANSACTION;

        SELECT @NewQuantity AS quantity;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_IssueStock
    @ProductId INT,
    @Quantity  INT,
    @Reason    NVARCHAR(200) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @Quantity IS NULL OR @Quantity <= 0
        THROW 50003, N'จำนวนต้องมากกว่า 0', 1;

    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @Current INT;

        SELECT @Current = quantity
        FROM dbo.products WITH (UPDLOCK, ROWLOCK)
        WHERE id = @ProductId AND is_active = 1;

        IF @Current IS NULL
            THROW 50001, N'ไม่พบสินค้า', 1;

        IF @Current < @Quantity
            THROW 50002, N'สต็อกไม่เพียงพอ', 1;

        DECLARE @NewQuantity INT = @Current - @Quantity;

        UPDATE dbo.products
        SET quantity = @NewQuantity, updated_at = SYSUTCDATETIME()
        WHERE id = @ProductId;

        INSERT INTO dbo.stock_movements (product_id, movement_type, quantity_change, quantity_after, reason)
        VALUES (@ProductId, 'ISSUE', -@Quantity, @NewQuantity, @Reason);

        COMMIT TRANSACTION;

        SELECT @NewQuantity AS quantity;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

-- รายงาน 1: สินค้าที่ต่ำกว่าจุดสั่งซื้อ (JOIN 3 ตาราง)
CREATE OR ALTER PROCEDURE dbo.sp_GetLowStockReport
AS
BEGIN
    SET NOCOUNT ON;

    SELECT p.id,
           p.sku,
           p.name,
           p.quantity,
           p.reorder_level,
           p.reorder_level - p.quantity AS shortage,
           c.name AS category_name,
           s.name AS supplier_name
    FROM dbo.products AS p
    LEFT JOIN dbo.categories AS c ON c.id = p.category_id
    LEFT JOIN dbo.suppliers  AS s ON s.id = p.supplier_id
    WHERE p.is_active = 1
      AND p.quantity < p.reorder_level
    ORDER BY shortage DESC, p.name;
END
GO

-- รายงาน 2: มูลค่าสต็อกแยกตามหมวดหมู่ (GROUP BY + aggregate)
CREATE OR ALTER PROCEDURE dbo.sp_GetInventoryValueByCategory
AS
BEGIN
    SET NOCOUNT ON;

    SELECT COALESCE(c.name, N'(ไม่ระบุหมวดหมู่)') AS category_name,
           COUNT(*)                               AS product_count,
           SUM(p.quantity)                        AS total_units,
           SUM(p.quantity * p.price)              AS total_value
    FROM dbo.products AS p
    LEFT JOIN dbo.categories AS c ON c.id = p.category_id
    WHERE p.is_active = 1
    GROUP BY c.id, c.name
    ORDER BY total_value DESC;
END
GO

-- รายงาน 3: สินค้าที่จ่ายออกมากที่สุด N อันดับแรกในแต่ละหมวด (CTE + window function)
CREATE OR ALTER PROCEDURE dbo.sp_GetTopIssuedByCategory
    @Days INT = 30,
    @TopN INT = 3
AS
BEGIN
    SET NOCOUNT ON;

    WITH issued AS (
        SELECT p.id          AS product_id,
               p.name        AS product_name,
               p.category_id AS category_id,
               SUM(-m.quantity_change) AS units_issued
        FROM dbo.stock_movements AS m
        JOIN dbo.products        AS p ON p.id = m.product_id
        WHERE m.movement_type = 'ISSUE'
          AND m.created_at >= DATEADD(DAY, -@Days, SYSUTCDATETIME())
        GROUP BY p.id, p.name, p.category_id
    ),
    ranked AS (
        SELECT i.product_id,
               i.product_name,
               i.category_id,
               i.units_issued,
               ROW_NUMBER() OVER (
                   PARTITION BY i.category_id
                   ORDER BY i.units_issued DESC, i.product_name
               ) AS rank_in_category
        FROM issued AS i
    )
    SELECT COALESCE(c.name, N'(ไม่ระบุหมวดหมู่)') AS category_name,
           r.product_id,
           r.product_name,
           r.units_issued,
           r.rank_in_category
    FROM ranked AS r
    LEFT JOIN dbo.categories AS c ON c.id = r.category_id
    WHERE r.rank_in_category <= @TopN
    ORDER BY category_name, r.rank_in_category;
END
GO
