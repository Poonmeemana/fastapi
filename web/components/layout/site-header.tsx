import type { ReactNode } from "react";
import Link from "next/link";
import { Package } from "lucide-react";

import { MainNav } from "@/components/layout/main-nav";
import { APP_NAME } from "@/lib/config";

/** Header ของหน้าจัดการภายใน (สินค้า / รายงาน); actions = ปุ่มเฉพาะหน้า */
export function SiteHeader({ actions }: { actions?: ReactNode }) {
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-6 py-3">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Package className="size-5" />
            </span>
            <span className="text-lg font-semibold tracking-tight">
              {APP_NAME}
            </span>
          </Link>
          <MainNav />
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
