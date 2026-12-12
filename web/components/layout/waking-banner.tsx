"use client";

import { useEffect, useState } from "react";
import { useIsFetching, useIsMutating } from "@tanstack/react-query";

import { WakingNotice } from "@/components/layout/waking-notice";

const SHOW_AFTER_MS = 4_000;

/** แสดงเมื่อการโหลดครั้งแรกหรือการบันทึกใช้เวลานานผิดปกติ */
export function WakingBanner() {
  const loading = useIsFetching({
    predicate: (query) => query.state.status === "pending",
  });
  const saving = useIsMutating();
  return loading + saving > 0 ? <DelayedNotice /> : null;
}

function DelayedNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), SHOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;
  return (
    <div className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-lg border bg-background p-4 shadow-lg">
      <WakingNotice />
    </div>
  );
}
