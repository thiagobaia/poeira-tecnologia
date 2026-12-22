"use client";

import { Eye, EyeOff } from "lucide-react";
import {
  forwardRef,
  useState,
  type InputHTMLAttributes,
} from "react";

export const PasswordInput = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, "type">
>(function PasswordInput({ className, style, disabled, ...props }, ref) {
  const [mostrar, setMostrar] = useState(false);

  return (
    <div className="relative w-full" data-password-input="">
      <input
        {...props}
        ref={ref}
        disabled={disabled}
        type={mostrar ? "text" : "password"}
        className={className}
        style={{ ...style, paddingRight: 44 }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => setMostrar((v) => !v)}
        onMouseDown={(e) => e.preventDefault()}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 transition-colors hover:text-gray-600 disabled:pointer-events-none disabled:opacity-40 dark:hover:text-gray-300"
        tabIndex={-1}
        aria-label={mostrar ? "Ocultar senha" : "Mostrar senha"}
      >
        {mostrar ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </div>
  );
});
