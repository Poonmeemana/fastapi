"use client";

import { MovementList } from "@/components/products/movement-list";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useProducts } from "@/hooks/use-products";
import { formatInteger } from "@/lib/format";
import { useProductUiStore } from "@/stores/product-ui-store";

export function MovementHistorySheet() {
  const historyOpen = useProductUiStore((s) => s.historyOpen);
  const selected = useProductUiStore((s) => s.historyProduct);
  const closeHistory = useProductUiStore((s) => s.closeHistory);
  const { data } = useProducts();
  const product = data?.find((p) => p.id === selected?.id) ?? selected;

  return (
    <Sheet open={historyOpen} onOpenChange={(open) => !open && closeHistory()}>
      <SheetContent className="data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        <SheetHeader className="pr-12">
          <SheetTitle>ประวัติการเคลื่อนไหวสต็อก</SheetTitle>
          <SheetDescription>
            {product?.name}
            {product?.sku ? ` · SKU ${product.sku}` : ""}
            {product ? ` · คงเหลือ ${formatInteger(product.quantity)}` : ""}
            {" · แสดงล่าสุดไม่เกิน 200 รายการ"}
          </SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-4 pb-4">
          {product && <MovementList productId={product.id} />}
        </div>
      </SheetContent>
    </Sheet>
  );
}
