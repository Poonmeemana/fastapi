import { LoaderCircle } from "lucide-react";

/** ข้อความระหว่างรอเซิร์ฟเวอร์ฟรีตื่น */
export function WakingNotice() {
  return (
    <div role="status" className="flex items-center gap-3 text-sm">
      <LoaderCircle className="size-5 shrink-0 animate-spin text-muted-foreground" />
      <div>
        <p className="font-medium">กำลังปลุกระบบเดโม อาจใช้เวลา 1–2 นาที</p>
        <p className="text-muted-foreground" lang="en">
          Waking up the demo, this can take a minute or two
        </p>
      </div>
    </div>
  );
}
