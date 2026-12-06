import { StockStatusBadge } from "@/components/catalog/stock-status-badge";
import { Card, CardContent } from "@/components/ui/card";
import type { Product } from "@/lib/api";
import { formatCurrency } from "@/lib/format";

export function CatalogProductCard({ product }: { product: Product }) {
  return (
    <Card className="h-full">
      <CardContent className="flex h-full flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">
              {product.category_name ?? "ไม่ระบุหมวดหมู่"}
            </p>
            <h2 className="font-semibold">{product.name}</h2>
          </div>
          <StockStatusBadge product={product} />
        </div>
        <p className="flex-1 text-sm text-muted-foreground">
          {product.description || "ไม่มีรายละเอียด"}
        </p>
        <p className="text-xl font-semibold tabular-nums">
          {formatCurrency(product.price)}
        </p>
      </CardContent>
    </Card>
  );
}
