import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CategoryFilter({
  categories,
  active,
}: {
  categories: string[];
  active: string | null;
}) {
  const items = [
    { label: "ทั้งหมด", href: "/catalog", isActive: active === null },
    ...categories.map((name) => ({
      label: name,
      href: `/catalog?category=${encodeURIComponent(name)}`,
      isActive: active === name,
    })),
  ];

  return (
    <nav aria-label="กรองตามหมวดหมู่" className="flex flex-wrap gap-2">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.isActive ? "page" : undefined}
          className={cn(
            buttonVariants({
              variant: item.isActive ? "default" : "outline",
              size: "sm",
            }),
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
