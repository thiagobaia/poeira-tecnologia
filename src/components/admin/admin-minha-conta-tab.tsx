"use client";

import { AdminCard } from "@/components/admin/admin-page-shell";
import { PasswordInput } from "@/components/ui/password-input";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

type AdminMinhaContaUser = {
  id: string;
  nome: string;
  email: string;
  createdAt: string | Date;
};

const inputCls =
  "w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-[var(--color-accent)]";

export function AdminMinhaContaTab({ user }: { user: AdminMinhaContaUser }) {
  const router = useRouter();
  const [nome, setNome] = useState(user.nome);
  const [email, setEmail] = useState(user.email);
  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function salvarDados() {
    setSalvando(true);
    const res = await fetch("/api/admin/perfil/atualizar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome, email }),
    });
    const data = await res.json();
    if (res.ok) {
      toast.success(data.message ?? "Alterações salvas.");
      router.refresh();
    } else {
      toast.error(data.error ?? "Erro ao salvar.");
    }
    setSalvando(false);
  }

  async function trocarSenha() {
    if (novaSenha !== confirmar) {
      toast.error("As senhas não coincidem.");
      return;
    }
    if (novaSenha.length < 8) {
      toast.error("Mínimo 8 caracteres.");
      return;
    }
    setSalvando(true);
    const res = await fetch("/api/admin/perfil/trocar-senha", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ senhaAtual, novaSenha }),
    });
    const data = await res.json();
    if (res.ok) {
      toast.success(data.message ?? "Senha atualizada.");
      setSenhaAtual("");
      setNovaSenha("");
      setConfirmar("");
    } else {
      toast.error(data.error ?? "Erro ao trocar senha.");
    }
    setSalvando(false);
  }

  return (
    <div className="max-w-lg space-y-4">
      <AdminCard static className="space-y-4 p-6">
        <h2 className="font-semibold text-foreground">Dados pessoais</h2>
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">Nome</label>
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">E-mail</label>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            className={inputCls}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">
            Membro desde
          </label>
          <p className="text-sm text-muted">
            {new Date(user.createdAt).toLocaleDateString("pt-BR")}
          </p>
        </div>
        <button
          type="button"
          onClick={salvarDados}
          disabled={salvando}
          className="rounded-lg bg-[var(--color-accent)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-accent-hover,var(--accent-hover))] disabled:opacity-60"
        >
          {salvando ? "Salvando..." : "Salvar alterações"}
        </button>
      </AdminCard>

      <AdminCard static className="space-y-4 p-6">
        <h2 className="font-semibold text-foreground">Trocar senha</h2>
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">
            Senha atual
          </label>
          <PasswordInput
            value={senhaAtual}
            onChange={(e) => setSenhaAtual(e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">
            Nova senha
          </label>
          <PasswordInput
            value={novaSenha}
            onChange={(e) => setNovaSenha(e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">
            Confirmar nova senha
          </label>
          <PasswordInput
            value={confirmar}
            onChange={(e) => setConfirmar(e.target.value)}
            className={inputCls}
          />
        </div>
        <button
          type="button"
          onClick={trocarSenha}
          disabled={salvando}
          className="rounded-lg bg-[var(--color-accent)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-accent-hover,var(--accent-hover))] disabled:opacity-60"
        >
          {salvando ? "Salvando..." : "Trocar senha"}
        </button>
      </AdminCard>
    </div>
  );
}
