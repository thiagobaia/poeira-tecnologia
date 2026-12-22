"use client";

import {
  consultarBloqueioExclusaoConta,
  desativarConta,
} from "@/actions/dashboard/conta";
import { PasswordInput } from "@/components/ui/password-input";
import { signOut } from "next-auth/react";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { inputClass, labelClass } from "./styles";

const TEXTO_CONFIRMACAO = "EXCLUIR MINHA CONTA";

const PERDAS = [
  "Todos os dados do seu negócio (clientes, agendamentos, produtos, serviços)",
  "Histórico de pagamentos e relatórios",
  "Seu subdomínio e domínio personalizado",
  "Acesso ao painel de afiliados e comissões pendentes",
  "Todas as configurações e personalizações",
] as const;

type EtapaExclusao = "aviso" | "frase" | "senha";

type AbaZonaPerigoProps = {
  extra?: ReactNode;
};

export function AbaZonaPerigo({ extra }: AbaZonaPerigoProps) {
  const [desativarAberto, setDesativarAberto] = useState(false);
  const [excluirAberto, setExcluirAberto] = useState(false);
  const [desativarPending, startDesativar] = useTransition();

  function confirmarDesativar() {
    startDesativar(async () => {
      const result = await desativarConta();
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success("Conta desativada. Você pode reativar fazendo login.");
      setDesativarAberto(false);
      await signOut({ callbackUrl: "/login" });
    });
  }

  return (
    <div>
      <h3 className="text-xl font-bold text-[var(--error)]">
        <span className="mr-2" aria-hidden>
          ⚠️
        </span>
        Zona de Perigo
      </h3>
      <p className="mb-8 mt-1 text-base text-muted">
        Ações destrutivas. Tenha certeza antes de continuar.
      </p>

      <div className="space-y-6">
        <div className="rounded-2xl border border-[color:var(--error)]/35 bg-[color:var(--error)]/5 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-base font-semibold text-foreground">
                Desativar minha conta
              </p>
              <p className="mt-1.5 text-base text-muted">
                Desativa temporariamente. Seus dados são preservados e você pode
                reativar a qualquer momento fazendo login.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDesativarAberto(true)}
              className="shrink-0 rounded-xl bg-[var(--error)] px-6 py-3 text-center text-base font-semibold text-white transition-opacity hover:opacity-90"
            >
              Desativar minha conta
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[color:var(--error)]/35 bg-[color:var(--error)]/5 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-base font-semibold text-foreground">
                Excluir minha conta
              </p>
              <p className="mt-1.5 text-base text-muted">
                Remove o acesso de forma permanente. Esta ação não pode ser
                desfeita.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setExcluirAberto(true)}
              className="shrink-0 rounded-xl bg-[var(--error)] px-6 py-3 text-center text-base font-semibold text-white transition-opacity hover:opacity-90"
            >
              Excluir minha conta
            </button>
          </div>
        </div>

        {extra}
      </div>

      {desativarAberto ? (
        <ModalOverlay
          onFechar={() => !desativarPending && setDesativarAberto(false)}
        >
          <h2
            id="desativar-conta-titulo"
            className="text-lg font-semibold text-foreground"
          >
            Tem certeza?
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Você pode reativar a qualquer momento fazendo login novamente. Uma
            assinatura ativa continua sendo cobrada até você cancelar em Meu
            Plano.
          </p>
          <div className="mt-6 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={desativarPending}
              onClick={() => setDesativarAberto(false)}
              className="rounded-xl px-5 py-2.5 text-sm font-medium text-muted transition-colors hover:text-foreground disabled:opacity-60"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={desativarPending}
              onClick={confirmarDesativar}
              className="rounded-xl bg-[var(--error)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {desativarPending ? "Desativando..." : "Sim, desativar"}
            </button>
          </div>
        </ModalOverlay>
      ) : null}

      {excluirAberto ? (
        <ModalExcluirConta onFechar={() => setExcluirAberto(false)} />
      ) : null}
    </div>
  );
}

function ModalOverlay({
  children,
  onFechar,
}: {
  children: ReactNode;
  onFechar: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      onClick={onFechar}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 shadow-card"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

function ModalExcluirConta({ onFechar }: { onFechar: () => void }) {
  const [etapa, setEtapa] = useState<EtapaExclusao>("aviso");
  const [frase, setFrase] = useState("");
  const [senha, setSenha] = useState("");
  const [bloqueio, setBloqueio] = useState<string | null>(null);
  const [carregandoBloqueio, setCarregandoBloqueio] = useState(true);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    setCarregandoBloqueio(true);
    void consultarBloqueioExclusaoConta()
      .then((r) => {
        if (!cancelled) {
          setBloqueio(r.bloqueado ? r.mensagem : null);
        }
      })
      .catch(() => {
        if (!cancelled) setBloqueio(null);
      })
      .finally(() => {
        if (!cancelled) setCarregandoBloqueio(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const fraseOk = frase.trim() === TEXTO_CONFIRMACAO;

  function avancarAviso() {
    if (bloqueio) return;
    setEtapa("frase");
  }

  function confirmarExclusao() {
    if (!fraseOk || !senha) return;
    startTransition(async () => {
      try {
        const res = await fetch("/api/conta/excluir", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ senha }),
        });
        const data = (await res.json()) as { error?: string; message?: string };
        if (!res.ok) {
          toast.error(data.error ?? "Não foi possível excluir a conta.");
          return;
        }
        toast.success(
          data.message ?? "Sua conta foi excluída. Você será redirecionado.",
        );
        await signOut({ callbackUrl: "/" });
      } catch {
        toast.error("Não foi possível excluir a conta. Tente novamente.");
      }
    });
  }

  return (
    <ModalOverlay onFechar={() => !pending && onFechar()}>
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--error)]">
        Excluir conta · etapa {etapa === "aviso" ? "1" : etapa === "frase" ? "2" : "3"} de
        3
      </p>

      {carregandoBloqueio ? (
        <p className="mt-4 text-sm text-muted">Verificando pendências...</p>
      ) : bloqueio ? (
        <>
          <h2 className="mt-2 text-lg font-semibold text-foreground">
            Não é possível excluir agora
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">{bloqueio}</p>
          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={onFechar}
              className="rounded-xl px-5 py-2.5 text-sm font-medium text-muted hover:text-foreground"
            >
              Entendi
            </button>
          </div>
        </>
      ) : etapa === "aviso" ? (
        <>
          <h2 className="mt-2 text-lg font-semibold text-foreground">
            Esta ação é permanente e irreversível.
          </h2>
          <p className="mt-3 text-sm font-medium text-foreground">
            Ao excluir sua conta, você perderá:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted">
            {PERDAS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="mt-3 text-sm font-semibold text-[var(--error)]">
            Esta ação NÃO pode ser desfeita.
          </p>
          <div className="mt-6 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onFechar}
              className="rounded-xl px-5 py-2.5 text-sm font-medium text-muted hover:text-foreground"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={avancarAviso}
              className="rounded-xl bg-[var(--error)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
            >
              Continuar
            </button>
          </div>
        </>
      ) : etapa === "frase" ? (
        <>
          <h2 className="mt-2 text-lg font-semibold text-foreground">
            Confirme digitando a frase
          </h2>
          <p className="mt-2 text-sm text-muted">
            Digite <span className="font-semibold text-foreground">{TEXTO_CONFIRMACAO}</span>{" "}
            para confirmar.
          </p>
          <input
            value={frase}
            onChange={(e) => setFrase(e.target.value)}
            placeholder={TEXTO_CONFIRMACAO}
            autoComplete="off"
            className={`${inputClass} mt-4`}
          />
          <div className="mt-6 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setEtapa("aviso")}
              className="rounded-xl px-5 py-2.5 text-sm font-medium text-muted hover:text-foreground"
            >
              Voltar
            </button>
            <button
              type="button"
              disabled={!fraseOk}
              onClick={() => setEtapa("senha")}
              className="rounded-xl bg-[var(--error)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40"
            >
              Continuar
            </button>
          </div>
        </>
      ) : (
        <>
          <h2 className="mt-2 text-lg font-semibold text-foreground">
            Digite sua senha para confirmar
          </h2>
          <p className="mt-2 text-sm text-muted">
            Última etapa. Depois disso, o acesso é encerrado.
          </p>
          <div className="mt-4">
            <label className={labelClass}>Senha</label>
            <PasswordInput
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Sua senha"
              className={inputClass}
              autoComplete="current-password"
            />
          </div>
          <div className="mt-6 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={pending}
              onClick={() => setEtapa("frase")}
              className="rounded-xl px-5 py-2.5 text-sm font-medium text-muted hover:text-foreground disabled:opacity-60"
            >
              Voltar
            </button>
            <button
              type="button"
              disabled={pending || !senha}
              onClick={confirmarExclusao}
              className="rounded-xl bg-[var(--error)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-40"
            >
              {pending ? "Excluindo..." : "Excluir minha conta"}
            </button>
          </div>
        </>
      )}
    </ModalOverlay>
  );
}

