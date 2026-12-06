-- seed.sql : ข้อมูลตัวอย่าง (รันซ้ำได้ ถ้ามีสินค้าอยู่แล้วจะไม่ใส่ซ้ำ)
-- ใช้ stored procedure สร้างสินค้าและตัดสต็อก เพื่อให้มีประวัติการเคลื่อนไหวจริง

IF NOT EXISTS (SELECT 1 FROM dbo.products)
BEGIN
    INSERT INTO dbo.categories (name) VALUES
        (N'อุปกรณ์อิเล็กทรอนิกส์'),
        (N'อุปกรณ์เสริม'),
        (N'เครื่องใช้สำนักงาน');

    INSERT INTO dbo.suppliers (name, phone, email) VALUES
        (N'บริษัท ไทยเทค ซัพพลาย จำกัด', N'02-123-4567', N'sales@thaitech.example'),
        (N'ห้างหุ้นส่วน สยามออฟฟิศ',       N'02-987-6543', N'contact@siamoffice.example');

    DECLARE @Elec INT = (SELECT id FROM dbo.categories WHERE name = N'อุปกรณ์อิเล็กทรอนิกส์');
    DECLARE @Acc  INT = (SELECT id FROM dbo.categories WHERE name = N'อุปกรณ์เสริม');
    DECLARE @Off  INT = (SELECT id FROM dbo.categories WHERE name = N'เครื่องใช้สำนักงาน');
    DECLARE @Tech INT = (SELECT id FROM dbo.suppliers  WHERE name = N'บริษัท ไทยเทค ซัพพลาย จำกัด');
    DECLARE @Siam INT = (SELECT id FROM dbo.suppliers  WHERE name = N'ห้างหุ้นส่วน สยามออฟฟิศ');

    EXEC dbo.sp_CreateProduct @Name = N'สมาร์ทโฟน',        @Description = N'โทรศัพท์รุ่นประหยัด',       @Price = 8990.00,  @InitialQuantity = 10,  @Sku = N'ELEC-001', @CategoryId = @Elec, @SupplierId = @Tech;
    EXEC dbo.sp_CreateProduct @Name = N'โน้ตบุ๊กเกมมิ่ง',    @Description = N'โน้ตบุ๊กสเปกสูง',          @Price = 29900.00, @InitialQuantity = 6,   @Sku = N'ELEC-002', @CategoryId = @Elec, @SupplierId = @Tech;
    EXEC dbo.sp_CreateProduct @Name = N'เมาส์ไร้สาย',        @Description = N'เมาส์ไร้สาย 2.4GHz',       @Price = 450.00,   @InitialQuantity = 40,  @Sku = N'ACC-001',  @CategoryId = @Acc,  @SupplierId = @Tech;
    EXEC dbo.sp_CreateProduct @Name = N'สาย USB-C',          @Description = N'สายชาร์จ USB-C ยาว 1 เมตร', @Price = 150.00,   @InitialQuantity = 30,  @Sku = N'ACC-002',  @CategoryId = @Acc,  @SupplierId = @Tech;
    EXEC dbo.sp_CreateProduct @Name = N'กระดาษ A4 (รีม)',     @Description = N'กระดาษถ่ายเอกสาร 80 แกรม',  @Price = 125.00,   @InitialQuantity = 25,  @Sku = N'OFF-001',  @CategoryId = @Off,  @SupplierId = @Siam;
    EXEC dbo.sp_CreateProduct @Name = N'ปากกาลูกลื่น',        @Description = N'ปากกาสีน้ำเงิน',            @Price = 12.00,    @InitialQuantity = 200, @Sku = N'OFF-002',  @CategoryId = @Off,  @SupplierId = @Siam;
    EXEC dbo.sp_CreateProduct @Name = N'เครื่องเย็บกระดาษ',    @Description = N'เครื่องเย็บกระดาษขนาดกลาง', @Price = 85.00,    @InitialQuantity = 20,  @Sku = N'OFF-003',  @CategoryId = @Off,  @SupplierId = @Siam;

    -- จำลองการขาย เพื่อให้รายงานมีข้อมูล
    DECLARE @Phone  INT = (SELECT id FROM dbo.products WHERE sku = N'ELEC-001');
    DECLARE @Laptop INT = (SELECT id FROM dbo.products WHERE sku = N'ELEC-002');
    DECLARE @Mouse  INT = (SELECT id FROM dbo.products WHERE sku = N'ACC-001');
    DECLARE @Cable  INT = (SELECT id FROM dbo.products WHERE sku = N'ACC-002');
    DECLARE @Paper  INT = (SELECT id FROM dbo.products WHERE sku = N'OFF-001');
    DECLARE @Pen    INT = (SELECT id FROM dbo.products WHERE sku = N'OFF-002');
    DECLARE @Stapler INT = (SELECT id FROM dbo.products WHERE sku = N'OFF-003');

    EXEC dbo.sp_IssueStock @ProductId = @Phone,   @Quantity = 2,  @Reason = N'ขายหน้าร้าน';
    EXEC dbo.sp_IssueStock @ProductId = @Phone,   @Quantity = 1,  @Reason = N'ขายออนไลน์';
    EXEC dbo.sp_IssueStock @ProductId = @Laptop,  @Quantity = 2,  @Reason = N'ขายหน้าร้าน';
    EXEC dbo.sp_IssueStock @ProductId = @Mouse,   @Quantity = 12, @Reason = N'ขายหน้าร้าน';
    EXEC dbo.sp_IssueStock @ProductId = @Mouse,   @Quantity = 8,  @Reason = N'ขายออนไลน์';
    EXEC dbo.sp_IssueStock @ProductId = @Cable,   @Quantity = 27, @Reason = N'ขายส่ง';
    EXEC dbo.sp_IssueStock @ProductId = @Paper,   @Quantity = 10, @Reason = N'เบิกใช้ภายใน';
    EXEC dbo.sp_IssueStock @ProductId = @Pen,     @Quantity = 60, @Reason = N'เบิกใช้ภายใน';
    EXEC dbo.sp_IssueStock @ProductId = @Stapler, @Quantity = 6,  @Reason = N'ขายหน้าร้าน';
    EXEC dbo.sp_ReceiveStock @ProductId = @Mouse, @Quantity = 10, @Reason = N'รับสินค้าเข้าล็อตใหม่';
END
GO
