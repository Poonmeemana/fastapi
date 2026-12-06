import type { QueryClient } from "@tanstack/react-query"

export const productKeys = { all: ["products"] as const }

export const movementKeys = {
  all: ["stock-movements"] as const,
  list: (productId: number) => ["stock-movements", productId] as const,
}

export const categoryKeys = { all: ["categories"] as const }
export const supplierKeys = { all: ["suppliers"] as const }

export const reportKeys = {
  all: ["reports"] as const,
  lowStock: ["reports", "low-stock"] as const,
  valueByCategory: ["reports", "value-by-category"] as const,
  topIssued: (days: number, top: number) =>
    ["reports", "top-issued", days, top] as const,
}

/** หลังข้อมูลสต็อกเปลี่ยน: โหลดรายการสินค้า ประวัติของสินค้านั้น และรายงานทั้งหมดใหม่ */
export function invalidateInventory(queryClient: QueryClient, productId?: number) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: productKeys.all }),
    queryClient.invalidateQueries({
      queryKey:
        productId === undefined ? movementKeys.all : movementKeys.list(productId),
    }),
    queryClient.invalidateQueries({ queryKey: reportKeys.all }),
  ])
}
