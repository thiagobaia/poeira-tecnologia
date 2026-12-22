"use client";

import { Download, Link2, Save, Trash2, Wand2 } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { excluirLinkAfiliado, salvarLinkAfiliado } from "@/app/afiliados/painel/links/acoes";
import { BotaoCopiar } from "@/components/afiliados/painel/copiar";
import { montarLink, PREDEFINICOES_UTM, type CamposLink, type DestinoLink } from "@/lib/afiliados/links";

export type LinkSalvo = {
  id: string;
  nome: string;
  destino: string;
  sub: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
};

type Campos = Required<{ [K in keyof CamposLink]: string }>;
const VAZIO: Campos = { sub: "", utm_source: "", utm_medium: "", utm_campaign: "", utm_content: "", utm_term: "" };

const ROTULOS: Array<{ chave: keyof Campos; rotulo: string; dica: string; exemplo: string }> = [
  { chave: "sub", rotulo: "Nome da campanha (sub)", dica: "É por ele que a aba Campanhas separa os resultados.", exemplo: "meta-pet-video-a" },
  { chave: "utm_source", rotulo: "Origem (utm_source)", dica: "De onde vem o clique.", exemplo: "facebook" },
  { chave: "utm_medium", rotulo: "Mídia (utm_medium)", dica: "Tipo de tráfego.", exemplo: "paid_social" },
  { chave: "utm_campaign", rotulo: "Campanha (utm_campaign)", dica: "Nome da campanha no gerenciador.", exemplo: "pet-banho-novembro" },
  { chave: "utm_content", rotulo: "Criativo (utm_content)", dica: "Qual anúncio ou criativo.", exemplo: "video-a" },
  { chave: "utm_term", rotulo: "Palavra-chave (utm_term)", dica: "Google Ads: a palavra pesquisada.", exemplo: "{keyword}" },
];

/**
 * Gerador de link: destino + sub + UTMs (com atalhos de Meta e Google, que
 * já trazem as macros dos gerenciadores), link final, QR code e links salvos.
 */
export function GeradorLink({
  origem,
  codigo,
  destinos,
  salvos,
}: {
  origem: string;
  codigo: string;
  destinos: DestinoLink[];
  salvos: LinkSalvo[];
}) {
  const [destinoId, setDestinoId] = useState(destinos[0]?.id ?? "home");
  const [campos, setCampos] = useState<Campos>(VAZIO);
  const [predef, setPredef] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [qr, setQr] = useState("");
  const [salvando, iniciar] = useTransition();

  const destino = destinos.find((d) => d.id === destinoId) ?? destinos[0];
  const link = useMemo(() => montarLink(origem, destino?.caminho ?? "/", codigo, campos), [origem, destino, codigo, campos]);
  const temMacro = /[{}]/.test(link);

  useEffect(() => {
    let vivo = true;
    QRCode.toString(link, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1a1a1a", light: "#ffffff" } })
      .then((svg) => vivo && setQr(svg))
      .catch(() => vivo && setQr(""));
    return () => {
      vivo = false;
    };
  }, [link]);

  const grupos = useMemo(() => {
    const m = new Map<string, DestinoLink[]>();
    for (const d of destinos) m.set(d.grupo, [...(m.get(d.grupo) ?? []), d]);
    return [...m.entries()];
  }, [destinos]);

  function aplicarPredefinicao(id: string) {
    const p = PREDEFINICOES_UTM.find((x) => x.id === id);
    if (!p) return;
    setPredef(id);
    setCampos({ ...VAZIO, ...Object.fromEntries(Object.entries(p.campos).map(([k, v]) => [k, v ?? ""])) } as Campos);
  }

  async function baixarQr() {
    try {
      const url = await QRCode.toDataURL(link, { width: 1024, margin: 2, errorCorrectionLevel: "M" });
      const a = document.createElement("a");
      a.href = url;
      a.download = `qr-${(campos.sub || destino?.id || "link").replace(/[^\w-]+/g, "-")}.png`;
      a.click();
    } catch {
      toast.error("Não foi possível gerar o QR code.");
    }
  }

  function salvar() {
    iniciar(async () => {
      const r = await salvarLinkAfiliado({ nome, destino: destino?.caminho ?? "/", ...campos });
      if (r.ok) {
        toast.success("Link salvo.");
        setNome("");
      } else toast.error(r.erro);
    });
  }

  function usar(s: LinkSalvo) {
    const d = destinos.find((x) => x.caminho === s.destino);
    if (d) setDestinoId(d.id);
    setPredef(null);
    setCampos({
      sub: s.sub ?? "",
      utm_source: s.utm_source ?? "",
      utm_medium: s.utm_medium ?? "",
      utm_campaign: s.utm_campaign ?? "",
      utm_content: s.utm_content ?? "",
      utm_term: s.utm_term ?? "",
    });
    document.getElementById("af-gerador")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function excluir(id: string) {
    iniciar(async () => {
      const r = await excluirLinkAfiliado(id);
      if (r.ok) toast.success("Link excluído.");
      else toast.error(r.erro);
    });
  }

  const rotuloDestino = (caminho: string) => destinos.find((d) => d.caminho === caminho)?.rotulo ?? caminho;

  return (
    <>
      <div className="cx-g12" id="af-gerador">
        <section className="af-span-7 cx-bloco cx-card cx-form-bloco entra" aria-labelledby="af-montar">
          <div className="cx-form-cabeca">
            <h2 className="cx-card-titulo" id="af-montar">
              Montar link
            </h2>
            <p className="cx-card-sub">Escolha a página e, se for anúncio, o atalho do gerenciador.</p>
          </div>

          <label className="cx-campo">
            <span className="cx-campo-rotulo">Página de destino</span>
            <select className="cx-input" value={destino?.id} onChange={(e) => setDestinoId(e.target.value)}>
              {grupos.map(([grupo, itens]) => (
                <optgroup key={grupo} label={grupo}>
                  {itens.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.rotulo}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          <fieldset className="af-predef">
            <legend className="cx-campo-rotulo">Atalho de UTMs</legend>
            <div className="cx-segmentos" role="group" aria-label="Atalho de UTMs">
              {PREDEFINICOES_UTM.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="cx-segmento af-segmento-botao"
                  aria-current={predef === p.id ? "true" : undefined}
                  onClick={() => aplicarPredefinicao(p.id)}
                >
                  {p.rotulo}
                </button>
              ))}
              <button
                type="button"
                className="cx-segmento af-segmento-botao"
                aria-current={predef === null && Object.values(campos).every((v) => !v) ? "true" : undefined}
                onClick={() => {
                  setPredef(null);
                  setCampos(VAZIO);
                }}
              >
                Sem UTM
              </button>
            </div>
          </fieldset>

          <div className="cx-form-grade cx-form-grade--2 af-campos">
            {ROTULOS.map((r) => (
              <label key={r.chave} className={`cx-campo${r.chave === "sub" ? " af-campo-largo" : ""}`}>
                <span className="cx-campo-rotulo">{r.rotulo}</span>
                <input
                  className="cx-input"
                  value={campos[r.chave]}
                  placeholder={r.exemplo}
                  maxLength={r.chave === "sub" ? 100 : 150}
                  spellCheck={false}
                  autoCapitalize="off"
                  onChange={(e) => {
                    setPredef(null);
                    setCampos((c) => ({ ...c, [r.chave]: e.target.value }));
                  }}
                />
                <span className="cx-dica af-dica">{r.dica}</span>
              </label>
            ))}
          </div>
        </section>

        <aside className="af-span-5 cx-bloco af-resultado-coluna" aria-labelledby="af-final">
          <div className="cx-card af-resultado entra">
            <h2 className="cx-card-titulo" id="af-final">
              Link final
            </h2>
            <p className="af-link-url">
              <code>{link}</code>
            </p>
            {temMacro ? (
              <p className="cx-dica">
                <Wand2 size={15} aria-hidden="true" className="af-icone-linha" /> As partes entre chaves são trocadas pelo gerenciador de anúncios na hora do clique. Cole o link inteiro no campo de URL do anúncio.
              </p>
            ) : null}
            <div className="cx-botoes">
              <BotaoCopiar texto={link} rotulo="Copiar link" />
            </div>

            <div className="af-qr">
              {qr ? <div className="af-qr-img" role="img" aria-label="QR code do link" dangerouslySetInnerHTML={{ __html: qr }} /> : <div className="af-qr-img" />}
              <div className="af-qr-texto">
                <p className="cx-card-sub">QR code para material impresso, vitrine ou vídeo.</p>
                <button type="button" className="cx-botao cx-botao--suave" onClick={baixarQr}>
                  <Download size={17} aria-hidden="true" /> Baixar PNG
                </button>
              </div>
            </div>

            <div className="af-salvar">
              <label className="cx-campo">
                <span className="cx-campo-rotulo">Salvar para reusar</span>
                <input className="cx-input" value={nome} maxLength={80} placeholder="Ex.: Meta · pet · vídeo A" onChange={(e) => setNome(e.target.value)} />
              </label>
              <button type="button" className="cx-botao cx-botao--branco" onClick={salvar} disabled={salvando || !nome.trim()}>
                <Save size={17} aria-hidden="true" /> Salvar
              </button>
            </div>
          </div>
        </aside>
      </div>

      <section className="cx-secao entra" aria-labelledby="af-salvos">
        <div className="cx-secao-cabeca">
          <h2 className="cx-card-titulo" id="af-salvos">
            Meus links salvos
          </h2>
          <p className="cx-card-sub">{salvos.length === 0 ? "Salve as combinações que você usa nos anúncios." : `${salvos.length} ${salvos.length === 1 ? "link" : "links"}.`}</p>
        </div>
        {salvos.length === 0 ? (
          <div className="cx-card af-vazio">
            <span className="af-vazio-icone" aria-hidden="true">
              <Link2 size={24} />
            </span>
            <p className="cx-vazio">Monte um link acima, dê um nome e toque em Salvar.</p>
          </div>
        ) : (
          <ul className="cx-card af-lista">
            {salvos.map((s) => {
              const url = montarLink(origem, s.destino, codigo, { sub: s.sub, utm_source: s.utm_source, utm_medium: s.utm_medium, utm_campaign: s.utm_campaign, utm_content: s.utm_content, utm_term: s.utm_term });
              const utms = [s.utm_source, s.utm_medium, s.utm_campaign, s.utm_content].filter(Boolean).join(" · ");
              return (
                <li key={s.id} className="af-salvo">
                  <div className="af-salvo-texto">
                    <span className="af-salvo-nome">{s.nome}</span>
                    <span className="af-salvo-meta">
                      {rotuloDestino(s.destino)}
                      {s.sub ? (
                        <>
                          {" · "}
                          <span className="af-tag">{s.sub}</span>
                        </>
                      ) : null}
                    </span>
                    {utms ? <span className="af-salvo-utm">{utms}</span> : null}
                  </div>
                  <div className="af-salvo-acoes">
                    <BotaoCopiar texto={url} variante="suave" />
                    <button type="button" className="cx-botao cx-botao--fantasma-escuro" onClick={() => usar(s)}>
                      Editar
                    </button>
                    <button type="button" className="cx-botao cx-botao--fantasma-escuro af-excluir" onClick={() => excluir(s.id)} disabled={salvando} aria-label={`Excluir ${s.nome}`}>
                      <Trash2 size={17} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
