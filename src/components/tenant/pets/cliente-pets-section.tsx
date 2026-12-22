import { PetAvatar } from "@/components/tenant/pets/pet-avatar";
import { TemperamentoBadge, VacinaAtrasadaSelo } from "@/components/tenant/pets/temperamento-badge";
import { labelPorte } from "@/lib/petshop";
import { resolveTenantHref } from "@/lib/tenant-href";
import { Plus } from "lucide-react";
import Link from "next/link";

export type ClientePetResumo = {
  id: string;
  nome: string;
  raca: string | null;
  porte: string | null;
  fotoUrl: string | null;
  temperamento: string | null;
  vacinaAtrasada: boolean;
};

export function ClientePetsSection({
  basePath,
  clienteId,
  pets,
  compact = false,
}: {
  basePath: string;
  clienteId: string;
  pets: ClientePetResumo[];
  compact?: boolean;
}) {
  return (
    <section aria-label="Pets deste tutor">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-medium tracking-[-0.015em]">{pets.length === 1 ? "Pet" : "Pets"}</h2>
        <Link
          href={resolveTenantHref(basePath, `/pets/novo?clienteId=${encodeURIComponent(clienteId)}`)}
          aria-label="Adicionar pet"
          title="Adicionar pet"
          className="cartao-icone grid size-10 place-items-center rounded-full"
        >
          <Plus className="size-4.5" aria-hidden />
        </Link>
      </div>

      {pets.length === 0 ? (
        <p className="cartao-apoio py-4 text-[15px]">Nenhum pet cadastrado.</p>
      ) : (
        <ul className={compact ? "mt-2" : "mt-2 grid gap-x-4 sm:grid-cols-2"}>
          {pets.map((pet) => (
            <li key={pet.id}>
              <Link
                href={resolveTenantHref(basePath, `/pets/${pet.id}`)}
                className="linha-folha -mx-3 flex items-center gap-3.5 rounded-[20px] px-3 py-2.5"
              >
                <PetAvatar nome={pet.nome} fotoUrl={pet.fotoUrl} size="lg" className="!rounded-[20px]" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-medium">{pet.nome}</span>
                  <span className="cartao-apoio block truncate text-sm">
                    {[pet.raca, pet.porte ? labelPorte(pet.porte).toLowerCase() : null].filter(Boolean).join(", ") || "Sem raça informada"}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-1.5 empty:hidden">
                    <TemperamentoBadge temperamento={pet.temperamento} />
                    {pet.vacinaAtrasada ? <VacinaAtrasadaSelo /> : null}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
