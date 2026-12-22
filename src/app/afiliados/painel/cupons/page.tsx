import { TicketPercent } from "lucide-react";
import { redirect } from "next/navigation";

import { AcoesCupom, NovoCupom } from "@/components/afiliados/painel/cupons-leads";
import { CabecaPagina } from "@/components/afiliados/painel/cabeca";
import { afiliadoDaSessao } from "@/lib/afiliados/painel";
import { getPlatformConfig } from "@/lib/platform-config";
import { prisma } from "@/lib/prisma";

export default async function CuponsAfiliado() {
  const dados = await afiliadoDaSessao();
  if (!dados) redirect("/login");
  const { afiliado } = dados;
  const [config, cupons] = await Promise.all([
    getPlatformConfig(),
    prisma.cupom.findMany({ where: { afiliadoId: afiliado.id }, orderBy: { createdAt: "desc" } }),
  ]);
  const maximo = Math.min(Number(afiliado.descontoMaximoCupom), config.descontoMaximoCupom);

  return (
    <>
      <CabecaPagina secao="Afiliados" titulo="Cupons" subtitulo="O cupom garante a indicação mesmo se o cliente trocar de aparelho." />
      <div className="cx-g12">
        <section className="af-span-8 cx-bloco entra" aria-labelledby="af-cupons">
          <h2 className="cx-so-leitor" id="af-cupons">
            Seus cupons
          </h2>
          {cupons.length === 0 ? (
            <div className="cx-card af-vazio">
              <span className="af-vazio-icone" aria-hidden="true">
                <TicketPercent size={24} />
              </span>
              <p className="cx-vazio">Nenhum cupom ainda. Crie um ao lado e use nos anúncios e vídeos.</p>
            </div>
          ) : (
            <ul className="af-cupons">
              {cupons.map((c) => (
                <li key={c.id} className="cx-card af-cupom" data-ativo={c.ativo ? "true" : "false"}>
                  <div className="af-cupom-codigo">
                    <span className="af-codigo af-cupom-nome">{c.codigo}</span>
                    <span className="af-cupom-desconto">{Number(c.desconto).toLocaleString("pt-BR")}% off</span>
                  </div>
                  <dl className="af-cupom-numeros">
                    <div>
                      <dt>Usos</dt>
                      <dd>{c.totalUsos}</dd>
                    </div>
                    <div>
                      <dt>Vendas</dt>
                      <dd>{c.totalVendas}</dd>
                    </div>
                    <div>
                      <dt>Situação</dt>
                      <dd>{c.ativo ? "Ativo" : "Pausado"}</dd>
                    </div>
                  </dl>
                  <AcoesCupom cupom={{ id: c.id, codigo: c.codigo, desconto: Number(c.desconto), ativo: c.ativo, totalUsos: c.totalUsos, totalVendas: c.totalVendas }} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <aside className="af-span-4 cx-bloco cx-card entra" aria-labelledby="af-novo-cupom">
          <h2 className="cx-card-titulo" id="af-novo-cupom">
            Novo cupom
          </h2>
          <NovoCupom descontoMaximo={maximo} />
        </aside>
      </div>
    </>
  );
}
