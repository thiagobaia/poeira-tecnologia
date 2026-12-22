"use client";


import { alternarModulo, escolherModoOperacao } from "@/actions/tenant/modulos";
import { Switch } from "@/components/ui/switch";
import type { ModoOperacao } from "@/generated/prisma/client";
import {
  catalogoModulos,
  GIF_MODULO,
  isModuloFixo,
  type Modulo,
} from "@/lib/modulos-unidade";
import {
  Bath,
  BedDouble,
  CalendarDays,
  ClipboardList,
  Dog,
  Globe,
  type LucideIcon,
  Package,
  PawPrint,
  Repeat,
  Scissors,
  ShoppingBag,
  Sparkles,
  Star,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

/** Ícone de linha de cada módulo (o mesmo traço da sidebar). */
const ICONE_MODULO: Record<string, LucideIcon> = {
  agenda: CalendarDays,
  atendimentos: Scissors,
  clientes: Users,
  tutores: Users,
  equipe: UserRound,
  produtos: Package,
  planos: Repeat,
  pacotes: Repeat,
  avaliacoes: Star,
  site: Globe,
  passeios: Dog,
  hospedagem: BedDouble,
  catalogo: ShoppingBag,
  pets: PawPrint,
  financeiro: Wallet,
};

function IconeModulo({ id, nicho }: { id: string; nicho: string | null }) {
  const Icone =
    id === "atendimentos" && nicho === "PETSHOP"
      ? Bath
      : id === "atendimentos" && nicho === "ESTETICA"
        ? Sparkles
        : (ICONE_MODULO[id] ?? ClipboardList);
  return (
    <span className="flex size-10 shrink-0 items-center justify-center text-aco">
      <Icone className="size-5" strokeWidth={1.9} aria-hidden />
    </span>
  );
}

/** GIF do módulo em loop, só quando o arquivo existe (sem caixa vazia). */
function ModuloGif({ modulo }: { modulo: Modulo }) {
  const [falhou, setFalhou] = useState(false);
  if (falhou) return null;
  return (
    <div className="aspect-video overflow-hidden rounded-xl">
      {/* eslint-disable-next-line @next/next/no-img-element -- GIF animado, sem otimização */}
      <img
        src={GIF_MODULO(modulo.id)}
        alt=""
        loading="lazy"
        className="h-full w-full object-cover"
        onError={() => setFalhou(true)}
      />
    </div>
  );
}

export function ConfiguracoesModulosPanel({
  tenantSlug,
  nicho = null,
  modoOperacao,
  modulosAtivos,
  gifs,
}: {
  tenantSlug: string;
  nicho?: string | null;
  /** Só a barbearia escolhe o modo; pet shop e estética não têm essa pergunta. */
  modoOperacao: ModoOperacao | null;
  modulosAtivos: string[];
  gifs: string[];
}) {
  const router = useRouter();
  const [ativos, setAtivos] = useState(() => new Set(modulosAtivos));
  const [modo, setModo] = useState(modoOperacao);
  const [, start] = useTransition();

  function alternar(id: string, ligar: boolean) {
    setAtivos((atual) => {
      const novo = new Set(atual);
      if (ligar) novo.add(id);
      else novo.delete(id);
      return novo;
    });
    start(async () => {
      const r = await alternarModulo(tenantSlug, id, ligar);
      if (!r.success) {
        toast.error(r.message);
        setAtivos(new Set(modulosAtivos));
        return;
      }
      toast.success(r.message);
      router.refresh();
    });
  }

  function trocarModo(novo: ModoOperacao) {
    if (novo === modo || !modo) return;
    setModo(novo);
    setAtivos((atual) => {
      const s = new Set(atual);
      if (novo === "AGENDAMENTO") s.add("agenda");
      else s.delete("agenda");
      return s;
    });
    start(async () => {
      const r = await escolherModoOperacao(tenantSlug, novo);
      if (!r.success) toast.error(r.message);
      router.refresh();
    });
  }

  return (
    <div className="grid gap-4">
      {modo ? (
        <section className="cartao p-5 sm:p-7">
          <h2 className="text-xl font-medium tracking-[-0.03em]">Como você atende</h2>
          <div role="group" aria-label="Como você atende" className="mt-5 grid gap-2 sm:grid-cols-2">
            {(
              [
                ["AGENDAMENTO", "Hora marcada", "O cliente escolhe o horário"],
                ["WALKIN", "Ordem de chegada", "Quem chega primeiro senta"],
              ] as const
            ).map(([id, nome, frase]) => (
              <button
                key={id}
                type="button"
                aria-pressed={modo === id}
                onClick={() => trocarModo(id)}
                className="rounded-[22px] bg-[var(--trilho)] px-5 py-7 text-center transition-colors hover:bg-[var(--suave)] aria-pressed:bg-foreground aria-pressed:text-[var(--background)]"
              >
                <span className="block text-[19px] font-medium tracking-[-0.025em]">{nome}</span>
                <span className="mt-1 block text-[15px] opacity-65">{frase}</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section className="cartao p-5 sm:p-7">
        <h2 className="text-xl font-medium tracking-[-0.03em]">O que aparece no menu</h2>
        <p className="mt-1 text-[15px] text-aco">Desligar só esconde. Nenhum dado é apagado.</p>
        <ul className="mt-6 grid gap-x-10 gap-y-6 xl:grid-cols-2">
          {catalogoModulos(nicho).filter((m) => !isModuloFixo(m.id)).map((m) => {
            const switchId = `modulo-${m.id}`;
            return (
              <li key={m.id}>
                <div className="flex items-center gap-4">
                  <IconeModulo id={m.id} nicho={nicho} />
                  <div className="min-w-0 flex-1">
                    <label htmlFor={switchId} className="block text-[15px] font-medium !text-foreground">
                      {m.nome}
                    </label>
                    <p className="text-sm text-aco">{m.frase}</p>
                  </div>
                  <Switch id={switchId} checked={ativos.has(m.id)} onCheckedChange={(v) => alternar(m.id, v)} />
                </div>
                {gifs.includes(m.id) ? (
                  <div className="mt-3 max-w-md">
                    <ModuloGif modulo={m} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
