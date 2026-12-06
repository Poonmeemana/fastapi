"use client";

import { useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type PaginationState,
  type SortingState,
} from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, Package, Plus } from "lucide-react";

import {
  productColumns as columns,
  productFilter,
  RIGHT_ALIGNED,
} from "@/components/products/product-columns";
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
import { formatInteger } from "@/lib/format";
import { useProductUiStore } from "@/stores/product-ui-store";

const PAGE_SIZE = 10;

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
