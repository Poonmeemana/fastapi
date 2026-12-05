"use client";

import { useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type Column,
  type ColumnDef,
  type FilterFn,
  type PaginationState,
  type SortingState,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Package,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Product } from "@/lib/api";
import { LOW_STOCK_THRESHOLD } from "@/lib/config";
import { formatCurrency, formatInteger } from "@/lib/format";
import { useProductUiStore } from "@/stores/product-ui-store";

const PAGE_SIZE = 10;
const RIGHT_ALIGNED = new Set(["price", "quantity", "actions"]);

// ค้นหาจากรหัส ชื่อ หรือรายละเอียด
const productFilter: FilterFn<Product> = (
  row,
  _columnId,
  filterValue: string,
) => {
  const q = String(filterValue ?? "")
    .trim()
    .toLowerCase();
  if (!q) return true;
  const p = row.original;
  return (
    String(p.id).includes(q) ||
    p.name.toLowerCase().includes(q) ||
    p.description.toLowerCase().includes(q)
  );
};

function SortableHeader({
  column,
  label,
}: {
  column: Column<Product, unknown>;
  label: string;
}) {
  const sorted = column.getIsSorted();
  const Icon =
    sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown;
  return (
    <button
      type="button"
      onClick={() => column.toggleSorting(sorted === "asc")}
      className="inline-flex items-center gap-1 font-medium hover:text-foreground"
    >
      {label}
      <Icon className="size-3.5 text-muted-foreground" />
    </button>
  );
}

function RowActions({ product }: { product: Product }) {
  const openEdit = useProductUiStore((s) => s.openEdit);
  const askDelete = useProductUiStore((s) => s.askDelete);
  return (
    <div className="flex justify-end gap-1">
      <Button
        variant="ghost"
        size="icon"
        aria-label={`แก้ไข ${product.name}`}
        onClick={() => openEdit(product)}
      >
        <Pencil />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`ลบ ${product.name}`}
        onClick={() => askDelete(product)}
      >
        <Trash2 className="text-destructive" />
      </Button>
    </div>
  );
}

const columns: ColumnDef<Product>[] = [
  {
    accessorKey: "id",
    header: ({ column }) => <SortableHeader column={column} label="รหัส" />,
    cell: ({ row }) => (
      <span className="text-muted-foreground">{row.original.id}</span>
    ),
  },
  {
    accessorKey: "name",
    header: ({ column }) => (
      <SortableHeader column={column} label="ชื่อสินค้า" />
    ),
    sortingFn: (a, b) => a.original.name.localeCompare(b.original.name, "th"),
    cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
  },
  {
    accessorKey: "description",
    header: "รายละเอียด",
    enableSorting: false,
    cell: ({ row }) => (
      <span
        className="block max-w-xs truncate text-muted-foreground"
        title={row.original.description}
      >
        {row.original.description || "-"}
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
    cell: ({ row }) => (
      <Badge
        variant={
          row.original.quantity < LOW_STOCK_THRESHOLD
            ? "destructive"
            : "secondary"
        }
      >
        {formatInteger(row.original.quantity)}
      </Badge>
    ),
  },
  {
    id: "actions",
    header: "จัดการ",
    enableSorting: false,
    cell: ({ row }) => <RowActions product={row.original} />,
  },
];

export function ProductsTable({
  products,
  isLoading,
  isError,
  onRetry,
}: {
  products: Product[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const search = useProductUiStore((s) => s.search);
  const openCreate = useProductUiStore((s) => s.openCreate);

  const [sorting, setSorting] = useState<SortingState>([
    { id: "id", desc: false },
  ]);
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: PAGE_SIZE,
  });

  const table = useReactTable({
    data: products,
    columns,
    state: { sorting, pagination, globalFilter: search },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    globalFilterFn: productFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  const rows = table.getRowModel().rows;
  const filteredCount = table.getFilteredRowModel().rows.length;
  const pageCount = Math.max(table.getPageCount(), 1);
  const pageIndex = table.getState().pagination.pageIndex;

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    className={
                      RIGHT_ALIGNED.has(header.column.id)
                        ? "text-right"
                        : undefined
                    }
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-32 text-center text-muted-foreground"
                >
                  กำลังโหลดข้อมูล...
                </TableCell>
              </TableRow>
            ) : isError ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-32 text-center"
                >
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <p>
                      ไม่สามารถโหลดข้อมูลสินค้าได้ กรุณาตรวจสอบว่า Backend
                      ทำงานอยู่
                    </p>
                    <Button size="sm" variant="outline" onClick={onRetry}>
                      ลองใหม่
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-40 text-center"
                >
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <Package className="size-8" />
                    <p>
                      {products.length > 0
                        ? "ไม่พบสินค้าที่ค้นหา"
                        : "ยังไม่มีสินค้า"}
                    </p>
                    {products.length === 0 && (
                      <Button size="sm" onClick={openCreate}>
                        <Plus />
                        เพิ่มสินค้าแรก
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={
                        RIGHT_ALIGNED.has(cell.column.id)
                          ? "text-right"
                          : undefined
                      }
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>ทั้งหมด {formatInteger(filteredCount)} รายการ</span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="หน้าก่อนหน้า"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronLeft />
          </Button>
          <span>
            หน้า {pageIndex + 1} / {pageCount}
          </span>
          <Button
            variant="outline"
            size="icon"
            aria-label="หน้าถัดไป"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}
