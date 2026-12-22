"use client";

import type { ClienteHistoricoItem } from "@/actions/tenant/clientes";
import { ClienteFichaAtalhos } from "@/components/tenant/cliente-ficha-atalhos";
import { Costume, Historico, lerHistorico, Numero, ProximoHorario, VisitasMes } from "@/components/tenant/clientes/ficha-partes";
import { useAbrirConversa } from "@/components/tenant/conversas/abrir-conversa";
import { PetVacinasPanel, type PetVacinaItem } from "@/components/tenant/pets/pet-vacinas-panel";
import { TemperamentoBadge } from "@/components/tenant/pets/temperamento-badge";
import { AvatarIniciais } from "@/components/ui/avatar-iniciais";
import { idadePet, iniciaisPet, labelPorte, labelSexo, labelTemperamento, petTemAlertaImportante } from "@/lib/petshop";
import { formatarTelefoneExibicao } from "@/lib/phone-mask";
import { resolveTenantHref } from "@/lib/tenant-href";
import { normalizeUploadPublicUrl } from "@/lib/upload-public-url";
import { ArrowLeft, MessageCircle, Pencil, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

export type PetPerfilDados = {
  id: string;
  nome: string;
  raca: string | null;
  porte: string | null;
  peso: number | null;
  nascimento: string | null;
  sexo: string | null;
  temperamento: string | null;
  alergias: string | null;
  observacoes: string | null;
  fotoUrl: string | null;
  tutor: { id: string; nome: string; telefone: string };
};

/** Página do pet: a cara dele, os cuidados, as vacinas e quando volta. */
export function PetPerfil({
  tenantSlug,
  basePath,
  hoje,
  pet,
  vacinas,
  historico,
}: {
  tenantSlug: string;
  basePath: string;
  hoje: string;
  pet: PetPerfilDados;
  vacinas: PetVacinaItem[];
  historico: ClienteHistoricoItem[];
}) {
  const { abrir, abrindo } = useAbrirConversa(tenantSlug);
  const r = useMemo(() => lerHistorico(historico, hoje), [historico, hoje]);
  const foto = normalizeUploadPublicUrl(pet.fotoUrl);
  const editar = resolveTenantHref(basePath, `/pets/${pet.id}/editar`);
  const alerta = petTemAlertaImportante(pet.alergias, pet.observacoes);

  return (
    <main className="pb-6">
      <header className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-4">
        <Link href={resolveTenantHref(basePath, "/pets")} aria-label="Voltar para pets" className="topo-pilula grid size-11 shrink-0 place-items-center">
          <ArrowLeft className="size-4.5" aria-hidden />
        </Link>
        <div className="min-w-0 flex-1 basis-60">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-balance text-[clamp(1.75rem,1.2rem+1.8vw,2.5rem)] font-normal leading-[1.05] tracking-[-0.045em]">{pet.nome}</h1>
            <TemperamentoBadge temperamento={pet.temperamento} />
          </div>
          <p className="mt-1.5 text-[15px] text-aco">{pet.raca || "Sem raça informada"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={editar} aria-label="Editar pet" className="topo-pilula grid size-11 place-items-center">
            <Pencil className="size-4" aria-hidden />
          </Link>
          <button type="button" disabled={abrindo} onClick={() => void abrir({ clienteId: pet.tutor.id })} className="topo-pilula inline-flex min-h-11 items-center gap-2 px-5 text-[15px] font-medium disabled:opacity-60">
            <MessageCircle className="size-4" aria-hidden />
            Falar com o tutor
          </button>
          <ClienteFichaAtalhos tenantSlug={tenantSlug} clienteId={pet.tutor.id} clienteNome={pet.tutor.nome} petId={pet.id} />
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="cartao min-h-72 p-2">
          <div className="relative grid size-full min-h-68 place-items-center overflow-hidden rounded-[22px] bg-[var(--trilho)]">
            {foto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={foto} alt={pet.nome} className="absolute inset-0 size-full object-cover object-[50%_22%]" />
            ) : (
              <div className="text-center">
                <p className="text-5xl tracking-[-0.05em]" aria-hidden>{iniciaisPet(pet.nome)}</p>
                <Link href={editar} className="btn-suave mt-5 inline-flex items-center !bg-[var(--surface)]">Pôr foto</Link>
              </div>
            )}
          </div>
        </div>
        <VisitasMes r={r} />
        <div className="grid grid-cols-2 gap-4 md:col-span-2 md:grid-cols-4 xl:col-span-1 xl:grid-cols-2">
          <Numero rotulo="Idade" valor={idadePet(pet.nascimento) ?? "–"} />
          <Numero rotulo="Peso" valor={pet.peso ? `${pet.peso.toLocaleString("pt-BR")} kg` : "–"} />
          <Numero rotulo="Porte" valor={pet.porte ? labelPorte(pet.porte) : "–"} />
          <Numero rotulo="Sexo" valor={pet.sexo ? labelSexo(pet.sexo) : "–"} />
          <div className="col-span-2 grid md:col-span-4 xl:col-span-2">
            <ProximoHorario proximo={r.proximo} hoje={hoje} />
          </div>
        </div>
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 max-lg:order-2">
          <Historico itens={historico} />
        </div>
        <aside className="grid gap-4">
          <section className="cartao p-6" aria-label="Cuidados">
            <h2 className="flex items-center gap-2 text-[17px] font-medium tracking-[-0.015em]">
              {alerta ? <TriangleAlert className="size-4.5 text-[var(--accent)]" aria-hidden /> : null}
              Cuidados
            </h2>
            <dl className="mt-2">
              <Costume rotulo="Jeito">{pet.temperamento ? labelTemperamento(pet.temperamento) : "Não informado"}</Costume>
              <Costume rotulo="Alergia">{pet.alergias?.trim() || "Nenhuma"}</Costume>
            </dl>
            {pet.observacoes?.trim() ? <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed">{pet.observacoes}</p> : null}
          </section>
          <PetVacinasPanel tenantSlug={tenantSlug} petId={pet.id} vacinas={vacinas} />
          <Link href={resolveTenantHref(basePath, `/clientes/${pet.tutor.id}`)} className="cartao flex items-center gap-4 p-5">
            <AvatarIniciais nome={pet.tutor.nome} className="!size-12" />
            <span className="min-w-0">
              <span className="cartao-apoio block text-sm">Tutor</span>
              <span className="block truncate text-base font-medium">{pet.tutor.nome}</span>
              <span className="cartao-apoio block text-sm tabular-nums">{formatarTelefoneExibicao(pet.tutor.telefone)}</span>
            </span>
          </Link>
        </aside>
      </div>
    </main>
  );
}
