"use client";

import { salvarRedesSociais } from "@/actions/admin/redes-sociais";
import { AdminCard } from "@/components/admin/admin-page-shell";
import { IconeRede } from "@/components/layout/icone-rede";
import { Button } from "@/components/ui/button";
import {
  linkRede,
  MAX_REDES,
  normalizarUsuario,
  REDE_IDS,
  REDES,
  type RedeId,
  type RedeSocial,
} from "@/lib/redes-sociais-plataforma";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

const CAMPO =
  "h-10 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--background)] px-3 text-sm text-foreground";

/** Redes sociais do rodapé do site da Plataforma: rede, @ ou link, ordem. */
export function RedesSociaisForm({ redes: iniciais }: { redes: RedeSocial[] }) {
  const [redes, setRedes] = useState<RedeSocial[]>(iniciais);
  const [salvando, startTransition] = useTransition();

  function alterar(i: number, parte: Partial<RedeSocial>) {
    setRedes((atual) => atual.map((r, j) => (j === i ? { ...r, ...parte } : r)));
  }

  function mover(i: number, delta: number) {
    setRedes((atual) => {
      const nova = [...atual];
      const [item] = nova.splice(i, 1);
      nova.splice(i + delta, 0, item);
      return nova;
    });
  }

  function adicionar() {
    const usadas = new Set(redes.map((r) => r.rede));
    const proxima = REDE_IDS.find((id) => !usadas.has(id)) ?? "instagram";
    setRedes((atual) => [...atual, { rede: proxima, usuario: "" }]);
  }

  function salvar() {
    startTransition(async () => {
      const res = await salvarRedesSociais(redes);
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    });
  }

  return (
    <AdminCard static className="space-y-4 p-5 sm:p-6">
      <div>
        <h2 className="font-semibold text-foreground">Redes sociais do rodapé</h2>
        <p className="mt-1 text-sm text-muted">
          Aparecem como ícones no rodapé de todas as páginas do site. Cole o @, o usuário ou o
          link do perfil. No WhatsApp, o número com DDD.
        </p>
      </div>

      {redes.length === 0 ? (
        <p className="text-sm text-muted">Nenhuma rede. O rodapé fica sem ícones.</p>
      ) : (
        <ul className="space-y-2">
          {redes.map((r, i) => {
            const usuario = normalizarUsuario(r.rede, r.usuario);
            return (
              <li
                key={i}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-border-subtle)] p-2.5"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-zinc-900 text-white">
                  <IconeRede rede={r.rede} className="h-[18px] w-[18px]" />
                </span>
                <select
                  aria-label="Rede"
                  className={`${CAMPO} w-36`}
                  value={r.rede}
                  onChange={(e) => alterar(i, { rede: e.target.value as RedeId })}
                >
                  {REDE_IDS.map((id) => (
                    <option key={id} value={id}>
                      {REDES[id].nome}
                    </option>
                  ))}
                </select>
                <input
                  aria-label="Usuário ou link"
                  className={`${CAMPO} min-w-[180px] flex-1`}
                  placeholder={r.rede === "whatsapp" ? "5541999999999" : "@useplataforma"}
                  value={r.usuario}
                  onChange={(e) => alterar(i, { usuario: e.target.value })}
                />
                <div className="flex items-center gap-1">
                  <Button type="button" variant="ghost" size="sm" aria-label="Subir" disabled={i === 0} onClick={() => mover(i, -1)}>
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="sm" aria-label="Descer" disabled={i === redes.length - 1} onClick={() => mover(i, 1)}>
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="sm" aria-label="Remover" onClick={() => setRedes((a) => a.filter((_, j) => j !== i))}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                {usuario ? (
                  <a
                    href={linkRede({ rede: r.rede, usuario })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="basis-full pl-12 text-xs text-muted underline-offset-2 hover:underline"
                  >
                    {linkRede({ rede: r.rede, usuario })}
                  </a>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={adicionar} disabled={redes.length >= MAX_REDES}>
          <Plus className="h-4 w-4" />
          Adicionar rede
        </Button>
        <Button type="button" onClick={salvar} disabled={salvando}>
          {salvando ? "Salvando..." : "Salvar redes"}
        </Button>
      </div>
    </AdminCard>
  );
}
