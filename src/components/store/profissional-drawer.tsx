"use client";

import { StoreSheet } from "@/components/store/store-sheet";
import { useStoreInteractivity } from "@/components/store/store-interactivity";
import { formatarMoeda } from "@/lib/format";
import Image from "next/image";

export function ProfissionalDrawer() {
  const {
    profissionais,
    servicos,
    profissionalAtivoId,
    closeProfissional,
    openAgendamento,
    setWhatsappMensagem,
    openWhatsApp,
    telefone,
  } = useStoreInteractivity();

  const profissional = profissionais.find((p) => p.id === profissionalAtivoId);

  if (!profissional) {
    return (
      <StoreSheet
        open={Boolean(profissionalAtivoId)}
        onClose={closeProfissional}
        title="Profissional"
      >
        <p className="text-[var(--store-text-muted,var(--muted))]">
          Profissional não encontrado.
        </p>
      </StoreSheet>
    );
  }

  return (
    <StoreSheet
      open={Boolean(profissionalAtivoId)}
      onClose={closeProfissional}
      title={profissional.nome}
      description={profissional.especialidade || undefined}
    >
      <div className="space-y-5 pb-4">
        <div className="relative mx-auto h-40 w-40 overflow-hidden rounded-2xl bg-[var(--store-bg-alt,var(--surface))]">
          {profissional.foto ? (
            <Image
              src={profissional.foto}
              alt={profissional.nome}
              fill
              sizes="160px"
              className="object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-4xl font-semibold">
              {profissional.nome.charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        {servicos.length > 0 ? (
          <div>
            <h3 className="mb-2 text-[0.85rem] font-semibold uppercase tracking-wide text-[var(--store-text-muted,var(--muted))]">
              Serviços
            </h3>
            <ul className="space-y-1.5">
              {servicos.slice(0, 8).map((s) => (
                <li
                  key={s.id}
                  className="flex items-baseline justify-between gap-3 border-b border-[var(--store-border,var(--border))] py-2 text-[0.95rem]"
                >
                  <span>{s.nome}</span>
                  <span className="shrink-0 tabular-nums font-medium">
                    {formatarMoeda(s.preco)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              closeProfissional();
              openAgendamento({
                profissionalId: profissional.id,
                pularProfissional: true,
              });
            }}
            className="rounded-xl bg-[var(--store-accent,var(--accent))] px-4 py-3.5 text-[1rem] font-semibold text-[var(--store-accent-text,#fff)]"
          >
            Agendar com {profissional.nome.split(" ")[0]}
          </button>
          {telefone ? (
            <button
              type="button"
              onClick={() => {
                const msg = `Olá! Gostaria de agendar com ${profissional.nome}.`;
                setWhatsappMensagem(msg);
                openWhatsApp(msg);
              }}
              className="rounded-xl border border-[var(--store-border,var(--border))] px-4 py-3 text-[0.95rem] font-medium"
            >
              Falar no WhatsApp
            </button>
          ) : null}
        </div>
      </div>
    </StoreSheet>
  );
}
