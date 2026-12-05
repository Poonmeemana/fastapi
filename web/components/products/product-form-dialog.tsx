"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSaveProduct } from "@/hooks/use-products";
import type { Product } from "@/lib/api";
import { productFormSchema, type ProductFormValues } from "@/lib/schemas";
import { useProductUiStore } from "@/stores/product-ui-store";

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-sm text-destructive">{message}</p>;
}

function ProductForm({
  product,
  onDone,
}: {
  product: Product | null;
  onDone: () => void;
}) {
  const save = useSaveProduct();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: product?.name ?? "",
      description: product?.description ?? "",
      price: product?.price,
      quantity: product?.quantity,
    },
  });

  const onSubmit = (values: ProductFormValues) =>
    save.mutate({ id: product?.id, values }, { onSuccess: onDone });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">ชื่อสินค้า</Label>
        <Input id="name" aria-invalid={!!errors.name} {...register("name")} />
        <FieldError message={errors.name?.message} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">รายละเอียด</Label>
        <Input
          id="description"
          aria-invalid={!!errors.description}
          {...register("description")}
        />
        <FieldError message={errors.description?.message} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="price">ราคา (บาท)</Label>
          <Input
            id="price"
            type="number"
            step="0.01"
            inputMode="decimal"
            aria-invalid={!!errors.price}
            {...register("price", { valueAsNumber: true })}
          />
          <FieldError message={errors.price?.message} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="quantity">จำนวน</Label>
          <Input
            id="quantity"
            type="number"
            step="1"
            inputMode="numeric"
            aria-invalid={!!errors.quantity}
            {...register("quantity", { valueAsNumber: true })}
          />
          <FieldError message={errors.quantity?.message} />
        </div>
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onDone}
          disabled={save.isPending}
        >
          ยกเลิก
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <LoaderCircle className="animate-spin" />}
          {product ? "บันทึกการแก้ไข" : "เพิ่มสินค้า"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ProductFormDialog() {
  const formOpen = useProductUiStore((s) => s.formOpen);
  const formKey = useProductUiStore((s) => s.formKey);
  const editing = useProductUiStore((s) => s.editing);
  const closeForm = useProductUiStore((s) => s.closeForm);

  return (
    <Dialog open={formOpen} onOpenChange={(open) => !open && closeForm()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {editing ? "แก้ไขสินค้า" : "เพิ่มสินค้าใหม่"}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? `รหัสสินค้า ${editing.id}`
              : "กรอกข้อมูลสินค้าที่ต้องการเพิ่มเข้าระบบ"}
          </DialogDescription>
        </DialogHeader>
        <ProductForm key={formKey} product={editing} onDone={closeForm} />
      </DialogContent>
    </Dialog>
  );
}
