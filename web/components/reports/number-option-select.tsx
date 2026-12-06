"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function NumberOptionSelect({
  id,
  value,
  onChange,
  options,
}: {
  id: string;
  value: number;
  onChange: (value: number) => void;
  options: readonly { value: number; label: string }[];
}) {
  const items = options.map((o) => ({ value: String(o.value), label: o.label }));
  return (
    <Select
      items={items}
      value={String(value)}
      onValueChange={(next) => next !== null && onChange(Number(next))}
    >
      <SelectTrigger id={id} size="sm" className="min-w-28">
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
