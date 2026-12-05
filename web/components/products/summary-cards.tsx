import type { ReactNode } from "react";
import { Boxes, Coins, TriangleAlert } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import type { Product } from "@/lib/api";
import { LOW_STOCK_THRESHOLD } from "@/lib/config";
import { formatCurrency, formatInteger } from "@/lib/format";

function SummaryCard({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4">
        <div className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          {icon}
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="text-2xl font-semibold tracking-tight">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export function SummaryCards({ products }: { products: Product[] }) {
  const totalValue = products.reduce((sum, p) => sum + p.price * p.quantity, 0);
  const lowStock = products.filter(
    (p) => p.quantity < LOW_STOCK_THRESHOLD,
  ).length;

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <SummaryCard
        icon={<Boxes className="size-5" />}
        label="สินค้าทั้งหมด"
        value={`${formatInteger(products.length)} รายการ`}
      />
      <SummaryCard
        icon={<Coins className="size-5" />}
        label="มูลค่าสต็อกรวม"
        value={formatCurrency(totalValue)}
      />
      <SummaryCard
        icon={<TriangleAlert className="size-5" />}
        label={`สินค้าใกล้หมด (< ${LOW_STOCK_THRESHOLD})`}
        value={`${formatInteger(lowStock)} รายการ`}
      />
    </div>
  );
}
