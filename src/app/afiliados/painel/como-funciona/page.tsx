import Link from "next/link";
import { redirect } from "next/navigation";

import { CabecaPagina } from "@/components/afiliados/painel/cabeca";
import { AFILIADO_REF_DIAS } from "@/lib/afiliado-ref";
import { afiliadoDaSessao, nivelInfo, niveisComissao } from "@/lib/afiliados/painel";
import { formatarMoeda } from "@/lib/format";
import { getPlatformConfig } from "@/lib/platform-config";

const BASE = "/afiliados/painel";

function pct(n: number) {
  return `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

const SECOES = [
  { id: "comissao", titulo: "Como funciona a comissão" },
  { id: "divulgar", titulo: "Onde pode divulgar" },
  { id: "rastreamento", titulo: "Como o rastreamento funciona" },
  { id: "postback", titulo: "Postback" },
];

export default async function ComoFunciona() {
  const dados = await afiliadoDaSessao();
  if (!dados) redirect("/login");
  const { afiliado } = dados;
  const [niveis, config] = await Promise.all([niveisComissao(), getPlatformConfig()]);
  const nivel = nivelInfo(niveis, afiliado.nivel, afiliado.totalClientesAtivos);
  const primeiro = niveis[0];
  const codigo = afiliado.codigoIndicacao;

  return (
    <>
      <CabecaPagina secao="Afiliados" titulo="Como funciona" subtitulo="Comissão, divulgação, rastreamento e postback, sem letra miúda." />

      <div className="cx-g12 af-doc">
        <nav className="af-span-4 af-doc-indice entra" aria-label="Nesta página">
          <p className="cx-rotulo">Nesta página</p>
          <ol>
            {SECOES.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>
                  <span aria-hidden="true">{i + 1}</span> {s.titulo}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="af-span-8 af-doc-corpo">
          <section id="comissao" className="cx-card af-doc-secao entra" aria-labelledby="t-comissao">
            <h2 id="t-comissao">1. Como funciona a comissão</h2>
            <p className="af-doc-lide">
              {primeiro ? (
                <>
                  Você ganha <strong>{pct(primeiro.percentual)}</strong> {primeiro.clientesMinimos === 0 ? "desde o primeiro cliente" : `a partir de ${primeiro.clientesMinimos} clientes`}, todo mês, enquanto o cliente continuar pagando. Quanto mais clientes ativos, maior o percentual.
                </>
              ) : (
                "Os níveis de comissão ainda não foram configurados."
              )}
            </p>
            {niveis.length > 0 ? (
              <table className="af-doc-niveis">
                <caption className="cx-so-leitor">Níveis de comissão</caption>
                <thead>
                  <tr>
                    <th scope="col">Nível</th>
                    <th scope="col">Clientes ativos</th>
                    <th scope="col">Comissão</th>
                  </tr>
                </thead>
                <tbody>
                  {niveis.map((n) => (
                    <tr key={n.nivel} data-atual={n.nivel === nivel.atual?.nivel ? "true" : undefined}>
                      <th scope="row">
                        {n.nome}
                        {n.nivel === nivel.atual?.nivel ? <span className="af-voce">você</span> : null}
                      </th>
                      <td>{n.clientesMinimos === 0 ? "desde o 1º" : `${n.clientesMinimos}+`}</td>
                      <td>{pct(n.percentual)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
            <ul className="af-doc-lista">
              <li>
                <strong>Sistema (planos):</strong> comissão todo mês em que o cliente paga.
              </li>
              <li>
                <strong>Ferramentas:</strong> comissão em cada venda.
              </li>
              <li>
                <strong>Serviços:</strong> comissão por contrato fechado.
              </li>
              <li>
                <strong>Cliente ativo</strong> é conta indicada pagando. O nível é recalculado sozinho a cada pagamento ou cancelamento.
              </li>
              <li>
                <strong>Saque no Pix</strong> a partir de {formatarMoeda(config.valorMinimoSaque)}, com taxa de {formatarMoeda(config.taxaSaque)} por saque. Cai em até 2 dias úteis. <Link href={`${BASE}/saques`}>Ir para Saques</Link>
              </li>
            </ul>
          </section>

          <section id="divulgar" className="cx-card af-doc-secao entra" aria-labelledby="t-divulgar">
            <h2 id="t-divulgar">2. Onde pode divulgar</h2>
            <p className="af-doc-lide">
              <strong>Tudo liberado.</strong> Pode anunciar e divulgar onde quiser, inclusive com tráfego pago.
            </p>
            <ul className="af-doc-lista af-doc-lista--ok">
              <li>
                <strong>Meta Ads</strong> (Facebook e Instagram): use o atalho Meta em <Link href={`${BASE}/links`}>Links</Link>, que já põe as macros de campanha e anúncio.
              </li>
              <li>
                <strong>Google Ads</strong>, inclusive campanha de pesquisa com palavras da marca (Poeira Tecnologia). O atalho Google traz campanha, criativo e palavra-chave.
              </li>
              <li>
                <strong>Página própria</strong> (landing, blog, bio): basta o botão apontar para o seu link com ?ref=.
              </li>
              <li>
                <strong>Criativos e vídeos próprios</strong>, com ou sem você aparecendo. Há artes e textos prontos em <Link href={`${BASE}/materiais`}>Materiais</Link>.
              </li>
            </ul>
          </section>

          <section id="rastreamento" className="cx-card af-doc-secao entra" aria-labelledby="t-rastreamento">
            <h2 id="t-rastreamento">3. Como o rastreamento funciona</h2>
            <ol className="af-doc-passos">
              <li>
                <strong>Cookie de {AFILIADO_REF_DIAS} dias.</strong> Quem clica no seu link (qualquer página com <code>?ref={codigo}</code>) fica marcado por {AFILIADO_REF_DIAS} dias. Se criar a conta nesse prazo, mesmo voltando depois por outro caminho, a indicação é sua.
              </li>
              <li>
                <strong>Vale o último clique.</strong> Se a pessoa clicar no link de outro afiliado depois do seu, a indicação passa para ele. Código inválido é ignorado.
              </li>
              <li>
                <strong>Página intermediária funciona</strong> se o botão dela levar para o seu link com <code>?ref={codigo}</code> (e o sub, se quiser separar).
              </li>
              <li>
                <strong>O cupom garante a indicação</strong> quando o cliente troca de aparelho ou limpa o navegador: cupom de afiliado usado no cadastro ganha do cookie. Crie o seu em <Link href={`${BASE}/cupons`}>Cupons</Link>.
              </li>
              <li>
                <strong>Use um sub por campanha.</strong> Ex.: <code>&amp;sub=meta-pet-video-a</code>. Em <Link href={`${BASE}/campanhas`}>Campanhas</Link> você vê cliques, cadastros, pagantes e comissão de cada sub, e exporta em CSV.
              </li>
            </ol>
            <p className="cx-dica">Cliques repetidos da mesma pessoa no mesmo sub em 30 minutos contam uma vez; robôs de prévia de link não contam.</p>
          </section>

          <section id="postback" className="cx-card af-doc-secao entra" aria-labelledby="t-postback">
            <h2 id="t-postback">4. Postback</h2>
            <p className="af-doc-lide">Para quem usa rastreador próprio: avisamos o seu servidor a cada cadastro e/ou pagamento.</p>
            <ol className="af-doc-passos">
              <li>
                Em <Link href={`${BASE}/configuracoes`}>Configurações</Link>, cole a URL (https) e marque os eventos.
              </li>
              <li>Copie a chave secreta. Ela assina cada envio.</li>
              <li>Toque em Enviar teste e veja o resultado em Últimas entregas.</li>
            </ol>
            <p>
              Cada envio é um POST em JSON com <code>evento</code>, <code>id_indicacao</code>, <code>sub</code>, as UTMs, <code>valor</code> e <code>data</code>, sem dados pessoais do cliente. Responda com 2xx; se falhar, tentamos de novo até 3 vezes.
            </p>
            <pre className="af-codigo-bloco">{`// Conferir a assinatura (Node)
const esperado = "sha256=" + crypto
  .createHmac("sha256", CHAVE_SECRETA)
  .update(req.headers["x-plataforma-timestamp"] + "." + corpoBruto)
  .digest("hex");
const ok = crypto.timingSafeEqual(
  Buffer.from(esperado),
  Buffer.from(req.headers["x-plataforma-assinatura"]),
);`}</pre>
          </section>
        </div>
      </div>
    </>
  );
}
