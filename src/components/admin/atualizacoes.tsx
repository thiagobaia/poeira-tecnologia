"use client";

import { Check, Copy, Download } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type ReactNode } from "react";

import { bonusLiberado, gerarPixBonus, ligarCompra, type PixBonus } from "@/actions/admin/atualizacoes";
import { AdminCard } from "@/components/admin/admin-page-shell";
import type { BonusLoja, Situacao, VersaoLoja } from "@/lib/atualizacoes";
import { cn } from "@/lib/cn";

/* eslint-disable @next/next/no-img-element -- fotos da loja e QR do Pix */

const foto = (caminho: string) => `/api/admin/atualizacoes/foto?f=${encodeURIComponent(caminho)}`;
const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const PRINCIPAL = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60";
const LEVE = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border bg-[var(--surface)] px-5 text-sm font-semibold text-foreground transition-colors hover:border-foreground/30 disabled:opacity-60";

const COMO = [
  ["Docker", "docker compose up -d --build"],
  ["VPS", "node subir.mjs IP-DA-VPS"],
  ["Computador", "node testar.mjs"],
] as const;

function Copiar({ texto, rotulo = "Copiar" }: { texto: string; rotulo?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      className={LEVE}
      onClick={() => void navigator.clipboard?.writeText(texto).then(() => {
        setOk(true);
        setTimeout(() => setOk(false), 1600);
      })}
    >
      {ok ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
      {ok ? "Copiado" : rotulo}
    </button>
  );
}

function Aviso({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <AdminCard static className="max-w-2xl p-6 sm:p-8">
      <h2 className="font-display text-xl font-semibold text-foreground">{titulo}</h2>
      <div className="mt-2 text-[15px] text-muted">{children}</div>
    </AdminCard>
  );
}

function LigarCompra({ recusado }: { recusado: boolean }) {
  const [link, setLink] = useState("");
  const [erro, setErro] = useState("");
  const [indo, iniciar] = useTransition();
  return (
    <Aviso titulo={recusado ? "Este acesso não vale mais" : "Ligue este sistema à sua compra"}>
      <p>Cole o link que chegou no seu e-mail quando você comprou. É uma vez só.</p>
      <form
        className="mt-5 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setErro("");
          iniciar(async () => setErro((await ligarCompra(link)).erro ?? ""));
        }}
      >
        <input
          type="url" required value={link} onChange={(e) => setLink(e.target.value)} aria-label="Link da compra" placeholder="https://" autoComplete="off"
          className="min-h-11 min-w-0 flex-[1_1_260px] border border-border bg-[var(--surface)] px-4 text-sm text-foreground"
        />
        <button type="submit" className={PRINCIPAL} disabled={indo}>{indo ? "Conferindo" : "Ligar"}</button>
      </form>
      {erro ? <p role="alert" className="mt-3 text-sm text-red-600">{erro}</p> : null}
    </Aviso>
  );
}

function Pix({ pix }: { pix: PixBonus }) {
  return (
    <div className="flex flex-wrap items-center gap-6">
      <img src={pix.qr} alt="QR code do Pix" width={176} height={176} className="rounded-xl bg-white p-2" />
      <div className="min-w-0 flex-[1_1_220px]">
        <p className="font-display text-lg font-semibold text-foreground">Pague {reais(pix.valor)} no Pix</p>
        <p className="mb-4 mt-1 text-sm text-muted" role="status">Aponte a câmera do banco ou copie o código. Caiu, esta tela libera sozinha.</p>
        <Copiar texto={pix.copia} rotulo="Copiar o código" />
      </div>
    </div>
  );
}

function Itens({ versao }: { versao: VersaoLoja }) {
  return (
    <ul className="grid gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
      {versao.itens.map((i) => (
        <li key={i.titulo}>
          {i.foto ? <img src={foto(i.foto)} alt="" width={1600} height={1000} loading="lazy" className="mb-4 aspect-[16/10] w-full rounded-2xl border border-border object-cover object-top" /> : null}
          <h3 className="text-[15px] font-semibold text-foreground">{i.titulo}</h3>
          <p className="mt-1 text-sm leading-relaxed text-muted">{i.texto}</p>
        </li>
      ))}
    </ul>
  );
}

function LinhaBonus({ b, liberado }: { b: BonusLoja; liberado: boolean }) {
  return (
    <li className="flex flex-wrap items-center gap-4 border-t border-border py-4 first:border-0">
      <img src={foto(b.figura)} alt="" width={64} height={64} loading="lazy" className="size-16 rounded-2xl object-contain p-1" style={{ background: b.cor }} />
      <div className="min-w-0 flex-[1_1_200px]">
        <h3 className="text-[15px] font-semibold text-foreground">Sistema de {b.ramo.toLowerCase()}</h3>
        <p className="text-sm text-muted">{b.descricao}</p>
      </div>
      {!b.pronto ? <span className="text-sm font-medium text-muted">Em preparo</span>
        : liberado ? <a href={`/api/admin/atualizacoes/bonus/${b.id}`} download className={LEVE}><Download size={16} aria-hidden />Baixar</a>
        : <span className="text-sm font-medium text-muted">Vem com o bônus</span>}
    </li>
  );
}

export function Atualizacoes({ situacao, versao, montar }: { situacao: Situacao; versao: string; montar: string }) {
  const router = useRouter();
  const [pix, setPix] = useState<PixBonus | null>(null);
  const [erro, setErro] = useState("");
  const [pagou, setPagou] = useState(false);
  const [gerando, iniciar] = useTransition();

  // Com o Pix na tela, confere sozinha. Sem Pix, não pergunta nada.
  useEffect(() => {
    if (!pix) return;
    const t = setInterval(() => {
      void bonusLiberado().then((ok) => {
        if (!ok) return;
        setPix(null);
        setPagou(true);
        router.refresh();
      }).catch(() => {});
    }, 5000);
    return () => clearInterval(t);
  }, [pix, router]);

  if (situacao.tipo === "sem-acesso" || situacao.tipo === "recusado") return <LigarCompra recusado={situacao.tipo === "recusado"} />;
  if (situacao.tipo === "fora") {
    return (
      <Aviso titulo="A loja não respondeu agora">
        <p>O seu sistema continua funcionando normalmente. Só esta tela depende da loja.</p>
        <button type="button" className={cn(LEVE, "mt-5")} onClick={() => router.refresh()}>Tentar de novo</button>
      </Aviso>
    );
  }

  const { loja } = situacao;
  const posicao = loja.versoes.findIndex((v) => v.id === versao);
  const novas = posicao > 0 ? loja.versoes.slice(0, posicao) : [];
  const ultima = loja.versoes[0];
  const antigas = loja.versoes.slice(1);
  const saiu = novas.length > 0;
  const capa = ultima?.itens.find((i) => i.foto)?.foto;
  const comprar = () => iniciar(async () => {
    setErro("");
    const r = await gerarPixBonus();
    if ("pix" in r) setPix(r.pix);
    else setErro(r.erro);
  });

  return (
    <div className="grid gap-10">
      {ultima ? (
        <AdminCard static className={cn("grid overflow-hidden", capa && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]")}>
          <div className="flex flex-col items-start justify-center gap-4 p-6 sm:p-9">
            <p role="status" className={cn("text-sm font-semibold", pagou || !saiu ? "text-emerald-700" : "text-foreground")}>
              {pagou ? "Pagamento confirmado. Está tudo liberado." : saiu ? "Saiu uma versão nova" : "Você está na versão mais nova"}
            </p>
            <div>
              <h2 className="font-display text-2xl font-semibold leading-tight tracking-tight text-foreground sm:text-[28px]">{ultima.titulo}</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{ultima.resumo}</p>
            </div>
            {saiu && loja.liberado ? (
              <a href={montar} target="_blank" rel="noreferrer" className={PRINCIPAL}><Download size={16} aria-hidden />Baixar a versão nova</a>
            ) : saiu ? (
              <a href="#bonus" className={PRINCIPAL}>Liberar com o bônus</a>
            ) : null}
          </div>
          {capa ? <img src={foto(capa)} alt="" width={1600} height={1000} className="hidden h-full w-full object-cover object-top lg:block" /> : null}
        </AdminCard>
      ) : null}

      {saiu && loja.liberado ? (
        <section aria-labelledby="como">
          <h2 id="como" className="font-display text-xl font-semibold text-foreground">Como atualizar</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            O download abre com a sua marca preenchida. Se você usa logo ou fotos próprias, envie de novo lá. Depois, descompacte por cima da pasta que você já usa e rode o mesmo comando da instalação. O seu .env e o banco ficam.
          </p>
          <ul className="mt-4 grid gap-3 md:grid-cols-3">
            {COMO.map(([onde, cmd]) => (
              <li key={onde}>
                <AdminCard static className="p-5">
                  <h3 className="text-sm font-semibold text-foreground">{onde}</h3>
                  <code className="my-3 block overflow-x-auto whitespace-nowrap text-[13px] text-muted">{cmd}</code>
                  <Copiar texto={cmd} />
                </AdminCard>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {ultima ? (
        <section aria-labelledby="mudou">
          <h2 id="mudou" className="mb-5 font-display text-xl font-semibold text-foreground">O que mudou</h2>
          <Itens versao={ultima} />
        </section>
      ) : null}

      <section id="bonus" aria-labelledby="bonus-titulo" className="scroll-mt-6">
        <h2 id="bonus-titulo" className="font-display text-xl font-semibold text-foreground">Bônus</h2>
        <p className="mb-4 mt-1 text-sm text-muted">
          {loja.liberado ? "Incluso na sua compra. O que sair novo aparece aqui." : "As versões novas e todos os próximos sistemas, com um pagamento só."}
        </p>
        <AdminCard static className="px-6 py-2">
          <ul>{loja.bonus.map((b) => <LinhaBonus key={b.id} b={b} liberado={loja.liberado} />)}</ul>
          {loja.liberado ? null : (
            <div className="border-t border-border py-5">
              {pix ? <Pix pix={pix} /> : (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <p><span className="font-display text-xl font-semibold text-foreground">{reais(loja.preco)}</span> <span className="text-sm text-muted">uma vez, no Pix</span></p>
                  <button type="button" className={PRINCIPAL} disabled={gerando} onClick={comprar}>{gerando ? "Gerando o Pix" : "Comprar o bônus"}</button>
                </div>
              )}
              {erro ? <p role="alert" className="mt-3 text-sm text-red-600">{erro}</p> : null}
            </div>
          )}
        </AdminCard>
      </section>

      {antigas.length ? (
        <section aria-labelledby="antes">
          <h2 id="antes" className="mb-3 font-display text-xl font-semibold text-foreground">Versões anteriores</h2>
          {antigas.map((v) => (
            <details key={v.id} className="group border-t border-border">
              <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 text-[15px] font-medium text-foreground">
                {v.titulo}<span className="shrink-0 text-sm font-normal text-muted">{v.data}</span>
              </summary>
              <div className="pb-8 pt-3"><Itens versao={v} /></div>
            </details>
          ))}
        </section>
      ) : null}
    </div>
  );
}
