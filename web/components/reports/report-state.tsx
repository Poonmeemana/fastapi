"use client";

import type { ReactNode } from "react";
import { Inbox } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

/** จัดการสถานะโหลด / ผิดพลาด / ไม่มีข้อมูล ให้ทุกส่วนของรายงานเหมือนกัน */
export function ReportState({
  isLoading,
  isError,
  isEmpty,
  emptyText,
  onRetry,
  children,
}: {
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
  emptyText: string;
  onRetry: () => void;
  children: ReactNode;
}) {
  if (isLoading) {
    return (
      <div className="space-y-2" aria-busy="true" aria-label="กำลังโหลดรายงาน">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-2 py-12 text-center text-muted-foreground">
        <p>ไม่สามารถโหลดรายงานได้ กรุณาตรวจสอบว่า Backend ทำงานอยู่</p>
        <Button size="sm" variant="outline" onClick={onRetry}>
          ลองใหม่
        </Button>
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className="flex flex-col items-center gap-2 py-12 text-muted-foreground">
        <Inbox className="size-8" />
        <p>{emptyText}</p>
      </div>
    );
  }

  return <>{children}</>;
}
