"use client";

import Link from "next/link";
import { Package, Plus, RefreshCw, Search } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DeleteProductDialog } from "@/components/products/delete-product-dialog";
import { ProductFormDialog } from "@/components/products/product-form-dialog";
import { ProductsTable } from "@/components/products/products-table";
import { SummaryCards } from "@/components/products/summary-cards";
import { useProducts } from "@/hooks/use-products";
import type { Product } from "@/lib/api";
import { APP_NAME } from "@/lib/config";
import { useProductUiStore } from "@/stores/product-ui-store";

const EMPTY: Product[] = [];

export function ProductsPage() {
  const { data, isLoading, isError, isFetching, refetch } = useProducts();
  const products = data ?? EMPTY;

  const search = useProductUiStore((s) => s.search);
  const setSearch = useProductUiStore((s) => s.setSearch);
  const openCreate = useProductUiStore((s) => s.openCreate);

  return (
    <div className="min-h-screen bg-muted/40">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Package className="size-5" />
            </div>
            <h1 className="text-lg font-semibold tracking-tight">{APP_NAME}</h1>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/catalog"
              className={buttonVariants({ variant: "ghost" })}
            >
              แคตตาล็อกสาธารณะ
            </Link>
            <Button
              variant="outline"
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              <RefreshCw className={isFetching ? "animate-spin" : ""} />
              รีเฟรช
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <SummaryCards products={products} />

        <Card>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="ค้นหาด้วยรหัส ชื่อ หรือรายละเอียด"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Button onClick={openCreate}>
                <Plus />
                เพิ่มสินค้า
              </Button>
            </div>

            <ProductsTable
              products={products}
              isLoading={isLoading}
              isError={isError}
              onRetry={() => void refetch()}
            />
          </CardContent>
        </Card>
      </main>

      <ProductFormDialog />
      <DeleteProductDialog />
    </div>
  );
}
