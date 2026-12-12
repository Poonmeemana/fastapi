"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { WakingNotice } from "@/components/layout/waking-notice";
import { Button } from "@/components/ui/button";

const REFRESH_EVERY_MS = 10_000;
const MAX_REFRESHES = 12; // ประมาณ 2 นาที

/** โหลดแคตตาล็อกใหม่เองจนกว่า API จะตื่น */
export function CatalogWaking() {
  const router = useRouter();
  const [refreshes, setRefreshes] = useState(0);
  const gaveUp = refreshes >= MAX_REFRESHES;

  useEffect(() => {
    if (gaveUp) return;
    const timer = setTimeout(() => {
      router.refresh();
      setRefreshes((n) => n + 1);
    }, REFRESH_EVERY_MS);
    return () => clearTimeout(timer);
  }, [router, refreshes, gaveUp]);

  return (
    <div className="flex justify-center py-16">
      {gaveUp ? (
        <div className="flex flex-col items-center gap-2 text-muted-foreground">
          <p>ไม่สามารถโหลดแคตตาล็อกได้</p>
          <Button size="sm" variant="outline" onClick={() => setRefreshes(0)}>
            ลองใหม่
          </Button>
        </div>
      ) : (
        <WakingNotice />
      )}
    </div>
  );
}
