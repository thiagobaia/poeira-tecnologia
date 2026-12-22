import { cn } from "@/lib/cn";
import Link from "next/link";

type AceiteTermosProps = {
  error?: string;
  variant?: "light" | "dark";
};

export function AceiteTermos({ error, variant = "light" }: AceiteTermosProps) {
  const isDark = variant === "dark";

  return (
    <div className="space-y-2">
      <label
        htmlFor="aceitouTermos"
        className={cn(
          "flex cursor-pointer items-start gap-3 leading-relaxed",
          isDark ? "text-[16px] text-white/90" : "text-[15px] text-foreground",
        )}
      >
        <input
          id="aceitouTermos"
          name="aceitouTermos"
          type="checkbox"
          value="on"
          required
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "aceitouTermos-error" : undefined}
          className="mt-1 h-5 w-5 shrink-0 accent-[#1F5C3F]"
        />
        <span>
          Li e aceito os{" "}
          <Link
            href="/termos-de-uso"
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              "font-semibold underline underline-offset-4",
              isDark ? "text-white" : "text-[#1F5C3F]",
            )}
          >
            Termos de Uso
          </Link>{" "}
          e a{" "}
          <Link
            href="/politica-de-privacidade"
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              "font-semibold underline underline-offset-4",
              isDark ? "text-white" : "text-[#1F5C3F]",
            )}
          >
            Política de Privacidade
          </Link>
          .
        </span>
      </label>
      {error ? (
        <p
          id="aceitouTermos-error"
          className={cn(
            "text-[15px]",
            isDark ? "text-red-300" : "text-red-600",
          )}
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
