import type { Metadata } from "next"

import { ReportsPage } from "@/components/reports/reports-page"

// หน้าจัดการภายใน ไม่ให้ search engine เก็บ
export const metadata: Metadata = {
  title: "รายงาน",
  robots: { index: false, follow: false },
}

export default function Reports() {
  return <ReportsPage />
}
