"use client";

import { ListOrdered } from "lucide-react";

type SeriesOrderInputProps = {
  value: string;
  error?: string;
  onChange: (value: string) => void;
};

export function SeriesOrderInput({
  value,
  error,
  onChange,
}: SeriesOrderInputProps) {
  return (
    <div>
      <label
        htmlFor="post-series-order"
        className="flex items-center gap-2 text-[14px] leading-[1.4] text-lab-text-muted"
      >
        <ListOrdered aria-hidden="true" className="h-4 w-4 text-lab-accent" />
        Series order
      </label>
      <input
        id="post-series-order"
        type="number"
        min="1"
        inputMode="numeric"
        value={value}
        className="mt-2 block min-h-11 w-full rounded-lab border border-[var(--lab-border-hairline)] bg-lab-base px-3 text-[16px] leading-[1.5] text-lab-text outline-none transition-colors duration-150 placeholder:text-lab-muted focus:border-[var(--lab-border-active)]"
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? (
        <p
          role="alert"
          className="mt-2 text-[14px] leading-[1.4] text-[#ff8a8a]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
