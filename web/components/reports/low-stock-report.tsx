"use client";

import { ReportState } from "@/components/reports/report-state";
import { Badge } from "@/components/ui/badge";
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
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useLowStockReport } from "@/hooks/use-reports";
import { formatInteger } from "@/lib/format";

export function LowStockReport() {
  const { data, isLoading, isError, refetch } = useLowStockReport();

  return (
    <Card>
      <CardHeader>
        <CardTitle>สินค้าต่ำกว่าจุดสั่งซื้อ</CardTitle>
        <CardDescription>
          สินค้าที่คงเหลือน้อยกว่าจุดสั่งซื้อ เรียงตามจำนวนที่ขาดมากที่สุด
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ReportState
          isLoading={isLoading}
          isError={isError}
          isEmpty={!data || data.length === 0}
          emptyText="ไม่มีสินค้าที่ต่ำกว่าจุดสั่งซื้อ"
          onRetry={() => void refetch()}
        >
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>ชื่อสินค้า</TableHead>
                  <TableHead>หมวดหมู่</TableHead>
                  <TableHead>ผู้จำหน่าย</TableHead>
                  <TableHead className="text-right">คงเหลือ</TableHead>
                  <TableHead className="text-right">จุดสั่งซื้อ</TableHead>
                  <TableHead className="text-right">ขาด</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {row.sku ?? "-"}
                    </TableCell>
                    <TableCell className="font-medium">{row.name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.category_name ?? "-"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.supplier_name ?? "-"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatInteger(row.quantity)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatInteger(row.reorder_level)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant="destructive">
                        {formatInteger(row.shortage)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </ReportState>
      </CardContent>
    </Card>
  );
}
