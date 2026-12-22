import { PANEL_TEXTAREA_CLASS } from "@/components/ui/panel-input";

type TextareaFieldProps = {
  id: string;
  label: string;
  name: string;
  placeholder?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  rows?: number;
  defaultValue?: string;
  value?: string;
  onChange?: React.ChangeEventHandler<HTMLTextAreaElement>;
};

export function TextareaField({
  id,
  label,
  name,
  placeholder,
  required = true,
  error,
  hint,
  rows = 4,
  defaultValue,
  value,
  onChange,
}: TextareaFieldProps) {
  return (
    <div className="space-y-2">
      <label
        htmlFor={id}
        className="block text-sm font-medium tracking-wide text-concreto"
      >
        {label}
      </label>
      <textarea
        id={id}
        name={name}
        rows={rows}
        placeholder={placeholder}
        required={required}
        defaultValue={defaultValue}
        value={value}
        onChange={onChange}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          error ? `${id}-error` : hint ? `${id}-hint` : undefined
        }
        className={PANEL_TEXTAREA_CLASS}
      />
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
