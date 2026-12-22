import { PANEL_SELECT_CLASS } from "@/components/ui/panel-input";
import type { ChangeEvent } from "react";

type SelectOption = {
  value: string;
  label: string;
};

type SelectFieldProps = {
  id: string;
  label: string;
  name: string;
  options: SelectOption[];
  placeholder?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  defaultValue?: string;
  value?: string;
  onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
};

export function SelectField({
  id,
  label,
  name,
  options,
  placeholder = "Selecione...",
  required = true,
  error,
  hint,
  defaultValue,
  value,
  onChange,
}: SelectFieldProps) {
  return (
    <div className="space-y-2">
      <label
        htmlFor={id}
        className="block text-sm font-medium tracking-wide text-concreto"
      >
        {label}
      </label>
      <select
        id={id}
        name={name}
        required={required}
        {...(value !== undefined
          ? { value }
          : { defaultValue: defaultValue ?? "" })}
        onChange={onChange}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          error ? `${id}-error` : hint ? `${id}-hint` : undefined
        }
        className={PANEL_SELECT_CLASS}
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-xs leading-relaxed text-aco">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
