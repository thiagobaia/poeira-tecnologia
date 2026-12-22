import { Wallet } from "lucide-react";
import { redirect } from "next/navigation";

import { BotaoSacar, FormPix } from "@/components/afiliados/painel/saque-forms";
import { CabecaPagina } from "@/components/afiliados/painel/cabeca";
import { afiliadoDaSessao, formatarDia } from "@/lib/afiliados/painel";
import { formatarMoeda } from "@/lib/format";
import { getPlatformConfig } from "@/lib/platform-config";
import { prisma } from "@/lib/prisma";

const ESTADO: Record<string, { rotulo: string; tom: string }> = {
  SOLICITADO: { rotulo: "Pedido", tom: "teste" },
  EM_ANALISE: { rotulo: "Em análise", tom: "vencido" },
  PAGO: { rotulo: "Pago", tom: "pagante" },
  REJEITADO: { rotulo: "Recusado", tom: "cancelado" },
};

function mascararPix(tipo: string | null, chave: string | null) {
  if (!chave) return null;
  if (tipo === "email") {
    const [u, d] = chave.split("@");
    return `${u.slice(0, 2)}•••@${d}`;
  }
  return chave.length > 6 ? `${chave.slice(0, 3)}•••${chave.slice(-3)}` : chave;
}

export default async function SaquesAfiliado() {
  const dados = await afiliadoDaSessao();
  if (!dados) redirect("/login");
  const { afiliado } = dados;
  const [config, saques] = await Promise.all([
    getPlatformConfig(),
    prisma.saque.findMany({ where: { afiliadoId: afiliado.id }, orderBy: { solicitadoEm: "desc" }, take: 100 }),
  ]);
  const disponivel = Number(afiliado.totalComissaoDisponivel);
  const liquido = Math.max(0, disponivel - config.taxaSaque);
  const falta = Math.max(0, config.valorMinimoSaque - disponivel);
  const emAndamento = saques.filter((s) => s.status === "SOLICITADO" || s.status === "EM_ANALISE").reduce((t, s) => t + Number(s.valorLiquido), 0);
  const temPix = Boolean(afiliado.pixChave && afiliado.pixTipo);
  const pode = falta === 0 && temPix && afiliado.status !== "BLOQUEADO";

  return (
    <>
      <CabecaPagina secao="Afiliados" titulo="Saques" subtitulo="Seu saldo cai no Pix em até 2 dias úteis." />

      <div className="cx-g12">
        <section className="af-span-7 cx-bloco af-saldo entra" aria-labelledby="af-saldo-rotulo">
          <p className="af-ganhos-rotulo" id="af-saldo-rotulo">
            Disponível para saque
          </p>
          <p className="af-ganhos-valor">{formatarMoeda(disponivel)}</p>
          <p className="af-ganhos-base">
            {falta > 0
              ? `Faltam ${formatarMoeda(falta)} para o mínimo de ${formatarMoeda(config.valorMinimoSaque)}.`
              : `Você recebe ${formatarMoeda(liquido)} (taxa de ${formatarMoeda(config.taxaSaque)}).`}
          </p>
          <div className="af-saldo-acoes">
            <BotaoSacar habilitado={pode} rotulo={temPix ? "Sacar via Pix" : "Cadastre o Pix ao lado"} />
            {temPix ? <span className="af-saldo-pix">Pix {mascararPix(afiliado.pixTipo, afiliado.pixChave)}</span> : null}
          </div>
          <dl className="af-ganhos-linha af-saldo-linha">
            <div>
              <dt>Em andamento</dt>
              <dd>{formatarMoeda(emAndamento)}</dd>
            </div>
            <div>
              <dt>Já recebido</dt>
              <dd>{formatarMoeda(Number(afiliado.totalComissaoPaga))}</dd>
            </div>
          </dl>
        </section>

        <section className="af-span-5 cx-bloco cx-card entra" aria-labelledby="af-pix">
          <div>
            <h2 className="cx-card-titulo" id="af-pix">
              Chave Pix
            </h2>
            <p className="cx-card-sub">Para onde vai o dinheiro. Precisa estar no seu nome.</p>
          </div>
          <FormPix tipoAtual={afiliado.pixTipo} chaveAtual={afiliado.pixChave} />
        </section>
      </div>

      <section className="cx-secao entra" aria-labelledby="af-historico">
        <div className="cx-secao-cabeca">
          <h2 className="cx-card-titulo" id="af-historico">
            Histórico
          </h2>
          <p className="cx-card-sub">{saques.length ? `${saques.length} ${saques.length === 1 ? "saque" : "saques"}.` : "Seus saques aparecem aqui."}</p>
        </div>
        {saques.length === 0 ? (
          <div className="cx-card af-vazio">
            <span className="af-vazio-icone" aria-hidden="true">
              <Wallet size={24} />
            </span>
            <p className="cx-vazio">Nenhum saque ainda.</p>
          </div>
        ) : (
          <ul className="cx-card af-lista">
            {saques.map((s) => {
              const e = ESTADO[s.status] ?? { rotulo: s.status, tom: "cancelado" };
              return (
                <li key={s.id} className="af-saque">
                  <div className="af-salvo-texto">
                    <span className="af-salvo-nome">{formatarMoeda(Number(s.valorLiquido))}</span>
                    <span className="af-salvo-meta">
                      Pedido em {formatarDia(s.solicitadoEm)}
                      {s.pagoEm ? ` · pago em ${formatarDia(s.pagoEm)}` : ""} · saldo {formatarMoeda(Number(s.valorSolicitado))} − taxa {formatarMoeda(Number(s.taxaSaque))}
                    </span>
                    {s.status === "REJEITADO" && s.observacao ? <span className="af-salvo-utm">{s.observacao}</span> : null}
                  </div>
                  <span className="af-situacao" data-situacao={e.tom}>
                    {e.rotulo}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
