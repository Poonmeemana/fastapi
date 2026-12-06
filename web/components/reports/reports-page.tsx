"use client";

import { SiteHeader } from "@/components/layout/site-header";
import { LowStockReport } from "@/components/reports/low-stock-report";
import { TopIssuedReport } from "@/components/reports/top-issued-report";
import { ValueByCategoryReport } from "@/components/reports/value-by-category-report";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function ReportsPage() {
  return (
    <div className="min-h-screen bg-muted/40">
      <SiteHeader />
      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">รายงาน</h1>
          <p className="text-sm text-muted-foreground">
            สรุปสถานะสต็อก มูลค่า และการจ่ายออกของสินค้า
          </p>
        </div>

        <Tabs defaultValue="low-stock">
          <TabsList>
            <TabsTrigger value="low-stock">สินค้าใกล้หมด</TabsTrigger>
            <TabsTrigger value="value">มูลค่าตามหมวดหมู่</TabsTrigger>
            <TabsTrigger value="top-issued">จ่ายออกสูงสุด</TabsTrigger>
          </TabsList>
          <TabsContent value="low-stock">
            <LowStockReport />
          </TabsContent>
          <TabsContent value="value">
            <ValueByCategoryReport />
          </TabsContent>
          <TabsContent value="top-issued">
            <TopIssuedReport />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
