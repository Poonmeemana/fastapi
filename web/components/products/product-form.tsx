"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";

import { FieldError } from "@/components/form/field-error";
import { NullableIdSelect } from "@/components/form/nullable-id-select";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCategories } from "@/hooks/use-categories";
import { useSaveProduct } from "@/hooks/use-products";
import { useSuppliers } from "@/hooks/use-suppliers";
import type { Product } from "@/lib/api";
import { LOW_STOCK_THRESHOLD } from "@/lib/config";
import { productFormSchema, type ProductFormValues } from "@/lib/schemas";

export function ProductForm({
  product,
  onDone,
}: {
  product: Product | null;
  onDone: () => void;
}) {
  const save = useSaveProduct();
  const categories = useCategories();
  const suppliers = useSuppliers();
  const isEdit = product !== null;

  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: product?.name ?? "",
      description: product?.description ?? "",
      price: product?.price,
      quantity: product?.quantity ?? 0,
      sku: product?.sku ?? "",
      reorder_level: product?.reorder_level ?? LOW_STOCK_THRESHOLD,
      category_id: product?.category_id ?? null,
      supplier_id: product?.supplier_id ?? null,
    },
  });

  const onSubmit = (values: ProductFormValues) =>
    save.mutate({ id: product?.id, values }, { onSuccess: onDone });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2 space-y-2">
          <Label htmlFor="name">ชื่อสินค้า</Label>
          <Input id="name" aria-invalid={!!errors.name} {...register("name")} />
          <FieldError message={errors.name?.message} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="sku">SKU (ไม่บังคับ)</Label>
          <Input id="sku" aria-invalid={!!errors.sku} {...register("sku")} />
          <FieldError message={errors.sku?.message} />
        </div>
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
          <Label htmlFor="category_id">หมวดหมู่</Label>
          <Controller
            control={control}
            name="category_id"
            render={({ field }) => (
              <NullableIdSelect
                id="category_id"
                value={field.value}
                onChange={field.onChange}
                options={categories.data ?? []}
                disabled={categories.isLoading}
              />
            )}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="supplier_id">ผู้จำหน่าย</Label>
          <Controller
            control={control}
            name="supplier_id"
            render={({ field }) => (
              <NullableIdSelect
                id="supplier_id"
                value={field.value}
                onChange={field.onChange}
                options={suppliers.data ?? []}
                disabled={suppliers.isLoading}
              />
            )}
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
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
          <Label htmlFor="quantity">{isEdit ? "จำนวน" : "สต็อกเริ่มต้น"}</Label>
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
        <div className="space-y-2">
          <Label htmlFor="reorder_level">จุดสั่งซื้อ</Label>
          <Input
            id="reorder_level"
            type="number"
            step="1"
            inputMode="numeric"
            aria-invalid={!!errors.reorder_level}
            {...register("reorder_level", { valueAsNumber: true })}
          />
          <FieldError message={errors.reorder_level?.message} />
        </div>
      </div>

      {isEdit && (
        <p className="text-xs text-muted-foreground">
          การแก้ไขจำนวนจะถูกบันทึกเป็นรายการ “ปรับยอด” ในประวัติ
          สำหรับการรับเข้าหรือจ่ายออกตามปกติ แนะนำให้ใช้ปุ่มรับเข้า/จ่ายออกในตาราง
        </p>
      )}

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
          {isEdit ? "บันทึกการแก้ไข" : "เพิ่มสินค้า"}
        </Button>
      </DialogFooter>
    </form>
  );
}
