"use client";

import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";

import { FieldError } from "@/components/form/field-error";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useIssueStock, useReceiveStock } from "@/hooks/use-stock";
import type { Product } from "@/lib/api";
import { formatInteger } from "@/lib/format";
import { makeStockFormSchema, type StockFormValues } from "@/lib/schemas";
import type { StockMode } from "@/stores/product-ui-store";

export function StockForm({
  product,
  mode,
  onDone,
}: {
  product: Product;
  mode: StockMode;
  onDone: () => void;
}) {
  const receive = useReceiveStock();
  const issue = useIssueStock();
  const mutation = mode === "receive" ? receive : issue;

  // จ่ายออกห้ามเกินสต็อกคงเหลือ (server ตรวจซ้ำอีกชั้น เผื่อมีคนอื่นแก้สต็อกพร้อมกัน)
  const schema = useMemo(
    () => makeStockFormSchema(mode === "issue" ? product.quantity : undefined),
    [mode, product.quantity],
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<StockFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { reason: "" },
  });

  const onSubmit = (values: StockFormValues) =>
    mutation.mutate(
      {
        id: product.id,
        payload: { quantity: values.quantity, reason: values.reason || null },
      },
      { onSuccess: onDone },
    );

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <p className="text-sm text-muted-foreground">
        สต็อกคงเหลือ{" "}
        <span className="font-medium text-foreground tabular-nums">
          {formatInteger(product.quantity)}
        </span>{" "}
        ชิ้น
      </p>

      <div className="space-y-2">
        <Label htmlFor="stock-quantity">
          {mode === "receive" ? "จำนวนที่รับเข้า" : "จำนวนที่จ่ายออก"}
        </Label>
        <Input
          id="stock-quantity"
          type="number"
          step="1"
          min={1}
          inputMode="numeric"
          autoFocus
          aria-invalid={!!errors.quantity}
          {...register("quantity", { valueAsNumber: true })}
        />
        <FieldError message={errors.quantity?.message} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="stock-reason">เหตุผล (ไม่บังคับ)</Label>
        <Input
          id="stock-reason"
          placeholder={
            mode === "receive" ? "เช่น รับสินค้าล็อตใหม่" : "เช่น ขายหน้าร้าน"
          }
          aria-invalid={!!errors.reason}
          {...register("reason")}
        />
        <FieldError message={errors.reason?.message} />
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onDone}
          disabled={mutation.isPending}
        >
          ยกเลิก
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending && <LoaderCircle className="animate-spin" />}
          {mode === "receive" ? "รับเข้า" : "จ่ายออก"}
        </Button>
      </DialogFooter>
    </form>
  );
}
