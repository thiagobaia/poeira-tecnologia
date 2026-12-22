import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { BotaoCopiar } from "@/components/afiliados/painel/copiar";
import { FunilBarras } from "@/components/afiliados/painel/funil";
import { CabecaPagina } from "@/components/afiliados/painel/cabeca";
import {
  afiliadoDaSessao,
  funilDoPeriodo,
  ganhosEntre,
  ganhosPorOrigem,
  inicioDoMesAnteriorSP,
  inicioDoMesSP,
  nivelInfo,
  niveisComissao,
  nomeDoMes,
  somarDias,
} from "@/lib/afiliados/painel";
import { montarLink, origemDosLinks } from "@/lib/afiliados/links";
import { formatarMoeda } from "@/lib/format";
import { prisma } from "@/lib/prisma";

const BASE = "/afiliados/painel";

function pct(n: number) {
  return `${n.toLocaleString("pt-BR", { maximumFractionDigits: Math.abs(n) >= 100 ? 0 : 1 })}%`;
}

export default async function InicioAfiliado() {
  const dados = await afiliadoDaSessao();
  if (!dados) redirect("/login");
  const { afiliado } = dados;
  const agora = new Date();
  const mes = inicioDoMesSP(agora);
  const mesAnterior = inicioDoMesAnteriorSP(agora);
  // Mesmo trecho do mês anterior (até o mesmo dia), para a comparação ser justa.
  const corteAnterior = new Date(mesAnterior.getTime() + (agora.getTime() - mes.getTime()));

  const [niveis, funil, ganhos, ganhosAntes, origem, recorrente, pagando] = await Promise.all([
    niveisComissao(),
    funilDoPeriodo(afiliado.id, mes, somarDias(agora, 1)),
    ganhosEntre(afiliado.id, mes, somarDias(agora, 1)),
    ganhosEntre(afiliado.id, mesAnterior, corteAnterior < mes ? corteAnterior : mes),
    ganhosPorOrigem(afiliado.id, mes, somarDias(agora, 1)),
    prisma.comissao.aggregate({
      where: { afiliadoId: afiliado.id, tipoOrigem: "NICHO", status: { not: "CANCELADA" } },
      _sum: { valorComissao: true },
    }),
    prisma.account.count({ where: { afiliadoIndicadorId: afiliado.id, status: "ATIVO" } }),
  ]);
  const nivel = nivelInfo(niveis, afiliado.nivel, pagando);
  const variacao = ganhosAntes > 0 ? ((ganhos - ganhosAntes) / ganhosAntes) * 100 : null;
  const disponivel = Number(afiliado.totalComissaoDisponivel);
  const linkHome = montarLink(origemDosLinks(afiliado.linkIndicacao), "/", afiliado.codigoIndicacao);
  const nomeMes = nomeDoMes(agora);
  const primeiroNome = afiliado.nome.trim().split(/\s+/)[0] ?? "";

  return (
    <>
      <CabecaPagina secao="Afiliados" titulo={`Olá, ${primeiroNome}`} subtitulo={`O que seus links trouxeram em ${nomeMes}.`}>
        <BotaoCopiar texto={linkHome} rotulo="Copiar meu link" variante="branco" />
        <Link href={`${BASE}/links`} className="cx-botao cx-botao--azul">
          Gerar link de campanha
        </Link>
      </CabecaPagina>

      {/* Topo: o mês em quatro números (cliques, cadastros, pagantes e o que dá para sacar). */}
      <section className="cx-card af-faixa-card entra" aria-label={`Resumo de ${nomeMes}`}>
        <dl className="cx-faixa af-faixa">
          <div>
            <dt className="cx-rotulo">Cliques no mês</dt>
            <dd className="cx-faixa-valor">{funil.cliques.toLocaleString("pt-BR")}</dd>
          </div>
          <div>
            <dt className="cx-rotulo">Cadastros no mês</dt>
            <dd className="cx-faixa-valor">{funil.cadastros.toLocaleString("pt-BR")}</dd>
          </div>
          <div>
            <dt className="cx-rotulo">Novos pagantes</dt>
            <dd className="cx-faixa-valor">{funil.novosPagantes.toLocaleString("pt-BR")}</dd>
          </div>
          <div>
            <dt className="cx-rotulo">Disponível para saque</dt>
            <dd>
              <span className="cx-faixa-valor">{formatarMoeda(disponivel)}</span>
              <Link href={`${BASE}/saques`} className="cx-link af-link-mini">
                Sacar
              </Link>
            </dd>
          </div>
        </dl>
      </section>

      <div className="cx-g12">
        {/* O único bloco cheio da tela: quanto entrou no mês. */}
        <section className="af-span-8 cx-bloco af-ganhos entra" aria-labelledby="af-ganhos-titulo">
          <div className="af-ganhos-topo">
            <p className="af-ganhos-rotulo" id="af-ganhos-titulo">
              Ganhos em {nomeMes}
            </p>
            {variacao !== null ? (
              <span className="af-ganhos-chip" aria-label={`${variacao >= 0 ? "subiu" : "caiu"} ${pct(Math.abs(variacao))} sobre o mesmo trecho do mês passado`}>
                <span aria-hidden="true">{variacao >= 0 ? "▲" : "▼"}</span> {pct(Math.abs(variacao))}
              </span>
            ) : null}
          </div>
          <p className="af-ganhos-valor">{formatarMoeda(ganhos)}</p>
          <p className="af-ganhos-base">
            {ganhosAntes > 0
              ? `Mesmo trecho de ${nomeDoMes(mesAnterior)}: ${formatarMoeda(ganhosAntes)}`
              : "Cada cliente que paga gera comissão todo mês, enquanto continuar pagando."}
          </p>
          <dl className="af-ganhos-linha">
            <div>
              <dt>Recorrente acumulado</dt>
              <dd>{formatarMoeda(Number(recorrente._sum.valorComissao ?? 0))}</dd>
            </div>
            <div>
              <dt>Clientes pagando</dt>
              <dd>{pagando.toLocaleString("pt-BR")}</dd>
            </div>
            <div>
              <dt>No mês, por origem</dt>
              <dd className="af-ganhos-origem">
                <span>Planos {formatarMoeda(origem.NICHO)}</span>
                <span>Ferramentas {formatarMoeda(origem.FERRAMENTA)}</span>
                <span>Serviços {formatarMoeda(origem.SERVICO)}</span>
              </dd>
            </div>
          </dl>
        </section>

        <section className="af-span-4 cx-bloco cx-card af-nivel entra" aria-labelledby="af-nivel-titulo">
          <p className="cx-rotulo" id="af-nivel-titulo">
            Seu nível
          </p>
          <div className="af-nivel-cabeca">
            <span className="af-nivel-nome">{nivel.atual?.nome ?? "Sem nível"}</span>
            <span className="af-nivel-pct">{nivel.atual ? pct(nivel.atual.percentual) : "—"}</span>
          </div>
          <div
            className="af-trilho"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(nivel.progresso * 100)}
            aria-label={nivel.proximo ? `Progresso até ${nivel.proximo.nome}` : "Nível máximo"}
          >
            <span style={{ width: `${Math.max(4, nivel.progresso * 100)}%` }} />
          </div>
          <p className="af-nivel-falta">
            {nivel.proximo ? (
              <>
                Faltam <strong>{nivel.faltam}</strong> {nivel.faltam === 1 ? "cliente pagando" : "clientes pagando"} para{" "}
                <strong>{nivel.proximo.nome}</strong> ({pct(nivel.proximo.percentual)})
              </>
            ) : (
              "Você está no nível mais alto."
            )}
          </p>
          <ol className="af-escada" aria-label="Níveis de comissão">
            {niveis.map((n) => (
              <li key={n.nivel} data-atual={n.nivel === nivel.atual?.nivel ? "true" : undefined} data-feito={n.clientesMinimos <= pagando ? "true" : undefined}>
                <span>{n.nome}</span>
                <span className="af-escada-req">{n.clientesMinimos === 0 ? "desde o 1º" : `${n.clientesMinimos}+`}</span>
                <span className="af-escada-pct">{pct(n.percentual)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <div className="cx-g12">
        <section className="af-span-8 cx-bloco cx-card entra" aria-labelledby="af-funil-titulo">
          <div className="cx-card-topo">
            <div>
              <h2 className="cx-card-titulo" id="af-funil-titulo">
                Do clique ao pagamento
              </h2>
              <p className="cx-card-sub">Quem se cadastrou em {nomeMes} e quantos pagam hoje.</p>
            </div>
            <Link href={`${BASE}/campanhas?p=mes`} className="cx-card-link af-card-link-topo">
              Por campanha <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <FunilBarras funil={funil} />
        </section>

        <section className="af-span-4 cx-bloco cx-card entra" aria-labelledby="af-link-titulo">
          <h2 className="cx-card-titulo" id="af-link-titulo">
            Seu link
          </h2>
          <p className="af-link-url">
            <code>{linkHome}</code>
          </p>
          <p className="cx-dica">
            Código <strong className="af-codigo">{afiliado.codigoIndicacao}</strong> · vale por 60 dias, último clique.
          </p>
          <div className="cx-botoes">
            <BotaoCopiar texto={linkHome} variante="suave" />
            <Link href={`${BASE}/links`} className="cx-botao cx-botao--fantasma-escuro">
              Outras páginas
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
