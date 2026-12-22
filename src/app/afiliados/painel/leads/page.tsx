import { UserPlus } from "lucide-react";
import { redirect } from "next/navigation";

import { NovoLead } from "@/components/afiliados/painel/cupons-leads";
import { CabecaPagina } from "@/components/afiliados/painel/cabeca";
import { afiliadoDaSessao, formatarDia } from "@/lib/afiliados/painel";
import { prisma } from "@/lib/prisma";

export default async function LeadsAfiliado() {
  const dados = await afiliadoDaSessao();
  if (!dados) redirect("/login");
  const leads = await prisma.afiliadoLead.findMany({ where: { afiliadoId: dados.afiliado.id }, orderBy: { criadoEm: "desc" }, take: 200 });
  const convertidos = leads.filter((l) => l.convertido).length;

  return (
    <>
      <CabecaPagina
        secao="Afiliados"
        titulo="Leads"
        subtitulo={leads.length ? `${leads.length} enviados, ${convertidos} viraram cliente.` : "Mande o contato e a equipe Poeira Tecnologia fala com ele."}
      />
      <div className="cx-g12">
        <section className="af-span-7 cx-bloco cx-card cx-form-bloco entra" aria-labelledby="af-novo-lead">
          <h2 className="cx-card-titulo" id="af-novo-lead">
            Indicar um contato
          </h2>
          <NovoLead />
        </section>
        <section className="af-span-5 cx-bloco entra" aria-labelledby="af-leads">
          <h2 className="cx-card-titulo af-titulo-lista" id="af-leads">
            Enviados
          </h2>
          {leads.length === 0 ? (
            <div className="cx-card af-vazio">
              <span className="af-vazio-icone" aria-hidden="true">
                <UserPlus size={24} />
              </span>
              <p className="cx-vazio">Nenhum contato enviado.</p>
            </div>
          ) : (
            <ul className="cx-card af-lista">
              {leads.map((l) => (
                <li key={l.id} className="af-saque">
                  <div className="af-salvo-texto">
                    <span className="af-salvo-nome">{l.nome}</span>
                    <span className="af-salvo-meta">{[l.empresa, l.cidade, formatarDia(l.criadoEm)].filter(Boolean).join(" · ")}</span>
                  </div>
                  <span className="af-situacao" data-situacao={l.convertido ? "pagante" : "teste"}>
                    {l.convertido ? "Cliente" : "Em contato"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
