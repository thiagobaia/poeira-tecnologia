import { Download, ExternalLink, FileText } from "lucide-react";
import { redirect } from "next/navigation";

import { BotaoCopiar } from "@/components/afiliados/painel/copiar";
import { CabecaPagina } from "@/components/afiliados/painel/cabeca";
import { CRIATIVOS, FORMATOS } from "@/lib/afiliados/criativos";
import { montarLink, origemDosLinks } from "@/lib/afiliados/links";
import { afiliadoDaSessao } from "@/lib/afiliados/painel";
import { getPlatformConfig } from "@/lib/platform-config";
import { prisma } from "@/lib/prisma";

export default async function MateriaisAfiliado() {
  const dados = await afiliadoDaSessao();
  if (!dados) redirect("/login");
  const { afiliado } = dados;
  const [config, materiais] = await Promise.all([
    getPlatformConfig(),
    prisma.afiliadoMaterial.findMany({ where: { ativo: true }, orderBy: [{ ordem: "asc" }, { criadoEm: "desc" }] }),
  ]);
  const origem = origemDosLinks(afiliado.linkIndicacao);
  const criativos = CRIATIVOS.filter((c) => !c.nicho || config.nichosDisponiveis.includes(c.nicho));

  return (
    <>
      <CabecaPagina secao="Afiliados" titulo="Materiais" subtitulo="Artes e textos prontos para Meta, Google e WhatsApp." />

      <section className="cx-secao entra" aria-labelledby="af-criativos">
        <div className="cx-secao-cabeca">
          <h2 className="cx-card-titulo" id="af-criativos">
            Criativos prontos
          </h2>
          <p className="cx-card-sub">PNG em alta, com o teste grátis atualizado. Feed e story.</p>
        </div>
        <ul className="af-galeria">
          {criativos.map((c) => (
            <li key={c.id} className="cx-card af-criativo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/afiliados/criativos/${c.id}?f=quadrado`} alt={`Arte: ${c.titulo}`} width={1080} height={1080} loading="lazy" className="af-criativo-img" />
              <div className="af-criativo-corpo">
                <div className="af-criativo-titulo">
                  <span>{c.produto}</span>
                </div>
                <div className="cx-botoes">
                  {(Object.keys(FORMATOS) as Array<keyof typeof FORMATOS>).map((f) => (
                    <a key={f} className="cx-botao cx-botao--suave af-botao-baixar" href={`/api/afiliados/criativos/${c.id}?f=${f}&baixar=1`} download>
                      <Download size={17} aria-hidden="true" /> {f === "quadrado" ? "Feed" : "Story"}
                    </a>
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="cx-secao entra" aria-labelledby="af-textos">
        <div className="cx-secao-cabeca">
          <h2 className="cx-card-titulo" id="af-textos">
            Textos de anúncio
          </h2>
          <p className="cx-card-sub">Títulos do Google com até 30 caracteres e descrições com até 90. O link já vai com o seu código.</p>
        </div>
        <div className="af-textos">
          {criativos.map((c) => {
            const t = c.textos(config.diasTrial);
            const link = montarLink(origem, c.destino, afiliado.codigoIndicacao);
            return (
              <details key={c.id} className="cx-card af-texto" open={c.id === "barbearia"}>
                <summary>
                  <span className="af-texto-produto">{c.produto}</span>
                  <span className="cx-dica">Meta · Google · WhatsApp</span>
                </summary>
                <div className="af-texto-grade">
                  <article className="af-peca">
                    <h3 className="cx-rotulo">Meta · texto principal</h3>
                    <p>{t.metaPrincipal}</p>
                    <BotaoCopiar texto={t.metaPrincipal} variante="suave" />
                  </article>
                  <article className="af-peca">
                    <h3 className="cx-rotulo">Meta · título</h3>
                    <p>{t.metaTitulo}</p>
                    <BotaoCopiar texto={t.metaTitulo} variante="suave" />
                  </article>
                  <article className="af-peca">
                    <h3 className="cx-rotulo">Google · títulos</h3>
                    <ul className="af-peca-lista">
                      {t.googleTitulos.map((x) => (
                        <li key={x}>
                          {x} <span className="af-conta">{x.length}/30</span>
                        </li>
                      ))}
                    </ul>
                    <BotaoCopiar texto={t.googleTitulos.join("\n")} rotulo="Copiar títulos" variante="suave" />
                  </article>
                  <article className="af-peca">
                    <h3 className="cx-rotulo">Google · descrições</h3>
                    <ul className="af-peca-lista">
                      {t.googleDescricoes.map((x) => (
                        <li key={x}>
                          {x} <span className="af-conta">{x.length}/90</span>
                        </li>
                      ))}
                    </ul>
                    <BotaoCopiar texto={t.googleDescricoes.join("\n")} rotulo="Copiar descrições" variante="suave" />
                  </article>
                  <article className="af-peca af-peca--larga">
                    <h3 className="cx-rotulo">WhatsApp · com o seu link</h3>
                    <p>
                      {t.whatsapp} <span className="af-peca-link">{link}</span>
                    </p>
                    <BotaoCopiar texto={`${t.whatsapp} ${link}`} variante="suave" />
                  </article>
                </div>
              </details>
            );
          })}
        </div>
      </section>

      {materiais.length > 0 ? (
        <section className="cx-secao entra" aria-labelledby="af-equipe">
          <div className="cx-secao-cabeca">
            <h2 className="cx-card-titulo" id="af-equipe">
              Da equipe Poeira Tecnologia
            </h2>
            <p className="cx-card-sub">Materiais publicados pela equipe.</p>
          </div>
          <ul className="af-galeria">
            {materiais.map((m) => (
              <li key={m.id} className="cx-card af-material">
                {m.tipo === "IMAGEM" && m.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.url} alt={m.titulo} loading="lazy" className="af-criativo-img" />
                ) : null}
                <div className="af-criativo-corpo">
                  <span className="af-criativo-titulo">
                    {m.tipo !== "IMAGEM" ? <FileText size={18} aria-hidden="true" /> : null} {m.titulo}
                  </span>
                  {m.descricao ? <p className="cx-dica">{m.descricao}</p> : null}
                  {m.tipo === "TEXTO" && m.texto ? (
                    <>
                      <p className="af-material-texto">{m.texto}</p>
                      <BotaoCopiar texto={m.texto} variante="suave" />
                    </>
                  ) : m.url ? (
                    <a className="cx-botao cx-botao--suave af-botao-baixar" href={m.url} target="_blank" rel="noopener noreferrer">
                      {m.tipo === "IMAGEM" || m.tipo === "ARQUIVO" ? <Download size={17} aria-hidden="true" /> : <ExternalLink size={17} aria-hidden="true" />}
                      {m.tipo === "IMAGEM" || m.tipo === "ARQUIVO" ? "Baixar" : "Abrir"}
                    </a>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
