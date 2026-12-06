"use client";

import { History } from "lucide-react";

import { MovementTypeBadge } from "@/components/products/movement-type-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useProductMovements } from "@/hooks/use-stock";
import { formatDateTime, formatInteger, formatSignedInteger } from "@/lib/format";

export function MovementList({ productId }: { productId: number }) {
  const { data, isLoading, isError, refetch } = useProductMovements(productId);

  if (isLoading) {
    return (
      <div className="space-y-2" aria-busy="true" aria-label="กำลังโหลดประวัติ">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-2 py-12 text-center text-muted-foreground">
        <p>ไม่สามารถโหลดประวัติการเคลื่อนไหวได้</p>
        <Button size="sm" variant="outline" onClick={() => void refetch()}>
          ลองใหม่
        </Button>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-12 text-muted-foreground">
        <History className="size-8" />
        <p>ยังไม่มีประวัติการเคลื่อนไหว</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>เวลา</TableHead>
            <TableHead>ประเภท</TableHead>
            <TableHead className="text-right">เปลี่ยนแปลง</TableHead>
            <TableHead className="text-right">คงเหลือ</TableHead>
            <TableHead>เหตุผล</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((m) => (
            <TableRow key={m.id}>
              <TableCell className="text-muted-foreground">
                {formatDateTime(m.created_at)}
              </TableCell>
              <TableCell>
                <MovementTypeBadge type={m.movement_type} />
              </TableCell>
              <TableCell
                className={
                  m.quantity_change < 0
                    ? "text-right tabular-nums text-destructive"
                    : "text-right tabular-nums"
                }
              >
                {formatSignedInteger(m.quantity_change)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatInteger(m.quantity_after)}
              </TableCell>
              <TableCell
                className="max-w-40 truncate text-muted-foreground"
                title={m.reason ?? undefined}
              >
                {m.reason || "-"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
