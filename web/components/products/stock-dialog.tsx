"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StockForm } from "@/components/products/stock-form";
import { useProducts } from "@/hooks/use-products";
import { useProductUiStore } from "@/stores/product-ui-store";

export function StockDialog() {
  const stockOpen = useProductUiStore((s) => s.stockOpen);
  const stockKey = useProductUiStore((s) => s.stockKey);
  const stockMode = useProductUiStore((s) => s.stockMode);
  const selected = useProductUiStore((s) => s.stockProduct);
  const closeStock = useProductUiStore((s) => s.closeStock);

  // ใช้ข้อมูลล่าสุดจาก query (สต็อกอาจเปลี่ยนหลังเปิด dialog เช่น หลังได้ 409)
  const { data } = useProducts();
  const product = data?.find((p) => p.id === selected?.id) ?? selected;

  return (
    <Dialog open={stockOpen} onOpenChange={(open) => !open && closeStock()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>
            {stockMode === "receive" ? "รับสินค้าเข้า" : "จ่ายสินค้าออก"}
          </DialogTitle>
          <DialogDescription>
            {product?.name}
            {product?.sku ? ` · SKU ${product.sku}` : ""}
          </DialogDescription>
        </DialogHeader>
        {product && (
          <StockForm
            key={stockKey}
            product={product}
            mode={stockMode}
            onDone={closeStock}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
