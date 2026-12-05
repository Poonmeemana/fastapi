import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { Product } from "@/lib/api";
import { API_URL, APP_NAME, LOW_STOCK_THRESHOLD } from "@/lib/config";
import { formatCurrency } from "@/lib/format";

// เรนเดอร์ฝั่ง server ทุกครั้ง เพื่อให้ crawler เห็นข้อมูลสินค้าใน HTML
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "แคตตาล็อกสินค้า",
  description: "รายการสินค้าทั้งหมด พร้อมราคาและสถานะสต็อกล่าสุด",
  alternates: { canonical: "/catalog" },
  robots: { index: true, follow: true },
  openGraph: {
    title: `แคตตาล็อกสินค้า | ${APP_NAME}`,
    description: "รายการสินค้าทั้งหมด พร้อมราคาและสถานะสต็อกล่าสุด",
    url: "/catalog",
    type: "website",
    locale: "th_TH",
  },
};

async function getProducts(): Promise<Product[]> {
  try {
    const res = await fetch(`${API_URL}/products`, { cache: "no-store" });
    if (!res.ok) return [];
    return (await res.json()) as Product[];
  } catch {
    return [];
  }
}

function stockBadge(quantity: number) {
  if (quantity <= 0) return <Badge variant="destructive">สินค้าหมด</Badge>;
  if (quantity < LOW_STOCK_THRESHOLD)
    return <Badge variant="outline">เหลือน้อย</Badge>;
  return <Badge variant="secondary">พร้อมจำหน่าย</Badge>;
}

export default async function CatalogPage() {
  const products = await getProducts();

  // Structured data (schema.org) สำหรับ search engine
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: products.map((p, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Product",
        name: p.name,
        description: p.description || undefined,
        offers: {
          "@type": "Offer",
          price: p.price,
          priceCurrency: "THB",
          availability:
            p.quantity > 0
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
        },
      },
    })),
  };

  return (
    <div className="min-h-screen bg-muted/40">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <header className="border-b bg-background">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <h1 className="text-lg font-semibold tracking-tight">
            แคตตาล็อกสินค้า
          </h1>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            <ArrowLeft />
            กลับหน้าจัดการ
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {products.length === 0 ? (
          <p className="py-16 text-center text-muted-foreground">
            ยังไม่มีสินค้าให้แสดง
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => (
              <li key={p.id}>
                <Card className="h-full">
                  <CardContent className="flex h-full flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-semibold">{p.name}</h2>
                      {stockBadge(p.quantity)}
                    </div>
                    <p className="flex-1 text-sm text-muted-foreground">
                      {p.description || "ไม่มีรายละเอียด"}
                    </p>
                    <p className="text-xl font-semibold tabular-nums">
                      {formatCurrency(p.price)}
                    </p>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
