import {
  PANEL_INPUT_CLASS,
  PANEL_INPUT_READONLY_CLASS,
} from "@/components/ui/panel-input";
import { PasswordInput } from "@/components/ui/password-input";

const inputVariants = {
  default: PANEL_INPUT_CLASS,
  dark:
    "w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none transition-colors placeholder:text-white/30 focus:border-[#1F5C3F]/50 focus:ring-2 focus:ring-[#1F5C3F]/10",
} as const;

const labelVariants = {
  default: "block text-sm font-medium tracking-wide text-concreto",
  dark: "block text-sm font-medium tracking-wide text-white/70",
} as const;

type FormFieldProps = {
  id: string;
  label: string;
  type?: string;
  name: string;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  defaultValue?: string;
  value?: string;
  readOnly?: boolean;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  variant?: keyof typeof inputVariants;
};

export function FormField({
  id,
  label,
  type = "text",
  name,
  placeholder,
  autoComplete,
  required = true,
  error,
  hint,
  defaultValue,
  value,
  readOnly,
  onChange,
  variant = "default",
}: FormFieldProps) {
  return (
    <div className="space-y-2">
      <label
        htmlFor={id}
        className={labelVariants[variant]}
      >
        {label}
      </label>
      {type === "password" ? (
        <PasswordInput
          id={id}
          name={name}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          readOnly={readOnly}
          defaultValue={defaultValue}
          value={value}
          onChange={onChange}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={`${inputVariants[variant]}${readOnly ? ` ${PANEL_INPUT_READONLY_CLASS}` : ""}`}
        />
      ) : (
        <input
          id={id}
          name={name}
          type={type}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          readOnly={readOnly}
          defaultValue={defaultValue}
          value={value}
          onChange={onChange}
          step={type === "number" ? "0.01" : undefined}
          min={type === "number" ? "0" : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={`${inputVariants[variant]}${readOnly ? ` ${PANEL_INPUT_READONLY_CLASS}` : ""}`}
        />
      )}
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
