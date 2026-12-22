"use client";

import {
  previaEmailTemplate,
  restaurarEmailTemplate,
  salvarEmailTemplate,
} from "@/actions/admin/email-templates";
import { AdminCard } from "@/components/admin/admin-page-shell";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import {
  EMAIL_CATALOGO,
  EMAIL_CHAVES,
  type EmailChave,
} from "@/lib/email-templates";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

export type EmailTemplateSalvo = {
  chave: string;
  ativo: boolean;
  assunto: string | null;
  titulo: string | null;
  mensagem: string | null;
  botaoTexto: string | null;
};

type Rascunho = {
  ativo: boolean;
  assunto: string;
  titulo: string;
  mensagem: string;
  botaoTexto: string;
};

const inputCls =
  "w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-[var(--color-accent)]";

function rascunhoDe(salvo: EmailTemplateSalvo | undefined): Rascunho {
  return {
    ativo: salvo?.ativo ?? true,
    assunto: salvo?.assunto ?? "",
    titulo: salvo?.titulo ?? "",
    mensagem: salvo?.mensagem ?? "",
    botaoTexto: salvo?.botaoTexto ?? "",
  };
}

function statusDe(salvo: EmailTemplateSalvo | undefined) {
  if (!salvo) return { rotulo: "Padrão", classe: "bg-concreto/10 text-muted" };
  if (!salvo.ativo) return { rotulo: "Desligado", classe: "bg-red-500/15 text-red-500" };
  return {
    rotulo: "Personalizado",
    classe: "bg-[var(--accent)]/15 text-[var(--accent)]",
  };
}

function EditorEmail({
  chave,
  salvo,
}: {
  chave: EmailChave;
  salvo: EmailTemplateSalvo | undefined;
}) {
  const router = useRouter();
  const item = EMAIL_CATALOGO[chave];
  const [r, setR] = useState<Rascunho>(() => rascunhoDe(salvo));
  const [previa, setPrevia] = useState<{ assunto: string; html: string } | null>(null);
  const [pendente, start] = useTransition();

  // Prévia acompanha o rascunho (debounce curto).
  useEffect(() => {
    let cancelado = false;
    const id = setTimeout(async () => {
      const p = await previaEmailTemplate(chave, {
        assunto: r.assunto,
        titulo: r.titulo,
        mensagem: r.mensagem,
        botaoTexto: r.botaoTexto,
      }).catch(() => null);
      if (!cancelado) setPrevia(p);
    }, 350);
    return () => {
      cancelado = true;
      clearTimeout(id);
    };
  }, [chave, r.assunto, r.titulo, r.mensagem, r.botaoTexto]);

  function campo<K extends keyof Rascunho>(k: K, v: Rascunho[K]) {
    setR((atual) => ({ ...atual, [k]: v }));
  }

  function salvar() {
    start(async () => {
      const res = await salvarEmailTemplate(chave, r);
      if (!res.success) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  function restaurar() {
    start(async () => {
      const res = await restaurarEmailTemplate(chave);
      if (!res.success) {
        toast.error(res.message);
        return;
      }
      toast.success(res.message);
      setR(rascunhoDe(undefined));
      router.refresh();
    });
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-4 rounded-xl border border-border p-4">
          <div>
            <p className="text-sm font-semibold text-foreground">Enviar este e-mail</p>
            <p className="mt-0.5 text-[13px] text-muted">{item.quando}</p>
          </div>
          <Switch
            checked={r.ativo}
            onCheckedChange={(v) => campo("ativo", v)}
            aria-label="Enviar este e-mail"
          />
        </div>

        <label className="block space-y-1.5">
          <span className="text-[13px] font-medium text-foreground">Assunto</span>
          <input
            className={inputCls}
            value={r.assunto}
            placeholder={item.padrao.assunto}
            onChange={(e) => campo("assunto", e.target.value)}
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] font-medium text-foreground">Título</span>
          <input
            className={inputCls}
            value={r.titulo}
            placeholder={item.padrao.titulo}
            onChange={(e) => campo("titulo", e.target.value)}
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] font-medium text-foreground">Mensagem</span>
          <textarea
            className={cn(inputCls, "min-h-40 resize-y leading-relaxed")}
            value={r.mensagem}
            placeholder={item.padrao.mensagem}
            onChange={(e) => campo("mensagem", e.target.value)}
          />
          <span className="block text-[12px] text-muted">
            Linha em branco separa parágrafos. Deixe vazio para usar o texto padrão.
          </span>
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] font-medium text-foreground">Texto do botão</span>
          <input
            className={inputCls}
            value={r.botaoTexto}
            placeholder={item.padrao.botaoTexto}
            onChange={(e) => campo("botaoTexto", e.target.value)}
          />
        </label>

        <div className="flex flex-wrap gap-1.5">
          <span className="text-[12px] text-muted">Variáveis:</span>
          {item.variaveis.map((v) => (
            <code
              key={v}
              className="rounded-md bg-concreto/10 px-1.5 py-0.5 text-[12px] text-foreground"
            >{`{{${v}}}`}</code>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={salvar}
            disabled={pendente}
            className="rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {pendente ? "Salvando…" : "Salvar"}
          </button>
          {salvo ? (
            <button
              type="button"
              onClick={restaurar}
              disabled={pendente}
              className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground disabled:opacity-60"
            >
              Voltar ao padrão
            </button>
          ) : null}
        </div>
      </div>

      <div className="min-w-0">
        <p className="mb-2 text-[13px] font-medium text-foreground">Prévia</p>
        <div className="overflow-hidden rounded-xl border border-border bg-white">
          <div className="border-b border-black/10 px-4 py-2.5 text-[13px] text-neutral-700">
            <span className="text-neutral-400">Assunto: </span>
            {previa?.assunto ?? "…"}
          </div>
          <iframe
            title="Prévia do e-mail"
            srcDoc={previa?.html ?? ""}
            sandbox=""
            className="h-[520px] w-full"
          />
        </div>
        <p className="mt-2 text-[12px] text-muted">
          Prévia com dados de exemplo. Sem texto personalizado, o e-mail real sai
          com o layout completo do sistema.
        </p>
      </div>
    </div>
  );
}

export function AdminEmailsTab({ templates }: { templates: EmailTemplateSalvo[] }) {
  const [selecionado, setSelecionado] = useState<EmailChave>(EMAIL_CHAVES[0]);
  const porChave = new Map(templates.map((t) => [t.chave, t]));

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
      <AdminCard static className="p-2">
        <ul className="flex flex-col gap-1">
          {EMAIL_CHAVES.map((chave) => {
            const item = EMAIL_CATALOGO[chave];
            const status = statusDe(porChave.get(chave));
            const ativo = chave === selecionado;
            return (
              <li key={chave}>
                <button
                  type="button"
                  onClick={() => setSelecionado(chave)}
                  aria-current={ativo ? "true" : undefined}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition-colors",
                    ativo
                      ? "bg-[var(--accent)]/10 font-semibold text-foreground"
                      : "text-muted hover:bg-concreto/[0.06] hover:text-foreground",
                  )}
                >
                  <span className="truncate">{item.nome}</span>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                      status.classe,
                    )}
                  >
                    {status.rotulo}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </AdminCard>

      <AdminCard static className="p-5">
        <h3 className="font-display text-lg font-semibold text-foreground">
          {EMAIL_CATALOGO[selecionado].nome}
        </h3>
        <div className="mt-4">
          <EditorEmail
            key={selecionado}
            chave={selecionado}
            salvo={porChave.get(selecionado)}
          />
        </div>
      </AdminCard>
    </div>
  );
}
