"use client";

import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { WakingBanner } from "@/components/layout/waking-banner";
import { Toaster } from "@/components/ui/sonner";
import { isWakingError } from "@/lib/wake";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            // lib/wake.ts ลองซ้ำให้แล้วตอน API หลับ ไม่ต้องลองซ้ำอีกรอบ
            retry: (count, err) => !isWakingError(err) && count < 1,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <WakingBanner />
      <Toaster richColors position="top-right" />
    </QueryClientProvider>
  );
}
