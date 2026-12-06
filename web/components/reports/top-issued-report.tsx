"use client";

import { Fragment, useState } from "react";
import { LoaderCircle } from "lucide-react";

import { NumberOptionSelect } from "@/components/reports/number-option-select";
import { ReportState } from "@/components/reports/report-state";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useTopIssuedReport } from "@/hooks/use-reports";
import type { TopIssuedRow } from "@/lib/api";
import { formatInteger } from "@/lib/format";

const DAY_OPTIONS = [
  { value: 7, label: "7 วัน" },
  { value: 30, label: "30 วัน" },
  { value: 90, label: "90 วัน" },
] as const;

const TOP_OPTIONS = [
  { value: 3, label: "3 อันดับ" },
  { value: 5, label: "5 อันดับ" },
] as const;

/** จัดกลุ่มตามหมวดหมู่ (API เรียงตามหมวดหมู่และอันดับมาแล้ว) */
function groupByCategory(rows: TopIssuedRow[]) {
  const groups = new Map<string, TopIssuedRow[]>();
  for (const row of rows) {
    const list = groups.get(row.category_name) ?? [];
    list.push(row);
    groups.set(row.category_name, list);
  }
  return [...groups.entries()];
}

export function TopIssuedReport() {
  const [days, setDays] = useState(30);
  const [top, setTop] = useState(3);
  const { data, isLoading, isError, isFetching, refetch } =
    useTopIssuedReport(days, top);
  const groups = groupByCategory(data ?? []);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          สินค้าที่จ่ายออกมากที่สุดในแต่ละหมวด
          {isFetching && !isLoading && (
            <LoaderCircle
              className="size-4 animate-spin text-muted-foreground"
              aria-label="กำลังโหลด"
            />
          )}
        </CardTitle>
        <CardDescription>
          นับจากรายการจ่ายออกในช่วง {days} วันที่ผ่านมา
        </CardDescription>
        <CardAction className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Label htmlFor="top-issued-days">ช่วงเวลา</Label>
            <NumberOptionSelect
              id="top-issued-days"
              value={days}
              onChange={setDays}
              options={DAY_OPTIONS}
            />
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor="top-issued-top">แสดง</Label>
            <NumberOptionSelect
              id="top-issued-top"
              value={top}
              onChange={setTop}
              options={TOP_OPTIONS}
            />
          </div>
        </CardAction>
      </CardHeader>
      <CardContent>
        <ReportState
          isLoading={isLoading}
          isError={isError}
          isEmpty={groups.length === 0}
          emptyText={`ไม่มีรายการจ่ายออกในช่วง ${days} วันที่ผ่านมา`}
          onRetry={() => void refetch()}
        >
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">อันดับ</TableHead>
                  <TableHead>ชื่อสินค้า</TableHead>
                  <TableHead className="text-right">จำนวนที่จ่ายออก</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.map(([category, rows]) => (
                  <Fragment key={category}>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableCell colSpan={3} className="font-medium">
                        {category}
                      </TableCell>
                    </TableRow>
                    {rows.map((row) => (
                      <TableRow key={row.product_id}>
                        <TableCell className="tabular-nums text-muted-foreground">
                          #{row.rank_in_category}
                        </TableCell>
                        <TableCell>{row.product_name}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatInteger(row.units_issued)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </Fragment>
                ))}
              </TableBody>
            </Table>
          </div>
        </ReportState>
      </CardContent>
    </Card>
  );
}
