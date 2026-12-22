import { redirect } from "next/navigation";

import { PerfilEAcesso } from "@/components/afiliados/painel/perfil-acesso";
import { PostbackForm } from "@/components/afiliados/painel/postback-form";
import { CabecaPagina } from "@/components/afiliados/painel/cabeca";
import { afiliadoDaSessao, FUSO } from "@/lib/afiliados/painel";
import { carregarDadosConfiguracoesConta } from "@/lib/conta-configuracoes-dados";
import { prisma } from "@/lib/prisma";

const ESTADO: Record<string, { rotulo: string; tom: string }> = {
  ENTREGUE: { rotulo: "Entregue", tom: "pagante" },
  PENDENTE: { rotulo: "Tentando", tom: "vencido" },
  FALHOU: { rotulo: "Falhou", tom: "cancelado" },
};

function quando(d: Date) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(d);
}

export default async function ConfiguracoesAfiliado() {
  const dados = await afiliadoDaSessao();
  if (!dados) redirect("/login");
  const { session, afiliado } = dados;
  const [{ perfilUsuario }, entregas] = await Promise.all([
    carregarDadosConfiguracoesConta({
      userId: session.user.id,
      accountId: session.user.accountId ?? null,
      emailFallback: session.user.email ?? afiliado.email,
    }),
    prisma.afiliadoPostback.findMany({ where: { afiliadoId: afiliado.id }, orderBy: { criadoEm: "desc" }, take: 50 }),
  ]);

  return (
    <>
      <CabecaPagina secao="Afiliados" titulo="Configurações" subtitulo="Postback para o seu rastreador, perfil e acesso." />

      <div className="cx-g12">
        <section className="af-span-7 cx-bloco cx-card cx-form-bloco entra" aria-labelledby="af-postback">
          <div className="cx-form-cabeca">
            <h2 className="cx-card-titulo" id="af-postback">
              Postback
            </h2>
            <p className="cx-card-sub">Avisamos o seu servidor a cada cadastro ou pagamento, com sub e UTMs.</p>
          </div>
          <PostbackForm url={afiliado.postbackUrl} eventos={afiliado.postbackEventos} segredo={afiliado.postbackSegredo} />
        </section>

        <aside className="af-span-5 cx-bloco cx-card entra" aria-labelledby="af-postback-formato">
          <h2 className="cx-card-titulo" id="af-postback-formato">
            O que chega
          </h2>
          <pre className="af-codigo-bloco">{`POST  application/json
X-Poeira Tecnologia-Evento: pagamento
X-Poeira Tecnologia-Timestamp: 1767225600
X-Poeira Tecnologia-Assinatura: sha256=…

{
  "evento": "pagamento",
  "id_indicacao": "ckx…",
  "sub": "meta-pet-video-a",
  "utm_source": "facebook",
  "utm_campaign": "pet-banho",
  "valor": 89.9,
  "moeda": "BRL",
  "data": "2026-11-11T14:02:00Z"
}`}</pre>
          <p className="cx-dica">
            Confira a assinatura: HMAC-SHA256 da chave secreta sobre <code>timestamp.corpo</code>. Sem dados pessoais do cliente. Até 3 tentativas.
          </p>
        </aside>
      </div>

      <section className="cx-secao entra" aria-labelledby="af-entregas">
        <div className="cx-secao-cabeca">
          <h2 className="cx-card-titulo" id="af-entregas">
            Últimas entregas
          </h2>
          <p className="cx-card-sub">{entregas.length ? `As ${entregas.length} mais recentes (guardamos 50).` : "Nada enviado ainda. Salve a URL e toque em Enviar teste."}</p>
        </div>
        {entregas.length > 0 ? (
          <div className="cx-tabela-caixa af-tabela-caixa">
            <table className="af-tabela af-tabela--log">
              <thead>
                <tr>
                  <th scope="col">Quando</th>
                  <th scope="col">Evento</th>
                  <th scope="col">Situação</th>
                  <th scope="col">HTTP</th>
                  <th scope="col">Tentativas</th>
                  <th scope="col">Detalhe</th>
                </tr>
              </thead>
              <tbody>
                {entregas.map((e) => {
                  const st = ESTADO[e.status] ?? ESTADO.FALHOU;
                  return (
                    <tr key={e.id}>
                      <th scope="row">{quando(e.criadoEm)}</th>
                      <td>{e.evento}</td>
                      <td>
                        <span className="af-situacao" data-situacao={st.tom}>
                          {st.rotulo}
                        </span>
                      </td>
                      <td>{e.respostaStatus ?? "—"}</td>
                      <td>{e.tentativas}/3</td>
                      <td className="af-log-erro">{e.erro ?? (e.entregueEm ? `ok às ${quando(e.entregueEm).split(" ")[1] ?? ""}` : "—")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <section className="cx-secao entra" aria-labelledby="af-perfil">
        <div className="cx-secao-cabeca">
          <h2 className="cx-card-titulo" id="af-perfil">
            Perfil e acesso
          </h2>
        </div>
        <div className="af-legado">
          <PerfilEAcesso perfilUsuario={perfilUsuario} />
        </div>
      </section>
    </>
  );
}
