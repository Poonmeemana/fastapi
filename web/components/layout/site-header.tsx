import type { ReactNode } from "react";
import Link from "next/link";
import { Package } from "lucide-react";

import { MainNav } from "@/components/layout/main-nav";
import { APP_NAME } from "@/lib/config";

/** Header ของหน้าจัดการภายใน (สินค้า / รายงาน); actions = ปุ่มเฉพาะหน้า */
export function SiteHeader({ actions }: { actions?: ReactNode }) {
  return (
    <header className="border-b bg-background">
      {/* จอเล็ก: เมนูลงไปอยู่แถวที่สอง, จอใหญ่: อยู่แถวเดียวกันทั้งหมด */}
      <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3">
        <Link
          href="/"
          className="flex min-w-0 flex-1 items-center gap-3 md:flex-none"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Package className="size-5" />
          </span>
          <span className="font-semibold tracking-tight md:text-lg">
            {APP_NAME}
          </span>
        </Link>
        <MainNav className="order-last w-full md:order-none md:w-auto" />
        {actions && (
          <div className="ml-auto flex items-center gap-2">{actions}</div>
        )}
      </div>
    </header>
  );
}
