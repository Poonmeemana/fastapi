"use client";

import type { ColumnDef, FilterFn } from "@tanstack/react-table";

import { ProductRowActions } from "@/components/products/product-row-actions";
import { SortableHeader } from "@/components/products/sortable-header";
import { Badge } from "@/components/ui/badge";
import type { Product } from "@/lib/api";
import { formatCurrency, formatInteger } from "@/lib/format";
import { getReorderLevel, isLowStock } from "@/lib/stock";

export const RIGHT_ALIGNED = new Set(["price", "quantity", "actions"]);

const textCompare = (a: string | null, b: string | null) =>
  (a ?? "").localeCompare(b ?? "", "th");

// ค้นหาจากรหัส SKU ชื่อ รายละเอียด หรือหมวดหมู่
export const productFilter: FilterFn<Product> = (
  row,
  _columnId,
  filterValue: string,
) => {
  const q = String(filterValue ?? "")
    .trim()
    .toLowerCase();
  if (!q) return true;
  const p = row.original;
  return [String(p.id), p.sku, p.name, p.description, p.category_name].some(
    (field) => field?.toLowerCase().includes(q),
  );
};

export const productColumns: ColumnDef<Product>[] = [
  {
    accessorKey: "id",
    header: ({ column }) => <SortableHeader column={column} label="รหัส" />,
    cell: ({ row }) => (
      <span className="text-muted-foreground">{row.original.id}</span>
    ),
  },
  {
    accessorKey: "sku",
    header: ({ column }) => <SortableHeader column={column} label="SKU" />,
    sortingFn: (a, b) => textCompare(a.original.sku, b.original.sku),
    cell: ({ row }) => (
      <span className="font-mono text-xs text-muted-foreground">
        {row.original.sku ?? "-"}
      </span>
    ),
  },
  {
    accessorKey: "name",
    header: ({ column }) => (
      <SortableHeader column={column} label="ชื่อสินค้า" />
    ),
    sortingFn: (a, b) => textCompare(a.original.name, b.original.name),
    cell: ({ row }) => (
      <div className="max-w-xs">
        <p className="truncate font-medium">{row.original.name}</p>
        {row.original.description && (
          <p
            className="truncate text-xs text-muted-foreground"
            title={row.original.description}
          >
            {row.original.description}
          </p>
        )}
      </div>
    ),
  },
  {
    accessorKey: "category_name",
    header: ({ column }) => <SortableHeader column={column} label="หมวดหมู่" />,
    sortingFn: (a, b) =>
      textCompare(a.original.category_name, b.original.category_name),
    cell: ({ row }) => (
      <span className="text-muted-foreground">
        {row.original.category_name ?? "-"}
      </span>
    ),
  },
  {
    accessorKey: "price",
    header: ({ column }) => <SortableHeader column={column} label="ราคา" />,
    cell: ({ row }) => (
      <span className="tabular-nums">{formatCurrency(row.original.price)}</span>
    ),
  },
  {
    accessorKey: "quantity",
    header: ({ column }) => <SortableHeader column={column} label="จำนวน" />,
    cell: ({ row }) => {
      const p = row.original;
      return (
        <Badge
          variant={isLowStock(p) ? "destructive" : "secondary"}
          title={`จุดสั่งซื้อ ${formatInteger(getReorderLevel(p))}`}
        >
          {formatInteger(p.quantity)}
        </Badge>
      );
    },
  },
  {
    id: "actions",
    header: "จัดการ",
    enableSorting: false,
    cell: ({ row }) => <ProductRowActions product={row.original} />,
  },
];
