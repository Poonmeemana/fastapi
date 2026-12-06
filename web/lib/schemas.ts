import { z } from "zod"

const MAX_INT = 2_000_000_000

export const productFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "กรุณากรอกชื่อสินค้า")
    .max(200, "ชื่อสินค้ายาวเกิน 200 ตัวอักษร"),
  description: z.string().trim().max(1000, "รายละเอียดยาวเกิน 1,000 ตัวอักษร"),
  price: z
    .number({ message: "กรุณากรอกราคา" })
    .min(0, "ราคาต้องไม่ติดลบ")
    .max(100_000_000, "ราคาสูงเกินไป"),
  quantity: z
    .number({ message: "กรุณากรอกจำนวน" })
    .int("จำนวนต้องเป็นจำนวนเต็ม")
    .min(0, "จำนวนต้องไม่ติดลบ")
    .max(MAX_INT, "จำนวนสูงเกินไป"),
  // ช่องว่างจะถูกแปลงเป็น null ตอนส่งไป API
  sku: z.string().trim().max(50, "SKU ยาวเกิน 50 ตัวอักษร"),
  reorder_level: z
    .number({ message: "กรุณากรอกจุดสั่งซื้อ" })
    .int("จุดสั่งซื้อต้องเป็นจำนวนเต็ม")
    .min(0, "จุดสั่งซื้อต้องไม่ติดลบ")
    .max(MAX_INT, "จุดสั่งซื้อสูงเกินไป"),
  category_id: z.number().int().nullable(),
  supplier_id: z.number().int().nullable(),
})

export type ProductFormValues = z.infer<typeof productFormSchema>

/** สร้าง schema ของฟอร์มรับเข้า/จ่ายออก; ถ้าระบุ maxQuantity จะตรวจไม่ให้เกินสต็อกคงเหลือ */
export function makeStockFormSchema(maxQuantity?: number) {
  let quantity = z
    .number({ message: "กรุณากรอกจำนวน" })
    .int("จำนวนต้องเป็นจำนวนเต็ม")
    .min(1, "จำนวนต้องมากกว่า 0")
    .max(MAX_INT, "จำนวนสูงเกินไป")
  if (maxQuantity !== undefined) {
    quantity = quantity.max(
      maxQuantity,
      `จำนวนเกินสต็อกคงเหลือ (${maxQuantity.toLocaleString("th-TH")})`,
    )
  }
  return z.object({
    quantity,
    reason: z.string().trim().max(200, "เหตุผลยาวเกิน 200 ตัวอักษร"),
  })
}

export type StockFormValues = z.infer<ReturnType<typeof makeStockFormSchema>>
