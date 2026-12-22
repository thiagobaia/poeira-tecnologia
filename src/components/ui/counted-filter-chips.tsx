"use client";

import { cn } from "@/lib/cn";

export type CountedFilterChipItem<T extends string> = {
  value: T;
  label: string;
  count: number;
};

type CountedFilterChipsProps<T extends string> = {
  chips: Array<CountedFilterChipItem<T>>;
  activeValue: T;
  onChange: (value: T) => void;
  className?: string;
};

export function CountedFilterChips<T extends string>({
  chips,
  activeValue,
  onChange,
  className,
}: CountedFilterChipsProps<T>) {
  return (
    <div
      className={cn(
        "counted-filter-chips flex flex-wrap gap-2 border-b border-concreto/10 pb-4",
        className,
      )}
    >
      {chips.map((chip) => {
        const ativa = activeValue === chip.value;

        return (
          <button
            key={chip.value}
            type="button"
            onClick={() => onChange(chip.value)}
            className={cn(
              "counted-filter-chip inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-base font-medium transition-all",
              ativa && "counted-filter-chip--active",
            )}
          >
            {chip.label}
            <span
              className={cn(
                "counted-filter-chip__count inline-flex min-w-[1.5rem] items-center justify-center rounded-full px-1.5 py-0.5 text-sm font-semibold tabular-nums",
                ativa && "counted-filter-chip__count--active",
              )}
            >
              {chip.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
