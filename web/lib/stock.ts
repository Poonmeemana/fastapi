import { LOW_STOCK_THRESHOLD } from "@/lib/config"
import type { MovementType } from "@/lib/api"

type StockLevel = { quantity: number; reorder_level?: number | null }

/** จุดสั่งซื้อของสินค้า (ใช้ค่ากลางเมื่อไม่มีข้อมูล) */
export const getReorderLevel = (p: StockLevel) =>
  p.reorder_level ?? LOW_STOCK_THRESHOLD

/** สต็อกต่ำกว่าจุดสั่งซื้อของสินค้าตัวนั้น */
export const isLowStock = (p: StockLevel) => p.quantity < getReorderLevel(p)

export const MOVEMENT_LABELS: Record<MovementType, string> = {
  RECEIVE: "รับเข้า",
  ISSUE: "จ่ายออก",
  ADJUST: "ปรับยอด",
}
