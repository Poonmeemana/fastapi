import { Badge } from "@/components/ui/badge";
import type { MovementType } from "@/lib/api";
import { MOVEMENT_LABELS } from "@/lib/stock";

const VARIANTS = {
  RECEIVE: "secondary",
  ISSUE: "destructive",
  ADJUST: "outline",
} as const satisfies Record<MovementType, string>;

export function MovementTypeBadge({ type }: { type: MovementType }) {
  return <Badge variant={VARIANTS[type]}>{MOVEMENT_LABELS[type]}</Badge>;
}
