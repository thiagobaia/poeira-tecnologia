"use client";

import HCaptcha from "@hcaptcha/react-hcaptcha";
import { ArrowUpRight, Check, ChevronDown, Copy, CreditCard, Globe, Mail, ShieldCheck, ShieldHalf, Sparkles, type LucideIcon } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";

import {
  conferirEmail, conferirProtecao, desligar, enviarEmailDeTeste, ligarAvisoPagamento, ligarCaptcha, ligarCloudflare, ligarEmail, ligarIa, ligarPagamento, type Retorno,
} from "@/actions/admin/conexoes";
import { AdminCard } from "@/components/admin/admin-page-shell";
import { cn } from "@/lib/cn";
import type { Dominio, Ligadas } from "@/lib/conexoes";

const PRINCIPAL = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50";
const LEVE = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border bg-[var(--surface)] px-5 text-sm font-semibold text-foreground transition-colors hover:border-foreground/30 disabled:opacity-50";

type Id = "pagamento" | "email" | "ia" | "captcha" | "protecao" | "cloudflare";
type Item = { id: Id; titulo: string; texto: string; Icone: LucideIcon; opcional?: boolean };
const ITENS: Item[] = [
  { id: "pagamento", titulo: "Receber dos seus clientes", texto: "Pix e cartão, direto na sua conta do Mercado Pago.", Icone: CreditCard },
  { id: "email", titulo: "Enviar e-mails", texto: "Boas-vindas, cobrança e troca de senha. O Resend tem plano grátis.", Icone: Mail },
  { id: "ia", titulo: "Inteligência artificial", texto: "Responde dúvidas e ajuda no atendimento. Você paga só o que usar.", Icone: Sparkles, opcional: true },
  { id: "captcha", titulo: "Barrar robôs no login", texto: "Um desafio do hCaptcha na entrada. É grátis.", Icone: ShieldCheck, opcional: true },
  { id: "protecao", titulo: "Proteger o site contra ataques", texto: "O Cloudflare grátis na frente da sua VPS: segura ataque e esconde o IP.", Icone: ShieldHalf, opcional: true },
  { id: "cloudflare", titulo: "Cloudflare nos domínios dos clientes", texto: "O domínio próprio já funciona sem isto. Só para quem quer o Cloudflare na frente.", Icone: Globe, opcional: true },
];

function Copiar({ texto }: { texto: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button" aria-label={`Copiar ${texto}`}
      className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-foreground hover:bg-foreground/[0.06]"
      onClick={() => void navigator.clipboard?.writeText(texto).then(() => {
        setOk(true);
        setTimeout(() => setOk(false), 1500);
      })}
    >
      {ok ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
      {ok ? "Copiado" : "Copiar"}
    </button>
  );
}

function Valor({ texto }: { texto: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2 rounded-xl bg-[var(--rebaixo)] py-1 pl-4 pr-1">
      <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap text-[13px] text-foreground [scrollbar-width:none]">{texto}</code>
      <Copiar texto={texto} />
    </span>
  );
}

function Campo({ rotulo, exemplo, valor, mudar, colar, segredo }: { rotulo: string; exemplo: string; valor: string; mudar: (v: string) => void; colar?: (v: string) => boolean; segredo?: boolean }) {
  return (
    <label className="block text-sm font-medium text-foreground">
      {rotulo}
      <input
        type={segredo ? "password" : "text"} value={valor} placeholder={exemplo} autoComplete="off" spellCheck={false}
        onChange={(e) => mudar(e.target.value)}
        onPaste={(e) => {
          if (colar?.(e.clipboardData.getData("text"))) e.preventDefault();
        }}
        className="mt-1.5 block min-h-12 w-full border border-border bg-[var(--surface)] px-4 text-[15px] font-normal text-foreground"
      />
    </label>
  );
}

function Passos({ children }: { children: ReactNode }) {
  return <ol className="list-decimal space-y-2 pl-5 text-[15px] leading-relaxed text-foreground marker:text-muted">{children}</ol>;
}

function Abrir({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[var(--accent)] underline-offset-4 hover:underline">
      {children}<ArrowUpRight size={15} aria-hidden />
    </a>
  );
}

function Recado({ r }: { r: Retorno | null }) {
  if (!r) return null;
  return <p role={r.ok ? "status" : "alert"} className={cn("text-sm font-medium", r.ok ? "text-emerald-700" : "text-red-600")}>{r.texto}</p>;
}

/** Uma chamada por vez, com o recado do resultado embaixo do botão. */
function useLigar() {
  const [r, setR] = useState<Retorno | null>(null);
  const [indo, iniciar] = useTransition();
  const ir = (f: () => Promise<Retorno>) => {
    setR(null);
    iniciar(async () => {
      try {
        setR(await f());
      } catch {
        setR({ ok: false, texto: "Não consegui falar com o sistema. Recarregue a página e tente de novo." });
      }
    });
  };
  return { r, indo, ir };
}

const TOKEN_MP = /(?:APP_USR|TEST)-\d{10,}-\d{6}-[0-9a-f]{32}-\d+/i;
const PUBLICA_MP = /(?:APP_USR|TEST)-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/i;

function Pagamento({ ligado, webhook, temWebhook, noAr }: { ligado: boolean; webhook: string; temWebhook: boolean; noAr: boolean }) {
  const [token, setToken] = useState("");
  const [publica, setPublica] = useState("");
  const [segredo, setSegredo] = useState("");
  const a = useLigar();
  const b = useLigar();
  // Colou as duas juntas, ou trocadas: cada uma acha o seu campo.
  const colar = (texto: string) => {
    const [t, p] = [texto.match(TOKEN_MP)?.[0], texto.match(PUBLICA_MP)?.[0]];
    if (t) setToken(t);
    if (p) setPublica(p);
    return Boolean(t || p);
  };
  return (
    <>
      {ligado ? null : (
        <Passos>
          <li><Abrir href="https://www.mercadopago.com.br/developers/panel/app">Abra as suas integrações</Abrir> e crie uma aplicação, se ainda não tiver.</li>
          <li>Entre nela (ele pode pedir um QR: aprove no aplicativo) e abra <b>Credenciais de produção</b>.</li>
          <li>Copie a Public Key e o Access Token e cole aqui. Pode ser em qualquer ordem.</li>
        </Passos>
      )}
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); a.ir(() => ligarPagamento(token, publica)); }}>
        <div className="grid gap-4 md:grid-cols-2">
          <Campo rotulo="Public Key" exemplo={ligado ? "Já ligada. Cole para trocar" : "APP_USR-…"} valor={publica} mudar={setPublica} colar={colar} />
          <Campo rotulo="Access Token" exemplo={ligado ? "Já ligado. Cole para trocar" : "APP_USR-…"} valor={token} mudar={setToken} colar={colar} segredo />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" className={PRINCIPAL} disabled={a.indo || (!ligado && (!token || !publica))}>{a.indo ? "Testando" : ligado && !token && !publica ? "Testar de novo" : "Testar e ligar"}</button>
          <Recado r={a.r} />
        </div>
      </form>
      {ligado ? (
        <div className="border-t border-border pt-6">
          <h3 className="text-[15px] font-semibold text-foreground">Confirmar o pagamento na hora {temWebhook ? <Check size={16} className="inline text-emerald-700" aria-label="ligado" /> : null}</h3>
          <p className="mt-1 text-sm text-muted">Sem isto o sistema também confirma, só que confere de tempos em tempos.</p>
          {temWebhook ? null : !noAr ? <p className="mt-3 text-sm text-foreground">Dá para ligar quando o sistema estiver no ar, com o seu domínio.</p> : (
            <form className="mt-4 grid gap-4" onSubmit={(e) => { e.preventDefault(); b.ir(() => ligarAvisoPagamento(segredo)); }}>
              <Passos>
                <li>Na mesma aplicação, abra <b>Webhooks</b> e clique em <b>Configurar notificações</b>.</li>
                <li>Em modo de produção, cole este endereço e marque Pagamentos e Planos e assinaturas.<div className="mt-2"><Valor texto={webhook} /></div></li>
                <li>Salve, copie a assinatura secreta e cole aqui.</li>
              </Passos>
              <Campo rotulo="Assinatura secreta" exemplo="64 letras e números" valor={segredo} mudar={setSegredo} segredo />
              <div><button type="submit" className={LEVE} disabled={b.indo || !segredo}>{b.indo ? "Salvando" : "Ligar"}</button></div>
            </form>
          )}
          <div className="mt-3"><Recado r={b.r} /></div>
        </div>
      ) : null}
    </>
  );
}

function Email({ ligado, dominioEmail }: { ligado: boolean; dominioEmail: string }) {
  const [token, setToken] = useState("");
  const a = useLigar();
  const t = useLigar();
  const d: Dominio | null | undefined = a.r?.dominio;
  return (
    <>
      {ligado ? null : (
        <Passos>
          <li><Abrir href="https://resend.com/api-keys">Abra o Resend</Abrir> e crie a sua conta grátis.</li>
          <li>Clique em <b>Create API Key</b>, deixe em <b>Full access</b> e copie.</li>
          <li>Cole aqui. {dominioEmail ? <>O domínio <b>{dominioEmail}</b> eu cadastro lá para você.</> : "O domínio eu cadastro quando o sistema estiver no ar."}</li>
        </Passos>
      )}
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); a.ir(() => ligarEmail(token)); }}>
        <Campo rotulo="Chave do Resend" exemplo={ligado ? "Já ligada. Cole para trocar" : "re_…"} valor={token} mudar={setToken} segredo />
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" className={PRINCIPAL} disabled={a.indo || (!ligado && !token)}>{a.indo ? "Testando" : ligado && !token ? "Ver o domínio" : "Testar e ligar"}</button>
          <Recado r={a.r} />
        </div>
      </form>
      {d && !d.pronto ? (
        <div className="border-t border-border pt-6">
          <h3 className="text-[15px] font-semibold text-foreground">Crie estes registros onde você comprou o domínio</h3>
          <p className="mt-1 text-sm text-muted">Registro.br, Hostinger, GoDaddy, Cloudflare. É a mesma tela em que você apontou o site.</p>
          <ul className="mt-4 grid gap-3">
            {d.registros.map((x) => (
              <li key={x.tipo + x.nome + x.valor} className="grid gap-2 md:grid-cols-[72px_minmax(0,1fr)_minmax(0,2fr)] md:items-center">
                <b className="text-sm text-foreground">{x.tipo}{x.prioridade !== undefined ? ` ${x.prioridade}` : ""}</b>
                <Valor texto={x.nome} />
                <Valor texto={x.valor} />
              </li>
            ))}
          </ul>
          <button type="button" className={cn(LEVE, "mt-4")} disabled={a.indo} onClick={() => a.ir(conferirEmail)}>{a.indo ? "Conferindo" : "Já criei, conferir"}</button>
        </div>
      ) : null}
      {d?.pronto || (ligado && !d) ? (
        <div className="flex flex-wrap items-center gap-4 border-t border-border pt-6">
          <button type="button" className={LEVE} disabled={t.indo} onClick={() => t.ir(enviarEmailDeTeste)}>{t.indo ? "Enviando" : "Mandar um e-mail de teste para mim"}</button>
          <Recado r={t.r} />
        </div>
      ) : null}
    </>
  );
}

function UmaChave({ ligado, rotulo, exemplo, ligar, children }: { ligado: boolean; rotulo: string; exemplo: string; ligar: (v: string) => Promise<Retorno>; children: ReactNode }) {
  const [token, setToken] = useState("");
  const a = useLigar();
  return (
    <>
      {ligado ? null : <Passos>{children}</Passos>}
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); a.ir(() => ligar(token)); }}>
        <Campo rotulo={rotulo} exemplo={ligado ? "Já ligada. Cole para trocar" : exemplo} valor={token} mudar={setToken} segredo />
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" className={PRINCIPAL} disabled={a.indo || !token}>{a.indo ? "Testando" : "Testar e ligar"}</button>
          <Recado r={a.r} />
        </div>
      </form>
    </>
  );
}

function Protecao({ dominio, noAr }: { dominio: string; noAr: boolean }) {
  const a = useLigar();
  if (!noAr) return <p className="text-[15px] text-foreground">Este passo é para o site no ar, no seu domínio. Volte aqui depois de subir.</p>;
  return (
    <>
      <Passos>
        <li><Abrir href="https://dash.cloudflare.com/sign-up">Crie a conta no Cloudflare</Abrir>, adicione <b>{dominio}</b> e escolha o plano <b>Free</b>.</li>
        <li>Ele mostra dois nameservers. Troque os do seu domínio por eles, onde você comprou (Registro.br, Hostinger, GoDaddy).</li>
        <li>Em <b>DNS</b>, deixe os registros <b>@</b> e <b>*</b> em <b>Com proxy</b>, a nuvem laranja.</li>
        <li>Em <b>SSL/TLS</b>, escolha <b>Completo</b> (Full). No Flexível o site entra em looping.</li>
      </Passos>
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" className={PRINCIPAL} disabled={a.indo} onClick={() => a.ir(conferirProtecao)}>{a.indo ? "Conferindo" : "Conferir se está protegido"}</button>
        <Recado r={a.r} />
      </div>
    </>
  );
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function Captcha({ ligado, noAr }: { ligado: boolean; noAr: boolean }) {
  const [site, setSite] = useState("");
  const [segredo, setSegredo] = useState("");
  const a = useLigar();
  if (!noAr) return <p className="text-[15px] text-foreground">O hCaptcha só funciona com o sistema no ar, no seu domínio. Volte aqui depois de subir.</p>;
  const pronto = UUID.test(site.trim()) && segredo.trim().length > 20;
  return (
    <>
      {ligado ? null : (
        <Passos>
          <li><Abrir href="https://dashboard.hcaptcha.com/signup">Crie a sua conta no hCaptcha</Abrir> e adicione o seu domínio em <b>Sites</b>.</li>
          <li>Copie a Site key e, em <b>Settings</b>, o Secret.</li>
          <li>Cole aqui e resolva o desafio que aparecer. É ele que confirma que está tudo certo.</li>
        </Passos>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <Campo rotulo="Site key" exemplo={ligado ? "Já ligada. Cole para trocar" : "00000000-0000-…"} valor={site} mudar={setSite} />
        <Campo rotulo="Secret" exemplo="ES_…" valor={segredo} mudar={setSegredo} segredo />
      </div>
      {pronto ? <HCaptcha key={site} sitekey={site.trim()} onVerify={(resposta) => a.ir(() => ligarCaptcha(site, segredo, resposta))} /> : null}
      {a.indo ? <p role="status" className="text-sm text-muted">Testando</p> : <Recado r={a.r} />}
    </>
  );
}

export function Conexoes({ videos, ligadas, webhook, noAr, dominio, dominioEmail }: { videos: string[]; ligadas: Ligadas; webhook: string; noAr: boolean; dominio: string; dominioEmail: string }) {
  // Abre já no primeiro que falta; depois de ligar, fica aberto para a pessoa ver o resultado.
  const [aberto, setAberto] = useState<Id | null>(() => ITENS.find((i) => !i.opcional && i.id !== "protecao" && !ligadas[i.id])?.id ?? null);
  const [tirando, iniciar] = useTransition();

  const corpo = (id: Id) => {
    if (id === "pagamento") return <Pagamento ligado={ligadas.pagamento} webhook={webhook} temWebhook={ligadas.webhook} noAr={noAr} />;
    if (id === "email") return <Email ligado={ligadas.email} dominioEmail={dominioEmail} />;
    if (id === "captcha") return <Captcha ligado={ligadas.captcha} noAr={noAr} />;
    if (id === "protecao") return <Protecao dominio={dominio} noAr={noAr} />;
    if (id === "ia") {
      return (
        <UmaChave ligado={ligadas.ia} rotulo="Chave da Anthropic" exemplo="sk-ant-…" ligar={ligarIa}>
          <li><Abrir href="https://console.anthropic.com/settings/keys">Abra o console da Anthropic</Abrir> e crie a sua conta.</li>
          <li>Coloque crédito em <b>Billing</b>. É pré-pago: acabou, para.</li>
          <li>Clique em <b>Create Key</b>, copie e cole aqui.</li>
        </UmaChave>
      );
    }
    return (
      <UmaChave ligado={ligadas.cloudflare} rotulo="Token do Cloudflare" exemplo="Cole o token" ligar={ligarCloudflare}>
        <li>No Cloudflare, abra o {dominio ? <b>{dominio}</b> : "seu domínio"} e ative <b>SSL/TLS, Custom Hostnames</b>.</li>
        <li><Abrir href="https://dash.cloudflare.com/profile/api-tokens">Crie um token</Abrir> com <b>Zone, SSL and Certificates, Edit</b> e <b>Zone, Zone, Read</b>.</li>
        <li>Cole aqui. Zona, conta e validação eu busco sozinho.</li>
      </UmaChave>
    );
  };

  return (
    <div className={cn("grid gap-3", videos.length ? "max-w-6xl" : "max-w-4xl")}>
      {ITENS.map((i) => {
        const ligado = i.id !== "protecao" && ligadas[i.id];
        const este = aberto === i.id;
        return (
          <AdminCard key={i.id} static className="overflow-hidden">
            <h2>
              <button type="button" aria-expanded={este} aria-controls={`conexao-${i.id}`} onClick={() => setAberto(este ? null : i.id)} className="flex w-full items-center gap-4 p-5 text-left sm:px-6">
                <span className={cn("grid size-11 shrink-0 place-items-center rounded-full", ligado ? "bg-emerald-600 text-white" : "bg-[var(--rebaixo)] text-foreground")}>
                  {ligado ? <Check size={20} strokeWidth={2.4} aria-hidden /> : <i.Icone size={19} aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[17px] font-semibold text-foreground">{i.titulo}</span>
                  <span className="block text-sm text-muted">{i.texto}</span>
                </span>
                <span className={cn("hidden shrink-0 text-sm font-medium sm:block", ligado ? "text-emerald-700" : "text-muted")}>{ligado ? "Ligado" : i.opcional ? "Opcional" : "Falta ligar"}</span>
                <ChevronDown size={18} aria-hidden className={cn("shrink-0 text-muted transition-transform", este && "rotate-180")} />
              </button>
            </h2>
            {este ? (
              <div id={`conexao-${i.id}`} className={cn("grid gap-6 border-t border-border p-5 sm:p-6", videos.includes(i.id) && "xl:grid-cols-[minmax(0,1fr)_minmax(0,460px)] xl:gap-x-10")}>
                <div className="grid min-w-0 content-start gap-6">{corpo(i.id)}</div>
                {videos.includes(i.id) ? <video src={`/ajuda/${i.id}.mp4`} controls muted playsInline preload="metadata" aria-label={`Vídeo: ${i.titulo}`} className="aspect-[16/10] w-full rounded-2xl border border-border bg-white" /> : null}
                {ligado ? (
                  <button type="button" disabled={tirando} className="justify-self-start text-sm text-muted underline-offset-4 hover:text-foreground hover:underline" onClick={() => iniciar(async () => void (await desligar(i.id)))}>
                    {tirando ? "Desligando" : "Desligar"}
                  </button>
                ) : null}
              </div>
            ) : null}
          </AdminCard>
        );
      })}
    </div>
  );
}
