"use client";

import {
  excluirArtigo,
  salvarArtigo,
  type SalvarArtigoInput,
} from "@/actions/admin/artigos";
import {
  ArtigoRichEditor,
  enviarImagemArtigo,
} from "@/components/admin/artigo-rich-editor";
import { AdminCard } from "@/components/admin/admin-page-shell";
import {
  PANEL_INPUT_CLASS,
  PANEL_SELECT_CLASS,
  PANEL_TEXTAREA_CLASS,
} from "@/components/ui/panel-input";
import {
  ARTIGO_CONTEUDO_MIN,
  ARTIGO_RESUMO_MAX,
  ARTIGO_RESUMO_MIN,
  CATEGORIAS_ARTIGO,
  CATEGORIA_ARTIGO_LABEL,
  SLUG_ARTIGO_REGEX,
  STATUS_ARTIGO,
  STATUS_ARTIGO_LABEL,
  TITULO_COM_DATA_REGEX,
  isCategoriaArtigo,
  slugificarArtigo,
  textoDeHtml,
  type CategoriaArtigoValue,
  type StatusArtigoValue,
} from "@/lib/artigos";
import { cn } from "@/lib/cn";
import {
  Check,
  Clock,
  ExternalLink,
  ImagePlus,
  Loader2,
  Lock,
  Trash2,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";

export type ArtigoEditorDados = {
  id: string;
  titulo: string;
  slug: string;
  slugTravado: boolean;
  resumo: string;
  conteudo: string;
  imagemCapa: string | null;
  imagemCapaAlt: string | null;
  categoria: CategoriaArtigoValue;
  tags: string[];
  status: StatusArtigoValue;
  agendadoPara: string | null;
};

type Acao = "rascunho" | "publicar";

/** ISO → valor de <input type="datetime-local"> no fuso do navegador. */
function isoParaInputLocal(iso: string | null): string {
  if (!iso) return "";
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${data.getFullYear()}-${pad(data.getMonth() + 1)}-${pad(data.getDate())}T${pad(data.getHours())}:${pad(data.getMinutes())}`;
}

export function ArtigoEditor({ artigo }: { artigo?: ArtigoEditorDados }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [acaoPendente, setAcaoPendente] = useState<Acao | null>(null);

  const [id, setId] = useState(artigo?.id);
  const [titulo, setTitulo] = useState(artigo?.titulo ?? "");
  const [slug, setSlug] = useState(artigo?.slug ?? "");
  const [slugEditado, setSlugEditado] = useState(Boolean(artigo));
  const [slugTravado, setSlugTravado] = useState(artigo?.slugTravado ?? false);
  const [slugSalvo, setSlugSalvo] = useState(artigo?.slug ?? null);
  const [resumo, setResumo] = useState(artigo?.resumo ?? "");
  const [conteudo, setConteudo] = useState(artigo?.conteudo ?? "");
  const [totalCaracteres, setTotalCaracteres] = useState(
    () => textoDeHtml(artigo?.conteudo ?? "").length,
  );
  const [imagemCapa, setImagemCapa] = useState(artigo?.imagemCapa ?? null);
  const [imagemCapaAlt, setImagemCapaAlt] = useState(artigo?.imagemCapaAlt ?? "");
  const [categoria, setCategoria] = useState<CategoriaArtigoValue | "">(
    artigo?.categoria ?? "",
  );
  const [tags, setTags] = useState<string[]>(artigo?.tags ?? []);
  const [statusSalvo, setStatusSalvo] = useState<StatusArtigoValue>(
    artigo?.status ?? "RASCUNHO",
  );
  const [status, setStatus] = useState<StatusArtigoValue>(
    artigo?.status ?? "RASCUNHO",
  );
  const [agendadoPara, setAgendadoPara] = useState(() =>
    isoParaInputLocal(artigo?.agendadoPara ?? null),
  );
  const [erros, setErros] = useState<Record<string, string[]>>({});

  const tempoLeitura = Math.max(
    1,
    Math.ceil(textoDeHtml(conteudo).split(/\s+/).filter(Boolean).length / 200),
  );

  const pendencias: string[] = [];
  if (!titulo.trim()) pendencias.push("Título");
  else if (TITULO_COM_DATA_REGEX.test(titulo)) pendencias.push("Título sem ano/4 dígitos");
  if (!SLUG_ARTIGO_REGEX.test(slug)) pendencias.push("Slug válido");
  if (resumo.trim().length < ARTIGO_RESUMO_MIN || resumo.trim().length > ARTIGO_RESUMO_MAX)
    pendencias.push(`Resumo (${ARTIGO_RESUMO_MIN}–${ARTIGO_RESUMO_MAX} caracteres)`);
  if (totalCaracteres < ARTIGO_CONTEUDO_MIN)
    pendencias.push(`Conteúdo (${totalCaracteres}/${ARTIGO_CONTEUDO_MIN} caracteres)`);
  if (!categoria) pendencias.push("Categoria");
  if (!imagemCapa) pendencias.push("Imagem de capa");
  else if (!imagemCapaAlt.trim()) pendencias.push("Texto alternativo da capa");
  if (status === "AGENDADO" && !agendadoPara) pendencias.push("Data do agendamento");

  const podePublicar = pendencias.length === 0;
  const statusAlvoPublicar: StatusArtigoValue =
    status === "AGENDADO" ? "AGENDADO" : "PUBLICADO";

  const labelPublicar =
    statusAlvoPublicar === "AGENDADO"
      ? "Agendar publicação"
      : statusSalvo === "PUBLICADO"
        ? "Atualizar artigo"
        : "Publicar";

  function alterarTitulo(valor: string) {
    setTitulo(valor);
    if (!slugTravado && !slugEditado) setSlug(slugificarArtigo(valor));
  }

  function salvar(acao: Acao) {
    const statusAlvo: StatusArtigoValue =
      acao === "rascunho" ? "RASCUNHO" : statusAlvoPublicar;

    const input: SalvarArtigoInput = {
      id,
      titulo,
      slug,
      resumo,
      conteudo,
      imagemCapa,
      imagemCapaAlt: imagemCapaAlt || null,
      categoria,
      tags,
      status: statusAlvo,
      agendadoPara:
        statusAlvo === "AGENDADO" && agendadoPara
          ? new Date(agendadoPara).toISOString()
          : null,
    };

    setAcaoPendente(acao);
    startTransition(async () => {
      const result = await salvarArtigo(input);
      setAcaoPendente(null);
      setErros(result.fieldErrors ?? {});

      if (!result.success || !result.artigo) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      const salvo = result.artigo;
      setSlug(salvo.slug);
      setSlugSalvo(salvo.slug);
      setSlugTravado(salvo.slugTravado);
      setStatusSalvo(salvo.status);
      setStatus(salvo.status);

      if (!id) {
        setId(salvo.id);
        router.replace(`/admin/artigos/${salvo.id}`);
      } else {
        router.refresh();
      }
    });
  }

  function excluir() {
    if (!id) return;
    startTransition(async () => {
      const result = await excluirArtigo(id);
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      router.push("/admin/artigos");
    });
  }

  const acoes = (
    <AcoesArtigo
      labelPublicar={labelPublicar}
      podePublicar={podePublicar}
      isPending={isPending}
      acaoPendente={acaoPendente}
      publicado={statusSalvo === "PUBLICADO"}
      onSalvar={salvar}
    />
  );

  return (
    <div className="pb-28 lg:pb-0">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        {/* Coluna principal */}
        <div className="min-w-0 space-y-5">
          <AdminCard static className="space-y-4 p-4 sm:p-5">
            <div className="space-y-1.5">
              <label htmlFor="artigo-titulo" className="sr-only">
                Título
              </label>
              <input
                id="artigo-titulo"
                value={titulo}
                onChange={(event) => alterarTitulo(event.target.value)}
                placeholder="Título do artigo"
                maxLength={150}
                className="w-full bg-transparent font-display text-2xl font-bold text-foreground outline-none placeholder:text-aco/40"
              />
              <Erro mensagens={erros.titulo} />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="artigo-slug" className="block text-xs font-medium text-muted">
                Slug (URL)
              </label>
              {slugTravado ? (
                <div
                  className="flex items-center gap-2 rounded-xl bg-concreto/5 px-3 py-2.5 text-sm text-muted"
                  title="O slug não pode ser alterado após publicação"
                >
                  <Lock size={14} className="shrink-0" aria-hidden />
                  <span className="truncate">/artigos/{slug}</span>
                  <span className="sr-only">
                    O slug não pode ser alterado após publicação
                  </span>
                </div>
              ) : (
                <div className="flex items-center rounded-xl border border-concreto/12 bg-surface focus-within:border-luz-servico/50">
                  <span className="shrink-0 pl-3 text-sm text-aco/70">/artigos/</span>
                  <input
                    id="artigo-slug"
                    value={slug}
                    onChange={(event) => {
                      setSlugEditado(true);
                      setSlug(
                        event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"),
                      );
                    }}
                    onBlur={() => setSlug((atual) => slugificarArtigo(atual))}
                    placeholder="titulo-do-artigo"
                    className="min-w-0 flex-1 bg-transparent py-2.5 pr-3 text-sm text-foreground outline-none"
                  />
                </div>
              )}
              <Erro mensagens={erros.slug} />
            </div>
          </AdminCard>

          <div className="space-y-1.5">
            <ArtigoRichEditor
              conteudoInicial={artigo?.conteudo ?? ""}
              invalido={Boolean(erros.conteudo)}
              onChange={(html) => {
                setConteudo(html);
                setTotalCaracteres(textoDeHtml(html).length);
              }}
            />
            <div className="flex items-center justify-between gap-3 px-1 text-xs">
              <Erro mensagens={erros.conteudo} />
              <span
                className={cn(
                  "ml-auto shrink-0",
                  totalCaracteres < ARTIGO_CONTEUDO_MIN ? "text-aco" : "text-status-confirmado",
                )}
              >
                {totalCaracteres} / {ARTIGO_CONTEUDO_MIN}+ caracteres
              </span>
            </div>
          </div>
        </div>

        {/* Coluna lateral */}
        <aside className="space-y-4 lg:sticky lg:top-4">
          <AdminCard static className="space-y-4 p-4 sm:p-5">
            <Campo label="Status" htmlFor="artigo-status">
              <select
                id="artigo-status"
                value={status}
                onChange={(event) => setStatus(event.target.value as StatusArtigoValue)}
                className={PANEL_SELECT_CLASS}
              >
                {STATUS_ARTIGO.map((valor) => (
                  <option key={valor} value={valor}>
                    {STATUS_ARTIGO_LABEL[valor]}
                  </option>
                ))}
              </select>
              <p className="text-xs text-aco">
                Salvo como: <strong>{STATUS_ARTIGO_LABEL[statusSalvo]}</strong>
              </p>
            </Campo>

            {status === "AGENDADO" ? (
              <Campo label="Publicar em" htmlFor="artigo-agendado" erro={erros.agendadoPara}>
                <input
                  id="artigo-agendado"
                  type="datetime-local"
                  value={agendadoPara}
                  onChange={(event) => setAgendadoPara(event.target.value)}
                  suppressHydrationWarning
                  className={PANEL_INPUT_CLASS}
                />
              </Campo>
            ) : null}

            <Campo label="Categoria" htmlFor="artigo-categoria" erro={erros.categoria}>
              <select
                id="artigo-categoria"
                value={categoria}
                required
                onChange={(event) =>
                  setCategoria(isCategoriaArtigo(event.target.value) ? event.target.value : "")
                }
                className={PANEL_SELECT_CLASS}
              >
                <option value="" disabled>
                  Selecione…
                </option>
                {CATEGORIAS_ARTIGO.map((valor) => (
                  <option key={valor} value={valor}>
                    {CATEGORIA_ARTIGO_LABEL[valor]}
                  </option>
                ))}
              </select>
            </Campo>

            <CapaUpload
              url={imagemCapa}
              alt={imagemCapaAlt}
              onUrl={setImagemCapa}
              onAlt={setImagemCapaAlt}
              erroImagem={erros.imagemCapa}
              erroAlt={erros.imagemCapaAlt}
            />

            <Campo label="Resumo (meta description)" htmlFor="artigo-resumo" erro={erros.resumo}>
              <textarea
                id="artigo-resumo"
                value={resumo}
                onChange={(event) => setResumo(event.target.value)}
                maxLength={ARTIGO_RESUMO_MAX}
                rows={4}
                placeholder="Frase que aparece no Google abaixo do título."
                className={PANEL_TEXTAREA_CLASS}
              />
              <p
                className={cn(
                  "text-right text-xs",
                  resumo.trim().length >= ARTIGO_RESUMO_MIN ? "text-status-confirmado" : "text-aco",
                )}
              >
                {resumo.trim().length}/{ARTIGO_RESUMO_MAX} (mín. {ARTIGO_RESUMO_MIN})
              </p>
            </Campo>

            <TagsInput tags={tags} onChange={setTags} erro={erros.tags} />

            <div className="flex items-center gap-2 rounded-xl bg-concreto/5 px-3 py-2.5 text-sm text-muted">
              <Clock size={15} aria-hidden />
              Tempo de leitura: <strong className="text-foreground">{tempoLeitura} min</strong>
            </div>
          </AdminCard>

          <AdminCard static className="hidden space-y-3 p-4 sm:p-5 lg:block">
            {acoes}
            {!podePublicar ? <Pendencias itens={pendencias} /> : null}
          </AdminCard>

          {!podePublicar ? (
            <AdminCard static className="p-4 lg:hidden">
              <Pendencias itens={pendencias} />
            </AdminCard>
          ) : null}

          <div className="flex flex-wrap items-center gap-3 px-1">
            {id && slugSalvo ? (
              <a
                href={`/api/artigos/previa?slug=${encodeURIComponent(slugSalvo)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-luz-servico hover:underline"
              >
                <ExternalLink size={14} aria-hidden />
                Visualizar
              </a>
            ) : (
              <span className="text-xs text-aco">Salve para visualizar.</span>
            )}
            {id ? <BotaoExcluir onConfirmar={excluir} disabled={isPending} /> : null}
          </div>
        </aside>
      </div>

      {/* Barra de ações fixa no mobile */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
        {acoes}
      </div>
    </div>
  );
}

function AcoesArtigo({
  labelPublicar,
  podePublicar,
  isPending,
  acaoPendente,
  publicado,
  onSalvar,
}: {
  labelPublicar: string;
  podePublicar: boolean;
  isPending: boolean;
  acaoPendente: Acao | null;
  publicado: boolean;
  onSalvar: (acao: Acao) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
        <button
          type="button"
          onClick={() => onSalvar("publicar")}
          disabled={isPending || !podePublicar}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-luz-servico px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 lg:order-1"
        >
          {acaoPendente === "publicar" ? <Loader2 size={15} className="animate-spin" /> : null}
          {labelPublicar}
        </button>
        <button
          type="button"
          onClick={() => onSalvar("rascunho")}
          disabled={isPending}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-concreto/12 bg-surface px-4 text-sm font-medium text-foreground transition-colors hover:bg-concreto/[0.03] disabled:opacity-60 lg:order-2"
        >
          {acaoPendente === "rascunho" ? <Loader2 size={15} className="animate-spin" /> : null}
          {publicado ? "Voltar para rascunho" : "Salvar rascunho"}
        </button>
      </div>
      {publicado ? (
        <p className="hidden text-xs text-aco lg:block">
          &ldquo;Voltar para rascunho&rdquo; tira o artigo do ar.
        </p>
      ) : null}
    </div>
  );
}

function Pendencias({ itens }: { itens: string[] }) {
  return (
    <div className="text-xs text-aco">
      <p className="mb-1 font-medium text-foreground">Para publicar, falta:</p>
      <ul className="list-disc space-y-0.5 pl-4">
        {itens.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function Campo({
  label,
  htmlFor,
  erro,
  children,
}: {
  label: string;
  htmlFor: string;
  erro?: string[];
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium tracking-wide text-concreto">
        {label}
      </label>
      {children}
      <Erro mensagens={erro} />
    </div>
  );
}

function Erro({ mensagens }: { mensagens?: string[] }) {
  if (!mensagens?.length) return null;
  return <p className="text-xs text-error">{mensagens[0]}</p>;
}

function CapaUpload({
  url,
  alt,
  onUrl,
  onAlt,
  erroImagem,
  erroAlt,
}: {
  url: string | null;
  alt: string;
  onUrl: (url: string | null) => void;
  onAlt: (alt: string) => void;
  erroImagem?: string[];
  erroAlt?: string[];
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);

  async function selecionar(file: File | undefined) {
    if (!file) return;
    setEnviando(true);
    try {
      onUrl(await enviarImagemArtigo(file));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha no upload.");
    } finally {
      setEnviando(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-1.5">
      <p className="block text-sm font-medium tracking-wide text-concreto">Imagem de capa</p>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(event) => selecionar(event.target.files?.[0])}
      />
      {url ? (
        <div className="relative overflow-hidden rounded-xl border border-concreto/12">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={alt} className="aspect-video w-full object-cover" />
          <div className="absolute right-2 top-2 flex gap-1.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={enviando}
              className="rounded-lg bg-black/60 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-black/75"
            >
              {enviando ? "Enviando…" : "Trocar"}
            </button>
            <button
              type="button"
              aria-label="Remover imagem de capa"
              onClick={() => {
                onUrl(null);
                onAlt("");
              }}
              className="rounded-lg bg-black/60 p-1.5 text-white hover:bg-black/75"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={enviando}
          className={cn(
            "flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed text-sm text-aco transition-colors hover:text-foreground",
            erroImagem ? "border-error" : "border-concreto/20",
          )}
        >
          {enviando ? <Loader2 size={20} className="animate-spin" /> : <ImagePlus size={20} />}
          {enviando ? "Enviando…" : "Enviar imagem (16:9, até 5 MB)"}
        </button>
      )}
      <Erro mensagens={erroImagem} />
      {url ? (
        <>
          <label htmlFor="artigo-capa-alt" className="sr-only">
            Texto alternativo da capa
          </label>
          <input
            id="artigo-capa-alt"
            value={alt}
            onChange={(event) => onAlt(event.target.value)}
            maxLength={200}
            required
            placeholder="Descreva a imagem (obrigatório)"
            className={cn(PANEL_INPUT_CLASS, !alt.trim() && "border-amber-500/60")}
          />
          <Erro mensagens={erroAlt} />
        </>
      ) : null}
    </div>
  );
}

function TagsInput({
  tags,
  onChange,
  erro,
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
  erro?: string[];
}) {
  const [valor, setValor] = useState("");

  function adicionar() {
    const tag = valor.trim().replace(/,+$/, "").trim();
    setValor("");
    if (!tag || tags.includes(tag) || tags.length >= 15) return;
    onChange([...tags, tag.slice(0, 40)]);
  }

  return (
    <div className="space-y-1.5">
      <label htmlFor="artigo-tags" className="block text-sm font-medium tracking-wide text-concreto">
        Tags
      </label>
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-concreto/12 bg-surface p-2 focus-within:border-luz-servico/50">
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-full bg-luz-servico/10 py-0.5 pl-2.5 pr-1 text-xs font-medium text-luz-servico"
          >
            {tag}
            <button
              type="button"
              aria-label={`Remover tag ${tag}`}
              onClick={() => onChange(tags.filter((t) => t !== tag))}
              className="rounded-full p-0.5 hover:bg-luz-servico/15"
            >
              <X size={12} />
            </button>
          </span>
        ))}
        <input
          id="artigo-tags"
          value={valor}
          onChange={(event) => setValor(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              adicionar();
            } else if (event.key === "Backspace" && !valor && tags.length) {
              onChange(tags.slice(0, -1));
            }
          }}
          onBlur={adicionar}
          enterKeyHint="done"
          placeholder={tags.length ? "" : "Digite e aperte Enter"}
          className="min-w-[8rem] flex-1 bg-transparent px-1 py-1 text-sm text-foreground outline-none placeholder:text-aco/50"
        />
      </div>
      <Erro mensagens={erro} />
    </div>
  );
}

function BotaoExcluir({
  onConfirmar,
  disabled,
}: {
  onConfirmar: () => void;
  disabled: boolean;
}) {
  const [confirmando, setConfirmando] = useState(false);

  if (confirmando) {
    return (
      <span className="ml-auto inline-flex items-center gap-2 text-sm">
        <button
          type="button"
          onClick={onConfirmar}
          disabled={disabled}
          className="inline-flex items-center gap-1 font-medium text-error hover:underline"
        >
          <Check size={14} aria-hidden />
          Confirmar exclusão
        </button>
        <button
          type="button"
          onClick={() => setConfirmando(false)}
          className="text-aco hover:text-foreground"
        >
          Cancelar
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setConfirmando(true)}
      className="ml-auto inline-flex items-center gap-1.5 text-sm text-aco hover:text-error"
    >
      <Trash2 size={14} aria-hidden />
      Excluir
    </button>
  );
}
