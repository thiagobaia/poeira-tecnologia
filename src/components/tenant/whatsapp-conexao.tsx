"use client";

/**
 * Conexão do WhatsApp da unidade, com as duas opções explicadas:
 * QR Code (Baileys, igual ao WhatsApp Web) ou API oficial da Meta (Cloud API).
 * Usado dentro de Conversas (painel lateral) e em Configurações.
 */
import { Check, Copy, ExternalLink, Loader2, QrCode, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatarNumeroWhatsAppExibicao } from "@/lib/whatsapp";

type Oficial = {
  ativo: boolean;
  numero: string | null;
  nome: string | null;
  phoneNumberId: string;
  tokenUltimos4: string;
  webhookUrl: string;
  verifyToken: string;
  webhookOk: boolean;
};

export type StatusWhatsapp = {
  modo: "QR" | "OFICIAL";
  estado: "DESCONECTADO" | "AGUARDANDO_QR" | "CONECTADO";
  qrCode: string | null;
  numero: string | null;
  conectadoEm: string | null;
  oficial: Oficial | null;
};

type Opcao = "QR" | "OFICIAL";

const OPCOES: {
  id: Opcao;
  titulo: string;
  selo: string;
  resumo: string;
  bom: string[];
  cuidado: string[];
}[] = [
  {
    id: "QR",
    titulo: "QR Code",
    selo: "Mais rápido e grátis",
    resumo: "Conecta o número que você já usa, do mesmo jeito que o WhatsApp Web. Leva 1 minuto.",
    bom: [
      "Grátis, sem cadastro na Meta",
      "Usa o seu número de sempre; o app continua no celular",
      "Áudio, foto, vídeo e documento chegam na conversa",
    ],
    cuidado: [
      "Não é da Meta: mandar muita mensagem para quem não te conhece pode bloquear o número",
      "O celular precisa abrir o WhatsApp pelo menos a cada 14 dias",
    ],
  },
  {
    id: "OFICIAL",
    titulo: "API oficial da Meta",
    selo: "Mais estável, da própria Meta",
    resumo: "A conexão oficial do WhatsApp Business, direto da Meta. Não depende do celular.",
    bom: [
      "Oficial: sem risco de bloqueio por usar o sistema",
      "Não cai quando o celular desliga",
      "Áudio, foto, vídeo e documento chegam na conversa",
    ],
    cuidado: [
      "Precisa de conta no Meta Business e de um app em developers.facebook.com",
      "O número fica cadastrado na Meta (o ideal é um número só para isso)",
      "Responder até 24 horas depois da última mensagem do cliente é grátis. Depois disso, a Meta só deixa mandar modelo aprovado, cobrado por mensagem",
      "Por isso, lembretes automáticos só chegam para quem falou com você nas últimas 24 horas",
    ],
  },
];

const PASSOS_OFICIAL = [
  <>
    Em{" "}
    <a href="https://developers.facebook.com/apps" target="_blank" rel="noreferrer" className="underline">
      developers.facebook.com
    </a>
    , crie um app do tipo <strong>Empresa</strong> e adicione o produto <strong>WhatsApp</strong>.
  </>,
  <>
    Em <strong>WhatsApp → Configuração da API</strong>, adicione e verifique o seu número. Copie a{" "}
    <strong>Identificação do número de telefone</strong> (Phone Number ID).
  </>,
  <>
    No{" "}
    <a href="https://business.facebook.com/settings/system-users" target="_blank" rel="noreferrer" className="underline">
      Gerenciador de Negócios → Usuários do sistema
    </a>
    , crie um usuário <strong>Admin</strong>, dê acesso ao app e gere um token <strong>sem validade</strong> com as
    permissões <code>whatsapp_business_messaging</code> e <code>whatsapp_business_management</code>.
  </>,
  <>
    Em <strong>Configurações do app → Básico</strong>, copie a <strong>Chave secreta do aplicativo</strong>.
  </>,
  <>Cole os três abaixo e toque em <strong>Testar e conectar</strong>. Depois falta só o webhook (aparece aqui).</>,
];

const campo =
  "w-full rounded-[18px] border-0 bg-[color:var(--trilho,#f1f3f5)] px-4 py-3 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-accent";

function Copiar({ rotulo, valor }: { rotulo: string; valor: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div>
      <span className="mb-1.5 block text-sm text-aco">{rotulo}</span>
      <div className="flex items-center gap-2 rounded-full bg-surface py-1.5 pl-4 pr-1.5">
        <code className="min-w-0 flex-1 truncate text-sm">{valor}</code>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(valor).then(() => {
              setOk(true);
              setTimeout(() => setOk(false), 1500);
            });
          }}
          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium hover:bg-concreto/[0.06]"
          aria-label={`Copiar ${rotulo}`}
        >
          {ok ? <Check className="size-4 text-emerald-600" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {ok ? "Copiado" : "Copiar"}
        </button>
      </div>
    </div>
  );
}

/** Endereço e token que a pessoa cola no painel da Meta. */
function BlocoWebhook({ o }: { o: Oficial }) {
  return (
    <section className="space-y-4 rounded-[22px] bg-[color:var(--trilho,#f1f3f5)] p-5">
      <div className="flex items-start justify-between gap-3">
        <h4 className="text-[17px] font-medium tracking-[-0.015em]">Pra receber as mensagens</h4>
        <span
          className={cn(
            "shrink-0 rounded-full px-3 py-1 text-sm",
            o.webhookOk ? "bg-surface text-foreground" : "bg-[color:var(--pop,#f2b441)] text-[#1d1d1f]",
          )}
        >
          {o.webhookOk ? "Meta confirmou" : "Falta configurar"}
        </span>
      </div>
      <p className="text-sm text-aco">
        Na Meta, em <strong>WhatsApp → Configuração → Webhook</strong>, toque em Editar, cole os dois abaixo, salve e
        depois assine o campo <strong>messages</strong>. Sem isso, você manda mas não recebe.
      </p>
      <Copiar rotulo="URL de retorno de chamada" valor={o.webhookUrl} />
      <Copiar rotulo="Token de verificação" valor={o.verifyToken} />
    </section>
  );
}

export function WhatsappConexao({
  tenant,
  api: apiFixa,
  onMudou,
}: {
  tenant?: string;
  /** Outro endereço com o mesmo formato (ex.: o WhatsApp da plataforma no admin). */
  api?: string;
  /** Avisa quem está em volta (ex.: Conversas) quando conecta ou desconecta. */
  onMudou?: (conectado: boolean) => void;
}) {
  const api = apiFixa ?? `/api/tenant/whatsapp?tenant=${encodeURIComponent(tenant ?? "")}`;
  const [s, setS] = useState<StatusWhatsapp | null>(null);
  const [opcao, setOpcao] = useState<Opcao | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmarSaida, setConfirmarSaida] = useState(false);
  const [token, setToken] = useState("");
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  const aplicar = useCallback(
    (novo: StatusWhatsapp) => {
      setS((antes) => {
        // QR na tela e a sessão caiu sem conectar: avisa em vez de voltar calado.
        if (antes?.estado === "AGUARDANDO_QR" && novo.estado === "DESCONECTADO") {
          setOpcao("QR");
          setErro("O QR Code expirou ou o WhatsApp recusou a conexão. Toque em Gerar QR Code de novo.");
        }
        return novo;
      });
      onMudou?.(novo.estado === "CONECTADO");
    },
    [onMudou],
  );

  const carregar = useCallback(async () => {
    const r = await fetch(api, { cache: "no-store" }).catch(() => null);
    if (r?.ok) aplicar((await r.json()) as StatusWhatsapp);
  }, [api, aplicar]);

  useEffect(() => {
    const t = setTimeout(() => void carregar(), 0);
    return () => clearTimeout(t);
  }, [carregar]);

  // QR na tela: confere a cada 2 s até ler.
  useEffect(() => {
    if (s?.estado !== "AGUARDANDO_QR") return;
    const i = setInterval(() => void carregar(), 2000);
    return () => clearInterval(i);
  }, [s?.estado, carregar]);

  // Conectado pela API oficial e webhook ainda não confirmado: confere a cada 5 s.
  useEffect(() => {
    if (s?.modo !== "OFICIAL" || s.oficial?.webhookOk) return;
    const i = setInterval(() => void carregar(), 5000);
    return () => clearInterval(i);
  }, [s?.modo, s?.oficial?.webhookOk, carregar]);

  async function acao(corpo: Record<string, string>) {
    setOcupado(true);
    setErro(null);
    try {
      const r = await fetch(api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corpo) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        const msg = (j as { error?: string }).error ?? "Não deu certo. Tente de novo.";
        setErro(msg);
        toast.error(msg);
        return false;
      }
      aplicar(j as StatusWhatsapp);
      return true;
    } finally {
      setOcupado(false);
    }
  }

  async function conectarOficial() {
    if (await acao({ acao: "conectar_oficial", token, phoneNumberId, appSecret })) {
      setToken("");
      setAppSecret("");
      toast.success("API oficial conectada. Agora configure o webhook.");
    }
  }

  async function desconectar() {
    if (await acao({ acao: "desconectar" })) {
      setConfirmarSaida(false);
      setOpcao(null);
      toast.success("WhatsApp desconectado.");
    }
  }

  if (!s) {
    return (
      <p className="flex items-center gap-2 text-sm text-aco">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Carregando…
      </p>
    );
  }

  /* ------------------------------------------------------------ conectado */
  if (s.estado === "CONECTADO") {
    const oficial = s.modo === "OFICIAL" ? s.oficial : null;
    return (
      <div className="space-y-4">
        <div className="rounded-[22px] bg-[color:var(--trilho,#f1f3f5)] px-5 py-8 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-[#25d366] text-[#0b2b17]" aria-hidden>
            <Check className="size-7" strokeWidth={2.2} />
          </span>
          <p className="mt-4 text-2xl tracking-[-0.04em]">{s.numero ? formatarNumeroWhatsAppExibicao(s.numero) : "Número conectado"}</p>
          <p className="mt-1.5 text-[15px] text-aco">
            {oficial ? `Conectado pela Meta${oficial.nome ? ` como ${oficial.nome}` : ""}` : "Conectado pelo QR Code"}
          </p>
        </div>

        {oficial ? <BlocoWebhook o={oficial} /> : null}

        {confirmarSaida ? (
          <div className="rounded-[22px] bg-[color:var(--trilho,#f1f3f5)] p-5">
            <p className="text-[17px] font-medium tracking-[-0.015em]">Desconectar o WhatsApp?</p>
            <p className="mt-1 text-sm text-aco">
              As mensagens param de chegar e de sair até você conectar de novo.
              {oficial ? " Os dados da Meta ficam guardados para reconectar rápido." : " Para voltar, é preciso ler o QR Code de novo."}
            </p>
            <div className="mt-3 flex gap-2">
              <Button type="button" variant="destructive" disabled={ocupado} onClick={() => void desconectar()}>
                {ocupado ? "Desconectando…" : "Desconectar"}
              </Button>
              <Button type="button" variant="ghost" disabled={ocupado} onClick={() => setConfirmarSaida(false)}>
                Cancelar
              </Button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmarSaida(true)} className="mx-auto block min-h-11 px-4 text-[15px] text-aco hover:text-foreground">
            Desconectar ou trocar a forma de conexão
          </button>
        )}
      </div>
    );
  }

  /* ---------------------------------------------------------- QR na tela */
  if (s.estado === "AGUARDANDO_QR") {
    return (
      <div className="space-y-4">
        <div className="grid justify-items-center gap-5 rounded-[22px] bg-[color:var(--trilho,#f1f3f5)] px-5 py-7">
          {s.qrCode ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={s.qrCode} alt="QR Code para conectar o WhatsApp" width={256} height={256} className="size-64 rounded-[22px] bg-white p-3" />
          ) : (
            <div className="flex size-64 items-center justify-center rounded-[22px] bg-white">
              <Loader2 className="size-8 animate-spin text-neutral-500" aria-label="Gerando o QR Code" />
            </div>
          )}
          <p className="max-w-xs text-pretty text-center text-[15px]">
            No celular que vai atender, abra o WhatsApp, entre em <strong className="font-medium">Aparelhos conectados</strong>, toque em{" "}
            <strong className="font-medium">Conectar um aparelho</strong> e aponte pra cá.
          </p>
          <p className="text-center text-sm text-aco">O código troca sozinho e esta tela avisa quando conectar.</p>
        </div>
        <Button type="button" variant="secondary" className="w-full" disabled={ocupado} onClick={() => void desconectar()}>
          Cancelar
        </Button>
      </div>
    );
  }

  /* ------------------------------------------------- escolher a conexão */
  const escolhida = OPCOES.find((o) => o.id === opcao);
  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="Forma de conexão">
        {OPCOES.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => {
              setOpcao(o.id);
              setErro(null);
            }}
            aria-pressed={opcao === o.id}
            className="flex flex-col items-center rounded-[22px] bg-[color:var(--trilho,#f1f3f5)] px-4 py-7 text-center transition-colors aria-pressed:bg-foreground aria-pressed:text-[var(--background)]"
          >
            {o.id === "QR" ? <QrCode className="size-7" strokeWidth={1.5} aria-hidden /> : <ShieldCheck className="size-7" strokeWidth={1.5} aria-hidden />}
            <span className="mt-3 text-[17px] font-medium tracking-[-0.015em]">{o.titulo}</span>
            <span className="mt-1 text-pretty text-sm opacity-65">{o.selo}</span>
          </button>
        ))}
      </div>
      {!escolhida ? <p className="text-center text-[15px] text-aco">Dá pra trocar depois.</p> : null}

      {escolhida ? (
        <div className="space-y-6 pt-2">
          <p className="text-pretty text-[15px]">{escolhida.resumo}</p>
          <ul className="grid gap-2.5 text-[15px]">
            {escolhida.bom.map((t) => (
              <li key={t} className="flex gap-2.5">
                <Check className="mt-1 size-4 shrink-0" strokeWidth={2} aria-hidden /> {t}
              </li>
            ))}
          </ul>
          <div className="rounded-[22px] bg-[color:var(--trilho,#f1f3f5)] p-5">
            <h4 className="text-[15px] font-medium">Antes de escolher</h4>
            <ul className="mt-2 grid gap-2 text-sm text-aco">
              {escolhida.cuidado.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>

          {escolhida.id === "QR" ? (
            <>
              <Button type="button" className="w-full" disabled={ocupado} onClick={() => void acao({ acao: "conectar" })}>
                {ocupado ? "Gerando…" : "Gerar QR Code"}
              </Button>
              {erro ? <p className="rounded-[18px] bg-red-50 px-4 py-3 text-[15px] text-red-800" role="alert">{erro}</p> : null}
            </>
          ) : (
            <div className="space-y-4">
              <ol className="list-decimal space-y-2 pl-5 text-sm text-aco">
                {PASSOS_OFICIAL.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ol>
              <label className="block">
                <span className="mb-1.5 block text-sm text-aco">Token de acesso</span>
                <input className={campo} value={token} onChange={(e) => setToken(e.target.value)} placeholder="EAAG…" autoComplete="off" spellCheck={false} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm text-aco">Phone Number ID</span>
                <input className={campo} value={phoneNumberId} onChange={(e) => setPhoneNumberId(e.target.value)} placeholder="Ex.: 105954558954427" inputMode="numeric" autoComplete="off" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm text-aco">Chave secreta do aplicativo</span>
                <input className={campo} value={appSecret} onChange={(e) => setAppSecret(e.target.value)} placeholder="32 letras e números" autoComplete="off" spellCheck={false} />
                <span className="mt-1 block text-xs text-aco">Serve para conferir que as mensagens vêm mesmo da Meta. Fica guardada cifrada.</span>
              </label>
              <Button
                type="button"
                className="w-full"
                disabled={ocupado || token.trim().length < 20 || phoneNumberId.trim().length < 8 || appSecret.trim().length < 32}
                onClick={() => void conectarOficial()}
              >
                {ocupado ? "Testando na Meta…" : "Testar e conectar"}
              </Button>
              {erro ? <p className="rounded-[18px] bg-red-50 px-4 py-3 text-[15px] text-red-800" role="alert">{erro}</p> : null}
              <a
                href="https://developers.facebook.com/docs/whatsapp/cloud-api/get-started"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-sm underline"
              >
                Guia da Meta <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
