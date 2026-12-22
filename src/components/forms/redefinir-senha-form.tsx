"use client";

import { redefinirSenha, type RedefinirSenhaState } from "@/actions/auth/redefinir-senha";
import { PasswordInput } from "@/components/ui/password-input";
import type { SiteBrandLogos } from "@/lib/site-config";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

const initialState: RedefinirSenhaState = { success: false, message: "" };

export function RedefinirSenhaForm({ token, logos }: { token: string; logos: SiteBrandLogos }) {
  const [state, formAction, isPending] = useActionState(redefinirSenha, initialState);
  const [focused, setFocused] = useState<string | null>(null);

  useEffect(() => {
    if (!state.message || state.success) return;
    toast.error(state.message);
  }, [state]);

  const fieldError = (field: string) => state.fieldErrors?.[field]?.[0];

  const inputStyle = (field: string): React.CSSProperties => ({
    width: "100%", padding: "16px 18px", borderRadius: "11px",
    border: focused === field ? "1.5px solid rgba(80,135,255,0.95)" : "1.5px solid rgba(255,255,255,0.16)",
    background: focused === field ? "rgba(47,106,247,0.10)" : "rgba(255,255,255,0.08)",
    color: "white", fontSize: "16px", outline: "none", transition: "all 0.2s",
    boxShadow: focused === field ? "0 0 0 4px rgba(47,106,247,0.20)" : "inset 0 1px 0 rgba(255,255,255,0.06)",
  });

  return (
    <div className="flex min-h-screen flex-col">
      

      {/* Header */}
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "20px 32px" }}>
        <Link
          href="https://poeira.tech"
          target="_blank"
          rel="noopener noreferrer"
          style={{ opacity: 1, transition: "opacity 0.2s" }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.75")}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
        >
          {logos.logoTextoBranco
            ? <img src={logos.logoTextoBranco} alt="Poeira Tecnologia" style={{ height: "28px", width: "auto" }} />
            : <span style={{ fontSize: "22px", fontWeight: 800, color: "white" }}>Poeira Tecnologia</span>
          }
        </Link>
        <Link href="/login" style={{ fontSize: "14px", color: "rgba(255,255,255,0.4)", fontWeight: 500, transition: "color .2s" }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "white")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "rgba(255,255,255,0.4)")}>
          ← Voltar ao login
        </Link>
      </header>

      {/* Content */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px 16px" }}>
        <div style={{ width: "100%", maxWidth: "420px" }}>

          {/* Card */}
          <div style={{
            borderRadius: "24px", padding: "44px",
            background: `linear-gradient(180deg, rgba(255,255,255,0.085) 0%, rgba(255,255,255,0.035) 100%), radial-gradient(circle at 50% 0%, rgba(255,255,255,0.09), transparent 38%), rgba(12,14,20,0.78)`,
            backdropFilter: "blur(34px) saturate(130%)",
            borderTop: "1px solid rgba(255,255,255,0.28)",
            borderLeft: "1px solid rgba(255,255,255,0.09)",
            borderRight: "1px solid rgba(255,255,255,0.06)",
            borderBottom: "1px solid rgba(255,255,255,0.04)",
            boxShadow: ["0 1px 0 rgba(255,255,255,0.12) inset","0 80px 170px rgba(0,0,0,0.78)","0 0 120px rgba(47,106,247,0.13)"].join(", "),
          }}>
            {/* Ícone */}
            <div style={{ width: "52px", height: "52px", borderRadius: "14px", background: "rgba(47,106,247,0.15)", border: "1px solid rgba(47,106,247,0.3)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "20px" }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1F5C3F" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            </div>

            <p style={{ fontSize: "23px", fontWeight: 700, color: "white", letterSpacing: "-0.4px", marginBottom: "4px" }}>
              Criar nova senha 🔐
            </p>
            <p style={{ fontSize: "15px", color: "rgba(255,255,255,0.38)", marginBottom: "30px" }}>
              Escolha uma senha segura para sua conta.
            </p>

            <form action={formAction} style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              <input type="hidden" name="token" value={token} />

              <div>
                <label style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "11px", fontWeight: 700, color: "rgba(255,255,255,0.45)", letterSpacing: "0.08em", marginBottom: "8px", textTransform: "uppercase" }}>
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  Nova senha
                </label>
                <PasswordInput id="senha" name="senha" placeholder="Mínimo 8 caracteres" autoComplete="new-password" required
                  style={inputStyle("senha")}
                  onFocus={() => setFocused("senha")} onBlur={() => setFocused(null)} />
                {fieldError("senha") && <p style={{ marginTop: "6px", fontSize: "13px", color: "#ef4444" }}>⚠ {fieldError("senha")}</p>}
              </div>

              <div>
                <label style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "11px", fontWeight: 700, color: "rgba(255,255,255,0.45)", letterSpacing: "0.08em", marginBottom: "8px", textTransform: "uppercase" }}>
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 12l2 2 4-4"/><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                  Confirmar senha
                </label>
                <PasswordInput id="confirmarSenha" name="confirmarSenha" placeholder="Repita a nova senha" autoComplete="new-password" required
                  style={inputStyle("confirmar")}
                  onFocus={() => setFocused("confirmar")} onBlur={() => setFocused(null)} />
                {fieldError("confirmarSenha") && <p style={{ marginTop: "6px", fontSize: "13px", color: "#ef4444" }}>⚠ {fieldError("confirmarSenha")}</p>}
              </div>

              {state.message && !state.success && !state.fieldErrors && (
                <p style={{ textAlign: "center", fontSize: "13px", color: "#ef4444" }}>⚠ {state.message}</p>
              )}

              <button type="submit" disabled={isPending} style={{
                width: "100%", padding: "16px", borderRadius: "11px", border: "none",
                cursor: isPending ? "not-allowed" : "pointer", fontSize: "16px", fontWeight: 700, color: "white",
                display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
                background: isPending ? "rgba(47,106,247,0.5)" : "linear-gradient(135deg,#1F5C3F 0%,#1a4fd6 100%)",
                boxShadow: "0 4px 28px rgba(47,106,247,.4)", transition: "transform .18s, box-shadow .18s",
                opacity: isPending ? 0.6 : 1,
              }}>
                {isPending
                  ? <><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" style={{ animation: "spin 1s linear infinite" }}><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>Salvando...</>
                  : <>Redefinir senha <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg></>
                }
              </button>
            </form>

            <div style={{ marginTop: "22px", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              <span style={{ fontSize: "12px", color: "rgba(255,255,255,0.25)" }}>Conexão segura com criptografia SSL</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}