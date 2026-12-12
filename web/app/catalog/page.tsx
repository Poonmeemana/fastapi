import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { CatalogProductCard } from "@/components/catalog/catalog-product-card";
import { CatalogWaking } from "@/components/catalog/catalog-waking";
import { CategoryFilter } from "@/components/catalog/category-filter";
import { buttonVariants } from "@/components/ui/button";
import type { Product } from "@/lib/api";
import { API_URL, APP_NAME } from "@/lib/config";

// เรนเดอร์ฝั่ง server ทุกครั้ง เพื่อให้ crawler เห็นข้อมูลสินค้าใน HTML
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "แคตตาล็อกสินค้า",
  description: "รายการสินค้าทั้งหมด พร้อมราคาและสถานะสต็อกล่าสุด",
  // หน้าที่กรองหมวดหมู่ใช้ canonical เดียวกับหน้ารวม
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

// null = API ยังไม่พร้อม (ต่างจาก [] ที่แปลว่าไม่มีสินค้า)
async function getProducts(): Promise<Product[] | null> {
  try {
    const res = await fetch(`${API_URL}/products`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5_000), // ไม่ให้หน้าว่างนานระหว่างรอ API ตื่น
    });
    if (!res.ok) return null;
    return (await res.json()) as Product[];
  } catch {
    return null;
  }
}

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const [loaded, params] = await Promise.all([getProducts(), searchParams]);
  const products = loaded ?? [];

  const categories = [
    ...new Set(
      products
        .map((p) => p.category_name)
        .filter((name): name is string => name !== null),
    ),
  ].sort((a, b) => a.localeCompare(b, "th"));

  const requested =
    typeof params.category === "string" ? params.category : null;
  // ชื่อหมวดหมู่ที่ไม่มีจริงให้แสดงทั้งหมด
  const activeCategory =
    requested && categories.includes(requested) ? requested : null;
  const visible = activeCategory
    ? products.filter((p) => p.category_name === activeCategory)
    : products;

  // Structured data (schema.org) สำหรับ search engine
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: visible.map((p, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Product",
        name: p.name,
        description: p.description || undefined,
        sku: p.sku ?? undefined,
        category: p.category_name ?? undefined,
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

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        {categories.length > 0 && (
          <CategoryFilter categories={categories} active={activeCategory} />
        )}

        {loaded === null ? (
          <CatalogWaking />
        ) : visible.length === 0 ? (
          <p className="py-16 text-center text-muted-foreground">
            ยังไม่มีสินค้าให้แสดง
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((p) => (
              <li key={p.id}>
                <CatalogProductCard product={p} />
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
