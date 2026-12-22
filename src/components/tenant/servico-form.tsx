"use client";

import {
  criarServico,
  desfazerCombo,
  editarServico,
  type ServicoActionState,
} from "@/actions/tenant/servicos";
import { ServicoCardPreview } from "@/components/tenant/servico-card-preview";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import {
  formatarMoedaDigitando,
  moedaDigitosParaNumero,
  numeroParaMoedaDigitos,
} from "@/lib/currency-input";
import { cn } from "@/lib/cn";
import { Switch } from "@/components/ui/switch";
import { formatarMoeda } from "@/lib/format";
import type { ComboPrefillData } from "@/lib/combo-servico";
import {
  DURACOES_RAPIDAS,
  iconsDoSegmento,
  type ServicoIconSlug,
} from "@/lib/servico-icons";
import { segmentAssets } from "@/lib/segment-assets";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { resolveTenantHref } from "@/lib/tenant-href";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Check, Minus, Plus } from "lucide-react";
import { useActionState, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";

const initialState: ServicoActionState = {
  success: false,
  message: "",
};

function isComboCategoria(categoria: string | null | undefined): boolean {
  return categoria?.trim().toLowerCase() === "combo";
}

type ServicoCatalogoOption = {
  id: string;
  nome: string;
  categoria: string | null;
  preco: string;
  duracaoMinutos: number;
};

type ServicoFormProps = {
  tenantSlug: string;
  basePath: string;
  mode: "create" | "edit";
  servico?: {
    id: string;
    nome: string;
    descricao: string | null;
    categoria: string | null;
    iconeSlug: string | null;
    imagemUrl: string | null;
    duracaoMinutos: number;
    preco: string;
    comissaoFixaPlano: string | null;
    ativo: boolean;
    capacidadePorHorario?: number;
    tipo?: "PADRAO" | "HOSPEDAGEM" | "CRECHE";
    servicosVinculados?: ServicoCatalogoOption[];
  };
  prefillCombo?: ComboPrefillData;
  servicosCatalogo?: ServicoCatalogoOption[];
  nicho?: string | null;
  subSegmento?: string | null;
  /** Pet shop com Passeios em grupo ligado: campo "pets por horário". */
  mostrarCapacidade?: boolean;
  /** Pet shop com Hospedagem ligada: tipo do serviço (diária, creche). */
  mostrarTipoEstadia?: boolean;
};

const TIPOS_SERVICO = [
  { valor: "PADRAO", rotulo: "Horário na agenda", ajuda: "Banho, tosa, passeio" },
  { valor: "HOSPEDAGEM", rotulo: "Hospedagem", ajuda: "Preço por noite, com check-in e check-out" },
  { valor: "CRECHE", rotulo: "Creche", ajuda: "Preço por dia, vagas por dia" },
] as const;

const Rotulo = ({ htmlFor, children, opcional }: { htmlFor?: string; children: ReactNode; opcional?: boolean }) => {
  const Tag = htmlFor ? "label" : "p";
  return (
    <Tag htmlFor={htmlFor} className="mb-3 block text-[15px] font-medium">
      {children}
      {opcional ? <span className="ml-1.5 font-normal text-aco">opcional</span> : null}
    </Tag>
  );
};

const Erro = ({ texto }: { texto?: string }) => (texto ? <p role="alert" className="mt-2 text-[15px] text-status-cancelado">{texto}</p> : null);

/** Número grande no meio do cartão, digitado direto nele. */
const NUMERO_GRANDE =
  "busca-lisa numero-grande min-w-0 bg-transparent text-center leading-none tracking-[-0.055em] tabular-nums outline-none placeholder:text-aco/50";

export function ServicoForm({
  tenantSlug,
  basePath,
  mode,
  servico,
  prefillCombo,
  servicosCatalogo = [],
  nicho,
  subSegmento,
  mostrarCapacidade = false,
  mostrarTipoEstadia = false,
}: ServicoFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDesfazendo, startDesfazer] = useTransition();
  const assets = segmentAssets(nicho, subSegmento);
  const vocab = vocabDe(nicho, subSegmento);
  const iconesDisponiveis = iconsDoSegmento(
    assets.serviceIcons,
    servico?.iconeSlug,
  );
  const categoriasPadrao = assets.serviceCategories;
  const action =
    mode === "create"
      ? criarServico.bind(null, tenantSlug)
      : editarServico.bind(null, tenantSlug);
  const [state, formAction, isPending] = useActionState(action, initialState);
  const listPath = resolveTenantHref(basePath, "/catalogo?tab=servicos");

  // Vindo da busca ("Editar Corte · R$ 40"): abre já no campo preço.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("campo") !== "preco") return;
    const campo = document.getElementById("precoDisplay") as HTMLInputElement | null;
    if (!campo) return;
    campo.scrollIntoView({ block: "center" });
    campo.focus();
    campo.select();
  }, []);

  const [nome, setNome] = useState(
    servico?.nome ?? prefillCombo?.nome ?? "",
  );
  const [descricao, setDescricao] = useState(servico?.descricao ?? "");
  const [categoria, setCategoria] = useState(
    servico?.categoria ?? prefillCombo?.categoria ?? "",
  );
  const [categoriaCustom, setCategoriaCustom] = useState(() => {
    if (
      servico?.categoria &&
      !categoriasPadrao.includes(servico.categoria)
    ) {
      return servico.categoria;
    }
    return "";
  });
  const [iconeSlug, setIconeSlug] = useState<ServicoIconSlug | "">(
    (servico?.iconeSlug as ServicoIconSlug) ??
      (assets.serviceIcons[0]?.slug as ServicoIconSlug | undefined) ??
      "tesoura",
  );
  const [previewImagem, setPreviewImagem] = useState<string | null>(
    servico?.imagemUrl ?? null,
  );
  const [usarFoto, setUsarFoto] = useState(Boolean(servico?.imagemUrl));
  const [removerImagem, setRemoverImagem] = useState(false);
  const [capacidade, setCapacidade] = useState(servico?.capacidadePorHorario ?? 1);
  const [tipo, setTipo] = useState(servico?.tipo ?? "PADRAO");
  const estadia = tipo !== "PADRAO";
  const [duracaoMinutos, setDuracaoMinutos] = useState(
    servico?.duracaoMinutos ?? prefillCombo?.duracaoMinutos ?? 30,
  );
  const [precoDigitos, setPrecoDigitos] = useState(() =>
    numeroParaMoedaDigitos(
      servico?.preco ?? String(prefillCombo?.preco ?? "0"),
    ),
  );
  const [comissaoFixaPlanoDigitos, setComissaoFixaPlanoDigitos] = useState(() =>
    servico?.comissaoFixaPlano
      ? numeroParaMoedaDigitos(servico.comissaoFixaPlano)
      : "",
  );
  const [ativo, setAtivo] = useState(servico?.ativo ?? true);
  const [servicosVinculados, setServicosVinculados] = useState<string[]>(() => {
    if (servico?.servicosVinculados?.length) {
      return servico.servicosVinculados.map((s) => s.id);
    }
    if (prefillCombo?.servicosVinculados.length) {
      return prefillCombo.servicosVinculados.map((s) => s.id);
    }
    return [];
  });

  const categoriaFinal =
    categoria === "__outro__" ? categoriaCustom.trim() : categoria;
  const precoNumero = moedaDigitosParaNumero(precoDigitos);
  const comissaoFixaPlanoNumero = comissaoFixaPlanoDigitos
    ? moedaDigitosParaNumero(comissaoFixaPlanoDigitos)
    : "";
  const imagemPreview = usarFoto ? previewImagem : null;
  const iconePreview = usarFoto ? null : iconeSlug || null;
  const isCombo = isComboCategoria(categoriaFinal);
  const servicosVinculadosDetalhes = servicosVinculados
    .map((id) => {
      const doCatalogo = servicosCatalogo.find((s) => s.id === id);
      if (doCatalogo) return doCatalogo;
      const doServico = servico?.servicosVinculados?.find((s) => s.id === id);
      if (doServico) return doServico;
      const doPrefill = prefillCombo?.servicosVinculados.find((s) => s.id === id);
      if (doPrefill) {
        return {
          id: doPrefill.id,
          nome: doPrefill.nome,
          categoria: null,
          preco: String(doPrefill.preco),
          duracaoMinutos: doPrefill.duracaoMinutos,
        };
      }
      return null;
    })
    .filter(Boolean) as ServicoCatalogoOption[];
  const servicosDisponiveis = servicosCatalogo.filter(
    (s) =>
      s.id !== servico?.id &&
      !isComboCategoria(s.categoria) &&
      !servicosVinculados.includes(s.id),
  );
  const somaCombo = servicosVinculadosDetalhes.reduce((t, x) => t + Number(x.preco), 0);
  const catalogoBaseCombo = servicosCatalogo.filter(
    (s) => s.id !== servico?.id && !isComboCategoria(s.categoria),
  );
  const comboSemServicosBase =
    isCombo &&
    catalogoBaseCombo.length === 0 &&
    servicosVinculados.length === 0;

  function handleDesfazerCombo() {
    if (!servico?.id) return;

    const confirmar = window.confirm(
      "Desfazer este combo? Os serviços originais permanecem no catálogo e o registro do combo será removido.",
    );
    if (!confirmar) return;

    startDesfazer(async () => {
      const resultado = await desfazerCombo(tenantSlug, servico.id);
      if (resultado.success) {
        toast.success(resultado.message);
        router.push(listPath);
        return;
      }
      toast.error(resultado.message);
    });
  }

  function toggleServicoVinculado(servicoId: string) {
    setServicosVinculados((atual) =>
      atual.includes(servicoId)
        ? atual.filter((id) => id !== servicoId)
        : [...atual, servicoId],
    );
  }

  useEffect(() => {
    if (!state.message) {
      return;
    }

    if (state.success) {
      toast.success(state.message);
      router.push(listPath);
      return;
    }

    toast.error(state.message);
  }, [state, router, listPath]);

  useEffect(() => {
    return () => {
      if (previewImagem?.startsWith("blob:")) {
        URL.revokeObjectURL(previewImagem);
      }
    };
  }, [previewImagem]);

  function handleImagemChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    setUsarFoto(true);
    setRemoverImagem(false);
    setIconeSlug("");

    if (previewImagem?.startsWith("blob:")) {
      URL.revokeObjectURL(previewImagem);
    }

    setPreviewImagem(URL.createObjectURL(file));
  }

  function handleSelecionarIcone(slug: ServicoIconSlug) {
    setUsarFoto(false);
    setRemoverImagem(true);
    setIconeSlug(slug);

    if (previewImagem?.startsWith("blob:")) {
      URL.revokeObjectURL(previewImagem);
    }

    setPreviewImagem(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleRemoverFoto() {
    setUsarFoto(false);
    setRemoverImagem(true);
    setIconeSlug(
      (iconesDisponiveis[0]?.slug as ServicoIconSlug) ?? "tesoura",
    );

    if (previewImagem?.startsWith("blob:")) {
      URL.revokeObjectURL(previewImagem);
    }

    setPreviewImagem(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handlePrecoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const digits = event.target.value.replace(/\D/g, "");
    setPrecoDigitos(digits);
  }

  function handleComissaoFixaPlanoChange(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const digits = event.target.value.replace(/\D/g, "");
    setComissaoFixaPlanoDigitos(digits);
  }

  return (
    <form action={formAction}>
      {mode === "edit" && servico ? (
        <input type="hidden" name="id" value={servico.id} />
      ) : null}
      <input type="hidden" name="categoria" value={categoriaFinal} />
      <input
        type="hidden"
        name="iconeSlug"
        value={usarFoto ? "" : iconeSlug}
      />
      <input type="hidden" name="preco" value={precoNumero} />
      <input
        type="hidden"
        name="comissaoFixaPlano"
        value={comissaoFixaPlanoNumero}
      />
      <input type="hidden" name="duracaoMinutos" value={duracaoMinutos} />
      {mostrarCapacidade && !estadia ? (
        <input type="hidden" name="capacidadePorHorario" value={capacidade} />
      ) : null}
      {mostrarTipoEstadia ? <input type="hidden" name="tipo" value={tipo} /> : null}
      <input
        type="hidden"
        name="servicosVinculados"
        value={isCombo ? servicosVinculados.join(",") : ""}
      />
      {removerImagem ? (
        <input type="hidden" name="removerImagem" value="on" />
      ) : null}
      {ativo ? <input type="hidden" name="ativo" value="on" /> : null}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-4">
          {prefillCombo ? (
            <p className="cartao px-6 py-4 text-center text-[15px]">
              Combo sugerido, com {prefillCombo.descontoPercentual}% de desconto já no preço. Confira antes de salvar.
            </p>
          ) : null}

          <section className="cartao p-6 sm:p-8">
            <label htmlFor="nome" className="sr-only">
              Nome do serviço
            </label>
            <input
              id="nome"
              name="nome"
              type="text"
              required
              autoFocus={mode === "create" && !prefillCombo}
              value={nome}
              onChange={(event) => setNome(event.target.value)}
              placeholder="Nome do serviço"
              className="busca-lisa nome-grande w-full min-w-0 bg-transparent text-center leading-tight tracking-[-0.045em] outline-none placeholder:text-aco/50"
            />
            <div className="text-center">
              <Erro texto={state.fieldErrors?.nome?.[0]} />
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-2" role="group" aria-label="Categoria">
              {[...categoriasPadrao, "__outro__"].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={categoria === cat}
                  onClick={() => {
                    setCategoria(cat);
                    if (cat !== "__outro__") setCategoriaCustom("");
                  }}
                  className="escolha"
                >
                  {cat === "__outro__" ? "Outra" : cat}
                </button>
              ))}
            </div>
            {categoria === "__outro__" ? (
              <input
                type="text"
                value={categoriaCustom}
                onChange={(event) => setCategoriaCustom(event.target.value)}
                placeholder="Nome da categoria"
                aria-label="Nome da categoria"
                maxLength={50}
                className={cn("mx-auto mt-4 max-w-sm", PANEL_INPUT_CLASS)}
              />
            ) : null}
            <div className="text-center">
              <Erro texto={state.fieldErrors?.categoria?.[0]} />
            </div>
          </section>

          {mostrarTipoEstadia ? (
            <section className="cartao p-6 sm:p-7">
              <Rotulo>Como funciona</Rotulo>
              <div className="grid gap-2 sm:grid-cols-3">
                {TIPOS_SERVICO.map((t) => (
                  <button key={t.valor} type="button" onClick={() => setTipo(t.valor)} aria-pressed={tipo === t.valor} className="escolha-bloco px-4 text-center">
                    <span className="font-medium">{t.rotulo}</span>
                    <span className="text-sm opacity-75">{t.ajuda}</span>
                  </button>
                ))}
              </div>
              {estadia ? (
                <p className="mt-4 text-[15px] text-aco">
                  {tipo === "HOSPEDAGEM"
                    ? "O tutor escolhe check-in e check-out; o total é o preço da diária vezes as noites e os pets. As vagas por noite ficam em Configurações."
                    : "O tutor escolhe o dia; o total é o preço vezes os pets. As vagas por dia ficam em Configurações."}
                </p>
              ) : null}
            </section>
          ) : null}

          {isCombo ? (
            <section className="cartao p-6 sm:p-7">
              <Rotulo>O que entra no combo</Rotulo>
              {comboSemServicosBase ? (
                <>
                  <p className="text-[15px] text-aco">Cadastre os serviços separados primeiro. O combo junta os que já existem.</p>
                  <Link href={resolveTenantHref(basePath, "/catalogo/servicos/novo")} className="btn-tinta mt-4">
                    Cadastrar serviço
                  </Link>
                </>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {[...servicosVinculadosDetalhes, ...servicosDisponiveis].map((item) => {
                    const dentro = servicosVinculados.includes(item.id);
                    return (
                      <button key={item.id} type="button" aria-pressed={dentro} onClick={() => toggleServicoVinculado(item.id)} className="escolha">
                        {dentro ? <Check className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
                        {item.nome}
                        <span className="opacity-70">R$ {formatarMoedaDigitando(numeroParaMoedaDigitos(item.preco))}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {servicosVinculadosDetalhes.length > 1 ? (
                <p className="mt-4 text-[15px] text-aco">
                  Separados dão {formatarMoeda(somaCombo)} e {servicosVinculadosDetalhes.reduce((t, x) => t + x.duracaoMinutos, 0)} min.
                  {precoNumero > 0 && precoNumero < somaCombo ? ` Quem leva o combo economiza ${formatarMoeda(somaCombo - precoNumero)}.` : ""}
                </p>
              ) : null}
              <Erro texto={state.fieldErrors?.servicosVinculados?.[0]} />
            </section>
          ) : null}

          <div className={cn("grid gap-4", !estadia && "md:grid-cols-2")}>
            <section className="cartao flex flex-col p-6 text-center sm:p-7">
              <label htmlFor="precoDisplay" className="text-[15px] text-aco">
                {tipo === "HOSPEDAGEM" ? "Preço da diária, por pet" : tipo === "CRECHE" ? "Preço por dia, por pet" : "Preço"}
              </label>
              <div className="my-auto flex items-baseline justify-center gap-2 py-6">
                <span className="text-3xl tracking-[-0.03em] text-aco" aria-hidden>
                  R$
                </span>
                <input
                  id="precoDisplay"
                  type="text"
                  inputMode="numeric"
                  value={formatarMoedaDigitando(precoDigitos)}
                  onChange={handlePrecoChange}
                  placeholder="0,00"
                  className={NUMERO_GRANDE}
                  style={{ width: `${Math.max(4, formatarMoedaDigitando(precoDigitos).length) * 0.62}em` }}
                />
              </div>
              {mode === "edit" ? <p className="text-sm text-aco">Quem já marcou continua com o preço antigo.</p> : null}
              <Erro texto={state.fieldErrors?.preco?.[0]} />
            </section>

            <section className={cn("cartao flex flex-col p-6 text-center sm:p-7", estadia && "hidden")}>
              <label htmlFor="duracaoManual" className="text-[15px] text-aco">
                Duração
              </label>
              <div className="my-auto flex items-center justify-center gap-3 py-6">
                <button type="button" aria-label="Menos 5 minutos" onClick={() => setDuracaoMinutos((m) => Math.max(5, m - 5))} className="btn-suave grid size-11 shrink-0 place-items-center !p-0">
                  <Minus className="size-4" aria-hidden />
                </button>
                <span className="flex items-baseline gap-1.5">
                  <input
                    id="duracaoManual"
                    type="number"
                    min={5}
                    max={480}
                    value={duracaoMinutos || ""}
                    onChange={(event) => setDuracaoMinutos(Number(event.target.value) || 0)}
                    className={cn(NUMERO_GRANDE, "w-[1.9em] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none")}
                  />
                  <span className="text-2xl text-aco" aria-hidden>
                    min
                  </span>
                </span>
                <button type="button" aria-label="Mais 5 minutos" onClick={() => setDuracaoMinutos((m) => Math.min(480, m + 5))} className="btn-suave grid size-11 shrink-0 place-items-center !p-0">
                  <Plus className="size-4" aria-hidden />
                </button>
              </div>
              <div className="flex flex-wrap justify-center gap-1.5">
                {DURACOES_RAPIDAS.map((minutos) => (
                  <button key={minutos} type="button" onClick={() => setDuracaoMinutos(minutos)} aria-pressed={duracaoMinutos === minutos} aria-label={`${minutos} minutos`} className="escolha !px-3.5">
                    {minutos}
                  </button>
                ))}
              </div>
              <Erro texto={state.fieldErrors?.duracaoMinutos?.[0]} />
            </section>
          </div>

          <section className="cartao p-6 sm:p-7">
            <Rotulo>Imagem</Rotulo>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-6">
              <button
                type="button"
                aria-pressed={usarFoto}
                onClick={() => fileInputRef.current?.click()}
                className="escolha-bloco relative overflow-hidden"
              >
                {usarFoto && previewImagem ? (
                  <Image src={previewImagem} alt="" fill sizes="160px" className="object-cover" unoptimized={previewImagem.startsWith("blob:")} />
                ) : (
                  <Camera className="size-6" strokeWidth={1.6} aria-hidden />
                )}
                <span className={cn(usarFoto && previewImagem && "sr-only")}>{usarFoto && previewImagem ? "Trocar foto" : "Sua foto"}</span>
              </button>
              {iconesDisponiveis.map((icon) => (
                <button
                  key={icon.slug}
                  type="button"
                  onClick={() => handleSelecionarIcone(icon.slug)}
                  aria-pressed={!usarFoto && iconeSlug === icon.slug}
                  className="escolha-bloco"
                >
                  <span aria-hidden>{icon.svg}</span>
                  <span>{icon.label}</span>
                </button>
              ))}
            </div>
            {usarFoto && previewImagem ? (
              <button type="button" onClick={handleRemoverFoto} className="btn-suave mt-3">
                Tirar a foto
              </button>
            ) : null}
            <input ref={fileInputRef} type="file" name="imagem" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="Foto do serviço, até 5 MB" tabIndex={-1} className="sr-only" onChange={handleImagemChange} />

            <div className="mt-7">
              <Rotulo htmlFor="descricao" opcional>
                Descrição
              </Rotulo>
              <textarea
                id="descricao"
                name="descricao"
                value={descricao}
                onChange={(event) => setDescricao(event.target.value)}
                maxLength={150}
                rows={2}
                placeholder={assets.placeholders.serviceDesc}
                className={cn("servico-text-wrap resize-y overflow-x-hidden", PANEL_INPUT_CLASS)}
              />
              <Erro texto={state.fieldErrors?.descricao?.[0]} />
            </div>
          </section>

          <section className="cartao p-6 sm:p-7">
            {mostrarCapacidade && !estadia ? (
              <div className="mb-7">
                <Rotulo htmlFor="capacidadeManual">Pets no mesmo horário</Rotulo>
                <input
                  id="capacidadeManual"
                  type="number"
                  min={1}
                  max={30}
                  value={capacidade}
                  onChange={(event) => setCapacidade(Number(event.target.value) || 1)}
                  className={cn("max-w-[160px]", PANEL_INPUT_CLASS)}
                />
                <p className="mt-2 text-sm text-aco">Passeio em grupo aceita vários. Deixe 1 pra atender um por vez.</p>
                <Erro texto={state.fieldErrors?.capacidadePorHorario?.[0]} />
              </div>
            ) : null}
            <div className="grid gap-x-8 gap-y-7 md:grid-cols-2">
              <div>
                <Rotulo htmlFor="comissaoFixaPlanoDisplay" opcional>
                  Comissão quando o clube paga
                </Rotulo>
                <div className="relative">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[15px] text-aco">R$</span>
                  <input
                    id="comissaoFixaPlanoDisplay"
                    type="text"
                    inputMode="numeric"
                    value={comissaoFixaPlanoDigitos ? formatarMoedaDigitando(comissaoFixaPlanoDigitos) : ""}
                    onChange={handleComissaoFixaPlanoChange}
                    placeholder="0,00"
                    className={cn(PANEL_INPUT_CLASS, "pr-4")}
                    style={{ paddingLeft: "2.75rem" }}
                  />
                </div>
                <p className="mt-2 text-sm text-aco">Quanto o profissional ganha quando o plano cobre. Vazio, não ganha nada.</p>
                <Erro texto={state.fieldErrors?.comissaoFixaPlano?.[0]} />
              </div>
              <label className="flex cursor-pointer items-center justify-between gap-4 self-start md:pt-9">
                <span>
                  <span className="block text-[15px] font-medium">Aparece pra agendar</span>
                  <span className="block text-sm text-aco">Na agenda e no seu site</span>
                </span>
                <Switch checked={ativo} onCheckedChange={setAtivo} />
              </label>
            </div>
          </section>
        </div>

        <aside className="grid min-w-0 gap-4 lg:sticky lg:top-24">
          <ServicoCardPreview
            nome={nome}
            descricao={descricao}
            categoria={categoriaFinal}
            iconeSlug={iconePreview}
            imagemUrl={imagemPreview}
            duracaoMinutos={estadia ? 0 : duracaoMinutos}
            preco={precoNumero}
            rotulo={`É assim que seus ${vocab.clientes.toLowerCase()} veem`}
          />
          <div className="grid gap-2">
            <button type="submit" disabled={isPending || comboSemServicosBase} className="btn-tinta !min-h-[52px] w-full justify-center disabled:opacity-50">
              {isPending ? "Salvando…" : mode === "create" ? (isCombo ? "Criar combo" : "Criar serviço") : "Salvar"}
            </button>
            <Link href={listPath} className="topo-pilula flex min-h-[52px] items-center justify-center text-[15px] font-medium">
              Cancelar
            </Link>
            {mode === "edit" && isCombo && servico ? (
              <button type="button" disabled={isDesfazendo || isPending} onClick={handleDesfazerCombo} className="min-h-11 text-[15px] text-status-cancelado">
                {isDesfazendo ? "Desfazendo…" : "Desfazer combo"}
              </button>
            ) : null}
          </div>
        </aside>
      </div>
    </form>
  );
}
