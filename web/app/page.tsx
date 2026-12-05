import type { Metadata } from "next"

import { ProductsPage } from "@/components/products/products-page"

// หน้าจัดการภายใน ไม่ให้ search engine เก็บ
export const metadata: Metadata = {
  title: "จัดการสินค้า",
  robots: { index: false, follow: false },
}

export default function Home() {
  return <ProductsPage />
}
