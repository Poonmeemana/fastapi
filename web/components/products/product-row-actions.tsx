"use client";

import {
  Ellipsis,
  History,
  PackageMinus,
  PackagePlus,
  Pencil,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Product } from "@/lib/api";
import { useProductUiStore } from "@/stores/product-ui-store";

export function ProductRowActions({ product }: { product: Product }) {
  const openStock = useProductUiStore((s) => s.openStock);
  const openHistory = useProductUiStore((s) => s.openHistory);
  const openEdit = useProductUiStore((s) => s.openEdit);
  const askDelete = useProductUiStore((s) => s.askDelete);

  return (
    <div className="flex justify-end gap-1">
      <Button
        variant="ghost"
        size="icon"
        aria-label={`รับเข้า ${product.name}`}
        title="รับเข้า"
        onClick={() => openStock(product, "receive")}
      >
        <PackagePlus />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`จ่ายออก ${product.name}`}
        title="จ่ายออก"
        onClick={() => openStock(product, "issue")}
        disabled={product.quantity <= 0}
      >
        <PackageMinus />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              aria-label={`การจัดการเพิ่มเติม ${product.name}`}
            />
          }
        >
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onClick={() => openHistory(product)}>
            <History />
            ประวัติสต็อก
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => openEdit(product)}>
            <Pencil />
            แก้ไขสินค้า
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onClick={() => askDelete(product)}
          >
            <Trash2 />
            ลบสินค้า
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
