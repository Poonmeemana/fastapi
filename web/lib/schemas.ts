import { z } from "zod"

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
    .max(2_000_000_000, "จำนวนสูงเกินไป"),
})

export type ProductFormValues = z.infer<typeof productFormSchema>
