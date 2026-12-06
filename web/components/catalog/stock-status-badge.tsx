import { Badge } from "@/components/ui/badge";
import type { Product } from "@/lib/api";
import { isLowStock } from "@/lib/stock";

export function StockStatusBadge({
  product,
}: {
  product: Pick<Product, "quantity" | "reorder_level">;
}) {
  if (product.quantity <= 0)
    return <Badge variant="destructive">สินค้าหมด</Badge>;
  if (isLowStock(product)) return <Badge variant="outline">เหลือน้อย</Badge>;
  return <Badge variant="secondary">พร้อมจำหน่าย</Badge>;
}
