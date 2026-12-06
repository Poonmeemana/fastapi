"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ProductForm } from "@/components/products/product-form";
import { useProductUiStore } from "@/stores/product-ui-store";

export function ProductFormDialog() {
  const formOpen = useProductUiStore((s) => s.formOpen);
  const formKey = useProductUiStore((s) => s.formKey);
  const editing = useProductUiStore((s) => s.editing);
  const closeForm = useProductUiStore((s) => s.closeForm);

  return (
    <Dialog open={formOpen} onOpenChange={(open) => !open && closeForm()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {editing ? "แก้ไขสินค้า" : "เพิ่มสินค้าใหม่"}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? `รหัสสินค้า ${editing.id}${editing.sku ? ` · SKU ${editing.sku}` : ""}`
              : "กรอกข้อมูลสินค้าที่ต้องการเพิ่มเข้าระบบ"}
          </DialogDescription>
        </DialogHeader>
        <ProductForm key={formKey} product={editing} onDone={closeForm} />
      </DialogContent>
    </Dialog>
  );
}
