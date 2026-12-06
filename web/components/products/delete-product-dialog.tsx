"use client";

import { LoaderCircle } from "lucide-react";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useDeleteProduct } from "@/hooks/use-products";
import { useProductUiStore } from "@/stores/product-ui-store";

export function DeleteProductDialog() {
  const deleteOpen = useProductUiStore((s) => s.deleteOpen);
  const deleting = useProductUiStore((s) => s.deleting);
  const closeDelete = useProductUiStore((s) => s.closeDelete);
  const remove = useDeleteProduct();

  const handleDelete = () => {
    if (!deleting) return;
    remove.mutate(deleting.id, { onSuccess: closeDelete });
  };

  return (
    <AlertDialog
      open={deleteOpen}
      onOpenChange={(open) => !open && !remove.isPending && closeDelete()}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>ยืนยันการลบสินค้า</AlertDialogTitle>
          <AlertDialogDescription>
            ต้องการลบ “{deleting?.name}” ใช่หรือไม่ สินค้าจะถูกซ่อนจากรายการ
            แต่ประวัติการเคลื่อนไหวสต็อกยังคงถูกเก็บไว้
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button
            variant="outline"
            onClick={closeDelete}
            disabled={remove.isPending}
          >
            ยกเลิก
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={remove.isPending}
          >
            {remove.isPending && <LoaderCircle className="animate-spin" />}
            ลบสินค้า
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
