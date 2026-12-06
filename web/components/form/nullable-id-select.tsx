"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const NONE = "none";

type Option = { id: number; name: string };

/** Select สำหรับเลือก id ที่เป็น null ได้ (ตัวเลือก "ไม่ระบุ" = null) */
export function NullableIdSelect({
  id,
  value,
  onChange,
  options,
  noneLabel = "ไม่ระบุ",
  disabled,
}: {
  id: string;
  value: number | null;
  onChange: (value: number | null) => void;
  options: Option[];
  noneLabel?: string;
  disabled?: boolean;
}) {
  const items = [
    { value: NONE, label: noneLabel },
    ...options.map((o) => ({ value: String(o.id), label: o.name })),
  ];

  return (
    <Select
      items={items}
      value={value === null ? NONE : String(value)}
      onValueChange={(next) =>
        onChange(next === null || next === NONE ? null : Number(next))
      }
      disabled={disabled}
    >
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
