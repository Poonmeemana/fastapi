"use client";

import { ReportState } from "@/components/reports/report-state";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useValueByCategoryReport } from "@/hooks/use-reports";
import { formatCurrency, formatInteger } from "@/lib/format";

export function ValueByCategoryReport() {
  const { data, isLoading, isError, refetch } = useValueByCategoryReport();
  const rows = data ?? [];
  const maxValue = Math.max(0, ...rows.map((r) => r.total_value));
  const total = rows.reduce(
    (acc, r) => ({
      products: acc.products + r.product_count,
      units: acc.units + r.total_units,
      value: acc.value + r.total_value,
    }),
    { products: 0, units: 0, value: 0 },
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>มูลค่าสต็อกตามหมวดหมู่</CardTitle>
        <CardDescription>ราคา × จำนวนคงเหลือ ของสินค้าที่ยังใช้งานอยู่</CardDescription>
      </CardHeader>
      <CardContent>
        <ReportState
          isLoading={isLoading}
          isError={isError}
          isEmpty={rows.length === 0}
          emptyText="ยังไม่มีข้อมูลสินค้า"
          onRetry={() => void refetch()}
        >
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>หมวดหมู่</TableHead>
                  <TableHead className="w-2/5">สัดส่วนมูลค่า</TableHead>
                  <TableHead className="text-right">สินค้า</TableHead>
                  <TableHead className="text-right">จำนวนชิ้น</TableHead>
                  <TableHead className="text-right">มูลค่า</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => {
                  const percent =
                    maxValue > 0 ? (row.total_value / maxValue) * 100 : 0;
                  const share =
                    total.value > 0 ? (row.total_value / total.value) * 100 : 0;
                  return (
                    <TableRow key={row.category_name}>
                      <TableCell className="font-medium">
                        {row.category_name}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div
                            className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
                            role="img"
                            aria-label={`${share.toFixed(1)}% ของมูลค่ารวม`}
                          >
                            <div
                              className="h-full rounded-full bg-primary/70"
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                          <span className="w-12 text-right text-xs tabular-nums text-muted-foreground">
                            {share.toFixed(1)}%
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatInteger(row.product_count)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatInteger(row.total_units)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatCurrency(row.total_value)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={2}>รวมทั้งหมด</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatInteger(total.products)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatInteger(total.units)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatCurrency(total.value)}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </div>
        </ReportState>
      </CardContent>
    </Card>
  );
}
