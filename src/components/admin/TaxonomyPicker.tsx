"use client";

import { useId } from "react";
import { Check, Folder, ListOrdered, Tag } from "lucide-react";

export type TaxonomyPickerOption = {
  id: string;
  label: string;
  slug: string;
};

type SingleTaxonomyPickerProps = {
  kind: "category" | "series";
  label: string;
  newLabel: string;
  emptyLabel: string;
  options: TaxonomyPickerOption[];
  value: string;
  newValue: string;
  error?: string;
  placeholder?: string;
  onValueChange: (value: string) => void;
  onNewValueChange: (value: string) => void;
};

type MultipleTaxonomyPickerProps = {
  kind: "tags";
  label: string;
  newLabel: string;
  options: TaxonomyPickerOption[];
  values: string[];
  newValue: string;
  error?: string;
  placeholder?: string;
  onValuesChange: (values: string[]) => void;
  onNewValueChange: (value: string) => void;
};

type TaxonomyPickerProps =
  | SingleTaxonomyPickerProps
  | MultipleTaxonomyPickerProps;

const iconByKind = {
  category: Folder,
  tags: Tag,
  series: ListOrdered,
};

function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }

  return (
    <p role="alert" className="mt-2 text-[14px] leading-[1.4] text-[#ff8a8a]">
      {message}
    </p>
  );
}

export function TaxonomyPicker(props: TaxonomyPickerProps) {
  const selectId = useId();
  const inputId = useId();
  const Icon = iconByKind[props.kind];

  if (props.kind === "tags") {
    return (
      <fieldset className="space-y-3">
        <legend className="flex items-center gap-2 text-[14px] leading-[1.4] text-lab-text-muted">
          <Icon aria-hidden="true" className="h-4 w-4 text-lab-accent" />
          {props.label}
        </legend>
        {props.options.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {props.options.map((option) => {
              const checked = props.values.includes(option.id);

              return (
                <label
                  key={option.id}
                  className={`inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lab border px-2 text-[14px] leading-[1.4] ${
                    checked
                      ? "border-[var(--lab-border-active)] bg-lab-surface-strong text-lab-accent"
                      : "border-[var(--lab-border-hairline)] text-lab-text-muted"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    className="sr-only"
                    onChange={(event) => {
                      if (event.target.checked) {
                        props.onValuesChange([...props.values, option.id]);
                        return;
                      }

                      props.onValuesChange(
                        props.values.filter((value) => value !== option.id),
                      );
                    }}
                  />
                  {checked ? (
                    <Check aria-hidden="true" className="h-3.5 w-3.5" />
                  ) : null}
                  {option.label}
                </label>
              );
            })}
          </div>
        ) : (
          <p className="text-[14px] leading-[1.4] text-lab-muted">
            No saved tags yet.
          </p>
        )}
        <div>
          <label
            htmlFor={inputId}
            className="text-[14px] leading-[1.4] text-lab-text-muted"
          >
            {props.newLabel}
          </label>
          <input
            id={inputId}
            value={props.newValue}
            placeholder={props.placeholder}
            className="mt-2 block min-h-11 w-full rounded-lab border border-[var(--lab-border-hairline)] bg-lab-base px-3 text-[16px] leading-[1.5] text-lab-text outline-none transition-colors duration-150 placeholder:text-lab-muted focus:border-[var(--lab-border-active)]"
            onChange={(event) => props.onNewValueChange(event.target.value)}
          />
          <FieldError message={props.error} />
        </div>
      </fieldset>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <label
          htmlFor={selectId}
          className="flex items-center gap-2 text-[14px] leading-[1.4] text-lab-text-muted"
        >
          <Icon aria-hidden="true" className="h-4 w-4 text-lab-accent" />
          {props.label}
        </label>
        <select
          id={selectId}
          value={props.value}
          className="mt-2 block min-h-11 w-full rounded-lab border border-[var(--lab-border-hairline)] bg-lab-base px-3 text-[16px] leading-[1.5] text-lab-text outline-none transition-colors duration-150 focus:border-[var(--lab-border-active)]"
          onChange={(event) => props.onValueChange(event.target.value)}
        >
          <option value="">{props.emptyLabel}</option>
          {props.options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label
          htmlFor={inputId}
          className="text-[14px] leading-[1.4] text-lab-text-muted"
        >
          {props.newLabel}
        </label>
        <input
          id={inputId}
          value={props.newValue}
          placeholder={props.placeholder}
          className="mt-2 block min-h-11 w-full rounded-lab border border-[var(--lab-border-hairline)] bg-lab-base px-3 text-[16px] leading-[1.5] text-lab-text outline-none transition-colors duration-150 placeholder:text-lab-muted focus:border-[var(--lab-border-active)]"
          onChange={(event) => props.onNewValueChange(event.target.value)}
        />
        <FieldError message={props.error} />
      </div>
    </div>
  );
}
