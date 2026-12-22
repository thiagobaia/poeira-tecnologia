"use client";

import { PetAvatar } from "@/components/tenant/pets/pet-avatar";
import { TemperamentoBadge, VacinaAtrasadaSelo } from "@/components/tenant/pets/temperamento-badge";
import { PremiumPagination, usePremiumPagination } from "@/components/ui/premium-pagination";
import { labelPorte, temperamentoPedeCuidado } from "@/lib/petshop";
import { resolveTenantHref } from "@/lib/tenant-href";
import { normalizeUploadPublicUrl } from "@/lib/upload-public-url";
import { Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

export type PetListItem = {
  id: string;
  nome: string;
  raca: string | null;
  porte: string | null;
  fotoUrl: string | null;
  temperamento: string | null;
  temAlerta: boolean;
  tutorNome: string;
  vacinaAtrasada: boolean;
  /** Passou do dia sugerido pro próximo banho e não tem horário marcado. */
  sumido: boolean;
};

const FILTROS = [
  { id: "todos", nome: "Todos", vale: () => true },
  { id: "voltar", nome: "Hora de voltar", vale: (p: PetListItem) => p.sumido },
  { id: "vacina", nome: "Vacina atrasada", vale: (p: PetListItem) => p.vacinaAtrasada },
  { id: "cuidado", nome: "Pede cuidado", vale: (p: PetListItem) => p.temAlerta || temperamentoPedeCuidado(p.temperamento) },
] as const;

const semAcento = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function PetsListView({ basePath, busca, pets }: { basePath: string; busca: string; pets: PetListItem[] }) {
  const [texto, setTexto] = useState(busca);
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]["id"]>("todos");

  const lista = useMemo(() => {
    const q = semAcento(texto.trim());
    const vale = FILTROS.find((f) => f.id === filtro)!.vale;
    return pets.filter((p) => vale(p) && (!q || semAcento(`${p.nome} ${p.tutorNome} ${p.raca ?? ""}`).includes(q)));
  }, [filtro, pets, texto]);
  const pagina = usePremiumPagination(lista);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Mostrar" className="-mx-1 flex max-w-full gap-2 overflow-x-auto px-1 [scrollbar-width:none]">
          {FILTROS.map((f) => {
            const quantos = pets.filter(f.vale).length;
            if (f.id !== "todos" && quantos === 0) return null;
            return (
              <button key={f.id} type="button" aria-pressed={filtro === f.id} onClick={() => setFiltro(f.id)} className="escolha assunto shrink-0">
                {f.nome}
                <span className="tabular-nums opacity-60">{quantos}</span>
              </button>
            );
          })}
        </div>
        <label className="topo-pilula flex min-h-11 w-full items-center gap-2.5 px-4 sm:ml-auto sm:w-72">
          <Search className="size-4 shrink-0 text-aco" aria-hidden />
          <span className="sr-only">Buscar pet ou tutor</span>
          <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar pet ou tutor" className="busca-lisa min-w-0 flex-1 text-[15px] outline-none" />
        </label>
      </div>

      {lista.length === 0 ? (
        <p className="cartao cartao-apoio px-5 py-14 text-center text-[15px]">Nenhum pet com esse filtro.</p>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {pagina.paginatedItems.map((pet) => {
              const foto = normalizeUploadPublicUrl(pet.fotoUrl);
              return (
                <li key={pet.id} className="cartao pet-cartao relative min-w-0 p-2">
                  <Link href={resolveTenantHref(basePath, `/pets/${pet.id}`)} className="flex h-full flex-col rounded-[22px]">
                    <span className="grid aspect-[4/3] place-items-center overflow-hidden rounded-[22px] bg-[var(--trilho)]">
                      {foto ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={foto} alt="" loading="lazy" className="size-full object-cover object-[50%_22%]" />
                      ) : (
                        <PetAvatar nome={pet.nome} size="lg" />
                      )}
                    </span>
                    <span className="flex flex-1 flex-col items-center px-2 pb-4 pt-4 text-center">
                      <span className="max-w-full truncate text-[17px] font-medium tracking-[-0.015em]">{pet.nome}</span>
                      <span className="cartao-apoio mt-0.5 max-w-full truncate text-[15px]">
                        {[pet.raca, pet.porte ? labelPorte(pet.porte).toLowerCase() : null].filter(Boolean).join(", ") || "Sem raça informada"}
                      </span>
                      <span className="cartao-apoio max-w-full truncate text-[15px]">{pet.tutorNome}</span>
                      <span className="mt-3 flex flex-wrap justify-center gap-1.5 empty:hidden">
                        <TemperamentoBadge temperamento={pet.temperamento} />
                        {pet.vacinaAtrasada ? <VacinaAtrasadaSelo /> : null}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <PremiumPagination page={pagina.page} totalPages={pagina.totalPages} totalItems={pagina.totalItems} onPrevious={pagina.goToPrevious} onNext={pagina.goToNext} />
        </>
      )}
    </div>
  );
}
