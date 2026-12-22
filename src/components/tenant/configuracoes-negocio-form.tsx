"use client";

import {
  AparenciaPublicaFields,
  type AparenciaItemStatus,
} from "@/components/tenant/aparencia-publica-fields";
import {
  RestaurarVisibilidadeButton,
  RestaurarVisibilidadeModal,
  VISIBILIDADE_PADRAO,
  VisibilidadePublicaFields,
} from "@/components/tenant/visibilidade-publica-fields";
import {
  FieldGroupAccordion,
  FieldGroupList,
} from "@/components/tenant/configuracoes-tabs";
import {
  salvarNegocio,
  type ConfiguracaoActionState,
} from "@/actions/tenant/configuracoes";
import { SaveFormButton } from "@/components/ui/save-form-button";
import { FormField } from "@/components/ui/form-field";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import { TextareaField } from "@/components/ui/textarea-field";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import type { PaletaSlug, TemaSlug } from "@/lib/tenant-site-themes";
import {
  LABELS_REGIME,
  LABELS_TIPO_JURIDICO,
  regimesPermitidos,
  regimeUnicoTravado,
  TIPOS_JURIDICOS,
  type Regime,
  type TipoJuridico,
} from "@/lib/fiscal/regimes";
import {
  camposDoRegime,
  regimeTemCamposFiscais,
  type CampoFiscal,
  type TipoCampoFiscal,
} from "@/lib/fiscal/campos-regime";
import { obterFormulaRegime } from "@/lib/fiscal/calculadora";
import {
  formatarMoedaDigitando,
  moedaDigitosParaNumero,
  numeroParaMoedaDigitos,
} from "@/lib/currency-input";
import { mascaraCnpj, mascaraCpf } from "@/lib/document-mask";
import {
  DEFAULT_EFEITO_FOTO_VIVA,
  DEFAULT_EFEITO_TRANSICAO,
  DEFAULT_TEMPO_TRANSICAO_SEGUNDOS,
  EFEITO_FOTO_VIVA_OPTIONS,
  EFEITO_TRANSICAO_OPTIONS,
  MAX_TEMPO_TRANSICAO_SEGUNDOS,
  MIN_TEMPO_TRANSICAO_SEGUNDOS,
  type EfeitoFotoVivaSlug,
  type EfeitoTransicaoSlug,
} from "@/lib/hero-effects";
import { FRASE_MANIFESTO_DEFAULT } from "@/lib/tenant-site-constants";
import { vocabDe } from "@/lib/nicho-vocabulario";
import previewStyles from "@/components/tenant/hero-effect-previews.module.css";

const FRASE_MANIFESTO_MAX = 60;

export function FraseManifestoField({
  defaultValue,
  error,
  placeholder = FRASE_MANIFESTO_DEFAULT,
  nicho,
}: {
  defaultValue: string | null;
  error?: string;
  placeholder?: string;
  nicho?: string | null;
}) {
  const [value, setValue] = useState(defaultValue ?? "");
  const isEstetica = nicho === "ESTETICA";

  return (
    <div className="space-y-2">
      <label
        htmlFor="fraseManifesto"
        className="block text-sm font-medium tracking-wide text-concreto"
      >
        {isEstetica ? "Subtítulo do site" : "Frase manifesto"}
      </label>
      <input
        id="fraseManifesto"
        name="fraseManifesto"
        type="text"
        maxLength={FRASE_MANIFESTO_MAX}
        placeholder={placeholder}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          error ? "fraseManifesto-error" : "fraseManifesto-hint"
        }
        className={PANEL_INPUT_CLASS}
      />
      <div className="flex items-start justify-between gap-3">
        <p
          id="fraseManifesto-hint"
          className="text-xs leading-relaxed text-aco"
        >
          {isEstetica
            ? "Aparece abaixo do nome na página pública. Se vazio, usamos o texto padrão do seu segmento."
            : "Aparece em destaque no tema Premium"}
        </p>
        <p className="shrink-0 text-xs tabular-nums text-aco">
          {value.length}/{FRASE_MANIFESTO_MAX}
        </p>
      </div>
      {error ? (
        <p id="fraseManifesto-error" className="text-xs text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const EnderecoInteligente = dynamic(
  () =>
    import("@/components/enderecos/endereco-inteligente").then((module) => ({
      default: module.EnderecoInteligente,
    })),
  { ssr: false },
);

const initialState: ConfiguracaoActionState = {
  success: false,
  message: "",
};

const GALERIA_CAPA_PATH_RE = /^\/galeria-barbearia\/galeria-0[1-8]\.jpg$/;

export function isGaleriaCapaPath(path: string | null | undefined): boolean {
  return Boolean(path && GALERIA_CAPA_PATH_RE.test(path));
}

export type FotoCapaTab = "galeria" | "upload";

function isTipoJuridico(value: string): value is TipoJuridico {
  return (TIPOS_JURIDICOS as readonly string[]).includes(value);
}

function normalizarTipoJuridico(tipo: string | null | undefined): string {
  if (!tipo) return "";
  if (tipo === "PF") return "PESSOA_FISICA";
  return tipo;
}

function normalizarRegimeInicial(
  tipo: string,
  regime: string | null | undefined,
): string {
  if (!isTipoJuridico(tipo)) return regime ?? "";
  const travado = regimeUnicoTravado(tipo);
  if (travado) return travado;
  const permitidos = regimesPermitidos(tipo);
  if (regime && permitidos.includes(regime as Regime)) return regime;
  return "";
}

function gerarAnosFiscais(anoBase: number): number[] {
  return [anoBase - 2, anoBase - 1, anoBase, anoBase + 1];
}

function formatarValorCampoExibicao(
  valor: unknown,
  tipo: TipoCampoFiscal,
): string {
  if (valor === null || valor === undefined || valor === "") {
    return "";
  }

  if (tipo === "moeda") {
    const num = typeof valor === "number" ? valor : Number(valor);
    if (!Number.isFinite(num)) {
      return "";
    }

    return formatarMoedaDigitando(numeroParaMoedaDigitos(num));
  }

  const num =
    typeof valor === "number" ? valor : Number(String(valor).replace(",", "."));
  if (!Number.isFinite(num)) {
    return "";
  }

  return String(num).replace(".", ",");
}

function extrairValoresDoAno(
  parametrosPorAno: Record<string, Record<string, number>>,
  ano: number,
  regime: string,
): Record<string, string> {
  const salvos = parametrosPorAno[String(ano)] ?? {};
  const campos = camposDoRegime(regime);

  return Object.fromEntries(
    campos.map((campo) => [
      campo.chave,
      formatarValorCampoExibicao(salvos[campo.chave], campo.tipo),
    ]),
  );
}

function valoresParaSubmit(
  valores: Record<string, string>,
  campos: CampoFiscal[],
): Record<string, number | string> {
  const result: Record<string, number | string> = {};

  for (const campo of campos) {
    const raw = valores[campo.chave]?.trim() ?? "";
    if (!raw) {
      continue;
    }

    if (campo.tipo === "moeda") {
      const digits = raw.replace(/\D/g, "");
      if (digits) {
        result[campo.chave] = moedaDigitosParaNumero(digits);
      }
      continue;
    }

    result[campo.chave] = raw;
  }

  return result;
}

type ConfiguracoesNegocioFormProps = {
  tenantSlug: string;
  isPetshop?: boolean;
  nicho?: string | null;
  subSegmento?: string | null;
  dados: {
    nome: string;
    sobre: string;
    fraseManifesto: string | null;
    endereco: string | null;
    cep: string | null;
    logradouro: string | null;
    numero: string | null;
    complemento: string | null;
    bairro: string | null;
    cidade: string | null;
    estado: string | null;
    latitude: number | null;
    longitude: number | null;
    enderecoFormatado: string | null;
    telefone: string | null;
    instagram: string | null;
    facebook: string | null;
    tiktok: string | null;
    youtube: string | null;
    siteUrl: string | null;
    logo: string | null;
    fotoCapa: string | null;
    fotosHero: string[];
    galeriaFotosPublicas?: string[];
    galeriaFotos?: Array<{ id: string; url: string }>;
    efeitoTransicao: string;
    tempoTransicaoSegundos: number;
    efeitoFotoViva: string;
    efeitoFotoVivaAtivo: boolean;
    temaSlug: TemaSlug;
    paletaSlug: PaletaSlug;
    corAccent: string | null;
    temasStatus: AparenciaItemStatus[];
    paletasStatus: AparenciaItemStatus[];
    mostrarProfissionais: boolean;
    mostrarServicos: boolean;
    mostrarAvaliacoes: boolean;
    mostrarEndereco: boolean;
    mostrarTelefone: boolean;
    mostrarWhatsapp: boolean;
    mostrarRedesSociais: boolean;
    tipoJuridico: string | null;
    cnpj: string | null;
    cpfProprietario: string | null;
    nomeProprietario: string | null;
    regimeTributario: string | null;
    parametrosFiscaisPorAno: Record<string, Record<string, number>>;
    anoFiscalPadrao: number;
  };
  /**
   * Conta com módulos: tudo que é da página pública (logo, sobre, frase,
   * fotos, aparência, visibilidade) mora no módulo Meu Site — aqui só os
   * dados do negócio (escopo "negocio").
   */
  semSite?: boolean;
};

export function ConfiguracoesNegocioForm({
  tenantSlug,
  dados,
  isPetshop = false,
  nicho = null,
  subSegmento = null,
  semSite = false,
}: ConfiguracoesNegocioFormProps) {
  const vocab = vocabDe(
    nicho ?? (isPetshop ? "PETSHOP" : "BARBEARIA"),
    subSegmento,
  );
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    salvarNegocio.bind(null, tenantSlug),
    initialState,
  );
  const [removerLogo, setRemoverLogo] = useState(false);
  const [removerFotoCapa, setRemoverFotoCapa] = useState(false);
  const [previewLogo, setPreviewLogo] = useState<string | null>(dados.logo);
  const [fotoCapaTab, setFotoCapaTab] = useState<FotoCapaTab>(() => {
    const initial =
      dados.fotosHero.length > 0
        ? dados.fotosHero
        : dados.fotoCapa
          ? [dados.fotoCapa]
          : [];
    const galeriaUrls = new Set(
      (dados.galeriaFotos ?? []).map((foto) => foto.url),
    );
    const isFromGaleria = (path: string) =>
      galeriaUrls.has(path) || isGaleriaCapaPath(path);
    const hasGaleria = initial.some(isFromGaleria);
    const hasUpload = initial.some((path) => !isFromGaleria(path));
    if (hasUpload && !hasGaleria) return "upload";
    return "galeria";
  });
  const [selectedFotos, setSelectedFotos] = useState<string[]>(() => {
    if (dados.fotosHero.length > 0) {
      return dados.fotosHero;
    }
    if (dados.fotoCapa) {
      return [dados.fotoCapa];
    }
    return [];
  });
  const [pendingUploadPreview, setPendingUploadPreview] = useState<
    string | null
  >(null);
  const [efeitoTransicao, setEfeitoTransicao] = useState<EfeitoTransicaoSlug>(
    (dados.efeitoTransicao as EfeitoTransicaoSlug) || DEFAULT_EFEITO_TRANSICAO,
  );
  const [tempoTransicaoSegundos, setTempoTransicaoSegundos] = useState(
    dados.tempoTransicaoSegundos ?? DEFAULT_TEMPO_TRANSICAO_SEGUNDOS,
  );
  const [efeitoFotoViva, setEfeitoFotoViva] = useState<EfeitoFotoVivaSlug>(
    (dados.efeitoFotoViva as EfeitoFotoVivaSlug) || DEFAULT_EFEITO_FOTO_VIVA,
  );
  const [efeitoFotoVivaAtivo, setEfeitoFotoVivaAtivo] = useState(
    dados.efeitoFotoVivaAtivo,
  );
  const [galeriaPublica, setGaleriaPublica] = useState<string[]>(
    () => dados.galeriaFotosPublicas ?? [],
  );
  const [dirty, setDirty] = useState(false);
  const [saveTrigger, setSaveTrigger] = useState(0);
  const [visibilidade, setVisibilidade] = useState({
    mostrarProfissionais: dados.mostrarProfissionais,
    mostrarServicos: dados.mostrarServicos,
    mostrarAvaliacoes: dados.mostrarAvaliacoes,
    mostrarEndereco: dados.mostrarEndereco,
    mostrarTelefone: dados.mostrarTelefone,
    mostrarWhatsapp: dados.mostrarWhatsapp,
    mostrarRedesSociais: dados.mostrarRedesSociais,
  });
  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [accordionAberto, setAccordionAberto] = useState<string | null>(null);
  const [tipoJuridico, setTipoJuridico] = useState(() =>
    normalizarTipoJuridico(dados.tipoJuridico),
  );
  const [cnpj, setCnpj] = useState(dados.cnpj ? mascaraCnpj(dados.cnpj) : "");
  const [cpfProprietario, setCpfProprietario] = useState(
    dados.cpfProprietario ? mascaraCpf(dados.cpfProprietario) : "",
  );
  const [regimeTributario, setRegimeTributario] = useState(() =>
    normalizarRegimeInicial(
      normalizarTipoJuridico(dados.tipoJuridico),
      dados.regimeTributario,
    ),
  );
  const [anoFiscal, setAnoFiscal] = useState(dados.anoFiscalPadrao);
  const [valoresFiscais, setValoresFiscais] = useState<Record<string, string>>(
    () =>
      extrairValoresDoAno(
        dados.parametrosFiscaisPorAno,
        dados.anoFiscalPadrao,
        normalizarRegimeInicial(
          normalizarTipoJuridico(dados.tipoJuridico),
          dados.regimeTributario,
        ),
      ),
  );
  const formRef = useRef<HTMLFormElement>(null);

  const tipoValido = isTipoJuridico(tipoJuridico) ? tipoJuridico : null;
  const regimeTravado = tipoValido ? regimeUnicoTravado(tipoValido) : null;
  const regimesDisponiveis = tipoValido ? regimesPermitidos(tipoValido) : [];
  const camposFiscaisAtuais = camposDoRegime(regimeTributario);
  const exibirParametrosFiscais = regimeTemCamposFiscais(regimeTributario);
  const formulaRegime = obterFormulaRegime(regimeTributario);
  const anosFiscais = gerarAnosFiscais(dados.anoFiscalPadrao);

  function recarregarValoresFiscais(ano: number, regime: string) {
    setValoresFiscais(
      extrairValoresDoAno(dados.parametrosFiscaisPorAno, ano, regime),
    );
  }

  function handleRegimeTributarioChange(novoRegime: string) {
    setDirty(true);
    setRegimeTributario(novoRegime);
    recarregarValoresFiscais(anoFiscal, novoRegime);
  }

  function handleAnoFiscalChange(novoAno: number) {
    setDirty(true);
    setAnoFiscal(novoAno);
    recarregarValoresFiscais(novoAno, regimeTributario);
  }

  function handleValorFiscalChange(
    chave: string,
    valor: string,
    tipo: TipoCampoFiscal,
  ) {
    setDirty(true);
    setValoresFiscais((atual) => ({
      ...atual,
      [chave]:
        tipo === "moeda"
          ? formatarMoedaDigitando(valor.replace(/\D/g, ""))
          : valor.replace(/[^\d,.-]/g, ""),
    }));
  }

  const mostraCnpj = tipoValido && tipoValido !== "PESSOA_FISICA";
  const mostraCpfProprietario =
    tipoValido === "PESSOA_FISICA" || tipoValido === "MEI";

  function handleTipoJuridicoChange(novoTipo: string) {
    setDirty(true);
    setTipoJuridico(novoTipo);

    if (!isTipoJuridico(novoTipo)) {
      setRegimeTributario("");
      setValoresFiscais({});
      return;
    }

    const travado = regimeUnicoTravado(novoTipo);
    if (travado) {
      setRegimeTributario(travado);
      recarregarValoresFiscais(anoFiscal, travado);
      return;
    }

    const proximoRegime =
      regimeTributario &&
      regimesPermitidos(novoTipo).includes(regimeTributario as Regime)
        ? regimeTributario
        : "";
    setRegimeTributario(proximoRegime);
    recarregarValoresFiscais(anoFiscal, proximoRegime);
  }

  useEffect(() => {
    if (saveTrigger === 0) {
      return;
    }

    recarregarValoresFiscais(anoFiscal, regimeTributario);
  }, [saveTrigger, dados.parametrosFiscaisPorAno]);

  useEffect(() => {
    if (!state.message) return;
    if (state.success) {
      toast.success(state.message);
      setSaveTrigger((current) => current + 1);
      setDirty(false);
      router.refresh();
      return;
    }
    toast.error(state.message);
  }, [state, router]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="space-y-6"
      onChange={() => setDirty(true)}
    >
      {semSite ? <input type="hidden" name="escopo" value="negocio" /> : null}
      <input
        type="hidden"
        name="removerLogo"
        value={removerLogo ? "true" : "false"}
      />
      <input
        type="hidden"
        name="removerFotoCapa"
        value={removerFotoCapa ? "true" : "false"}
      />
      <input
        type="hidden"
        name="fotosHero"
        value={JSON.stringify(removerFotoCapa ? [] : selectedFotos)}
      />
      <input
        type="hidden"
        name="galeriaFotosPublicas"
        value={JSON.stringify(galeriaPublica)}
      />
      <input type="hidden" name="efeitoTransicao" value={efeitoTransicao} />
      <input type="hidden" name="efeitoFotoViva" value={efeitoFotoViva} />
      <input
        type="hidden"
        name="efeitoFotoVivaAtivo"
        value={efeitoFotoVivaAtivo ? "true" : "false"}
      />
      <input type="hidden" name="tipoJuridico" value={tipoJuridico} />
      <input type="hidden" name="cnpj" value={cnpj} />
      <input type="hidden" name="cpfProprietario" value={cpfProprietario} />
      <input type="hidden" name="regimeTributario" value={regimeTributario} />
      <input type="hidden" name="anoFiscal" value={String(anoFiscal)} />
      <input
        type="hidden"
        name="valoresFiscais"
        value={JSON.stringify(
          valoresParaSubmit(valoresFiscais, camposFiscaisAtuais),
        )}
      />

      <FieldGroupList
        openId={accordionAberto}
        onToggle={(id) =>
          setAccordionAberto((current) => (current === id ? null : id))
        }
      >
        <FieldGroupAccordion
          id="negocio-informacoes"
          title="Informações do negócio"
          isFirst
        >
          <div className="space-y-4">
            <FormField
              id="nome"
              name="nome"
              label={vocab.nomeNegocioLabel}
              defaultValue={dados.nome}
              error={state.fieldErrors?.nome?.[0]}
            />

            {semSite ? null : (
              <>
                <TextareaField
                  id="sobre"
                  name="sobre"
                  label="Sobre"
                  defaultValue={dados.sobre}
                  required={false}
                  error={state.fieldErrors?.sobre?.[0]}
                />

                <FraseManifestoField
                  defaultValue={dados.fraseManifesto}
                  error={state.fieldErrors?.fraseManifesto?.[0]}
                  placeholder={vocab.fraseManifestoPadrao}
                  nicho={nicho}
                />
              </>
            )}

            <EnderecoInteligente
              defaultCep={dados.cep}
              defaultLogradouro={dados.logradouro}
              defaultNumero={dados.numero}
              defaultComplemento={dados.complemento}
              defaultBairro={dados.bairro}
              defaultCidade={dados.cidade}
              defaultEstado={dados.estado}
              defaultLatitude={dados.latitude}
              defaultLongitude={dados.longitude}
              fieldErrors={state.fieldErrors}
            />

            <FormField
              id="telefone"
              name="telefone"
              label="Telefone de contato"
              placeholder="(11) 99999-9999"
              defaultValue={dados.telefone ?? ""}
              required={false}
              error={state.fieldErrors?.telefone?.[0]}
            />

            <div className="border-t border-border pt-4">
              <p className="mb-4 text-sm font-medium text-foreground">
                Redes sociais
              </p>
              <div className="space-y-4">
                <FormField
                  id="instagram"
                  name="instagram"
                  label="Instagram"
                  placeholder={vocab.instagramPlaceholder}
                  defaultValue={dados.instagram ?? ""}
                  required={false}
                  hint="Apenas o @ ou URL completa"
                  error={state.fieldErrors?.instagram?.[0]}
                />
                <FormField
                  id="facebook"
                  name="facebook"
                  label="Facebook"
                  placeholder={vocab.facebookPlaceholder}
                  defaultValue={dados.facebook ?? ""}
                  required={false}
                  error={state.fieldErrors?.facebook?.[0]}
                />
                <FormField
                  id="tiktok"
                  name="tiktok"
                  label="TikTok"
                  placeholder={vocab.instagramPlaceholder}
                  defaultValue={dados.tiktok ?? ""}
                  required={false}
                  error={state.fieldErrors?.tiktok?.[0]}
                />
                <FormField
                  id="youtube"
                  name="youtube"
                  label="YouTube"
                  placeholder={vocab.youtubePlaceholder}
                  defaultValue={dados.youtube ?? ""}
                  required={false}
                  error={state.fieldErrors?.youtube?.[0]}
                />
                <FormField
                  id="siteUrl"
                  name="siteUrl"
                  label="Site"
                  placeholder="https://seusite.com.br"
                  defaultValue={dados.siteUrl ?? ""}
                  required={false}
                  error={state.fieldErrors?.siteUrl?.[0]}
                />
              </div>
            </div>
          </div>
        </FieldGroupAccordion>

        {semSite ? null : (
          <FieldGroupAccordion
            id="negocio-identidade"
            title="Identidade visual"
          >
            <div className="space-y-4">
              <UploadField
                id="logo"
                name="logo"
                label="Logo"
                preview={previewLogo}
                onRemove={() => {
                  setRemoverLogo(true);
                  setPreviewLogo(null);
                }}
                onChange={setPreviewLogo}
                canRemove={Boolean(dados.logo)}
              />

              <FotosHeroField
                fotoCapaTab={fotoCapaTab}
                onTabChange={setFotoCapaTab}
                selectedFotos={selectedFotos}
                onToggleFoto={(path) => {
                  setRemoverFotoCapa(false);
                  setSelectedFotos((current) => {
                    const index = current.indexOf(path);
                    if (index >= 0) {
                      return current.filter((item) => item !== path);
                    }
                    if (current.length >= 8) {
                      return current;
                    }
                    return [...current, path];
                  });
                }}
                onClearAll={() => {
                  setRemoverFotoCapa(true);
                  setSelectedFotos([]);
                  setPendingUploadPreview(null);
                }}
                pendingUploadPreview={pendingUploadPreview}
                onUploadChange={setPendingUploadPreview}
                canClear={selectedFotos.length > 0 || Boolean(dados.fotoCapa)}
                efeitoTransicao={efeitoTransicao}
                onEfeitoTransicaoChange={setEfeitoTransicao}
                tempoTransicaoSegundos={tempoTransicaoSegundos}
                onTempoTransicaoSegundosChange={setTempoTransicaoSegundos}
                efeitoFotoViva={efeitoFotoViva}
                onEfeitoFotoVivaChange={setEfeitoFotoViva}
                efeitoFotoVivaAtivo={efeitoFotoVivaAtivo}
                onEfeitoFotoVivaAtivoChange={setEfeitoFotoVivaAtivo}
                galeriaFotos={dados.galeriaFotos ?? []}
              />

              <GaleriaPublicaField
                galeriaFotos={dados.galeriaFotos ?? []}
                fotosDoUpload={selectedFotos}
                selecionadas={galeriaPublica}
                onToggle={(path) =>
                  setGaleriaPublica((current) =>
                    current.includes(path)
                      ? current.filter((item) => item !== path)
                      : [...current, path],
                  )
                }
                onClearAll={() => setGaleriaPublica([])}
              />
            </div>
          </FieldGroupAccordion>
        )}

        {semSite ? null : (
          <FieldGroupAccordion
            id="negocio-aparencia"
            title="Aparência da página pública"
          >
            <AparenciaPublicaFields
              temaSlug={dados.temaSlug}
              paletaSlug={dados.paletaSlug}
              corAccent={dados.corAccent}
              temasStatus={dados.temasStatus}
              paletasStatus={dados.paletasStatus}
              temaError={state.fieldErrors?.temaSlug?.[0]}
              paletaError={state.fieldErrors?.paletaSlug?.[0]}
              corAccentError={state.fieldErrors?.corAccent?.[0]}
              nicho={nicho}
            />
          </FieldGroupAccordion>
        )}

        <FieldGroupAccordion
          id="negocio-fiscal"
          title="Informações fiscais"
          isLast={semSite}
        >
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Usado para gerar o extrato contábil e alertas fiscais.
            </p>

            <div className="space-y-2">
              <label
                htmlFor="tipoJuridicoSelect"
                className="block text-sm font-medium text-concreto"
              >
                Tipo jurídico
              </label>
              <select
                id="tipoJuridicoSelect"
                value={tipoJuridico}
                onChange={(event) =>
                  handleTipoJuridicoChange(event.target.value)
                }
                className={PANEL_INPUT_CLASS}
              >
                <option value="">Selecione</option>
                {TIPOS_JURIDICOS.map((tipo) => (
                  <option key={tipo} value={tipo}>
                    {LABELS_TIPO_JURIDICO[tipo]}
                  </option>
                ))}
              </select>
            </div>

            {mostraCnpj ? (
              <div className="space-y-2">
                <label
                  htmlFor="cnpj"
                  className="block text-sm font-medium text-concreto"
                >
                  CNPJ
                </label>
                <input
                  id="cnpj"
                  type="text"
                  inputMode="numeric"
                  value={cnpj}
                  onInput={(event) => {
                    setDirty(true);
                    setCnpj(mascaraCnpj(event.currentTarget.value));
                  }}
                  placeholder="00.000.000/0000-00"
                  className={PANEL_INPUT_CLASS}
                />
              </div>
            ) : null}

            {mostraCpfProprietario ? (
              <div className="space-y-2">
                <label
                  htmlFor="cpfProprietario"
                  className="block text-sm font-medium text-concreto"
                >
                  CPF do proprietário
                </label>
                <input
                  id="cpfProprietario"
                  type="text"
                  inputMode="numeric"
                  value={cpfProprietario}
                  onInput={(event) => {
                    setDirty(true);
                    setCpfProprietario(mascaraCpf(event.currentTarget.value));
                  }}
                  placeholder="000.000.000-00"
                  className={PANEL_INPUT_CLASS}
                />
              </div>
            ) : null}

            <FormField
              id="nomeProprietario"
              name="nomeProprietario"
              label="Nome do proprietário"
              defaultValue={dados.nomeProprietario ?? ""}
              required={false}
              error={state.fieldErrors?.nomeProprietario?.[0]}
            />

            <div className="space-y-2">
              <label
                htmlFor="regimeTributarioSelect"
                className="block text-sm font-medium text-concreto"
              >
                Regime tributário
              </label>
              <select
                id="regimeTributarioSelect"
                value={regimeTributario}
                onChange={(event) =>
                  handleRegimeTributarioChange(event.target.value)
                }
                disabled={!tipoValido || regimeTravado !== null}
                className={PANEL_INPUT_CLASS}
              >
                <option value="">
                  {!tipoValido
                    ? "Selecione o tipo jurídico primeiro"
                    : regimeTravado
                      ? LABELS_REGIME[regimeTravado]
                      : "Selecione"}
                </option>
                {regimesDisponiveis.map((regime) => (
                  <option key={regime} value={regime}>
                    {LABELS_REGIME[regime]}
                  </option>
                ))}
              </select>
            </div>

            {exibirParametrosFiscais ? (
              <div className="space-y-4 rounded-xl border border-concreto/10 bg-background/40 p-4">
                <div className="space-y-2">
                  <label
                    htmlFor="anoFiscalSelect"
                    className="block text-sm font-medium text-concreto"
                  >
                    Ano de referência
                  </label>
                  <select
                    id="anoFiscalSelect"
                    value={anoFiscal}
                    onChange={(event) =>
                      handleAnoFiscalChange(Number(event.target.value))
                    }
                    className={`max-w-[200px] ${PANEL_INPUT_CLASS}`}
                  >
                    {anosFiscais.map((ano) => (
                      <option key={ano} value={ano}>
                        {ano}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(220px,280px)]">
                  <div className="space-y-4">
                    {camposFiscaisAtuais.map((campo) => (
                      <div key={campo.chave} className="space-y-2">
                        <label
                          htmlFor={`fiscal-${campo.chave}`}
                          className="block text-sm font-medium text-concreto"
                        >
                          {campo.label}
                        </label>
                        <input
                          id={`fiscal-${campo.chave}`}
                          type="text"
                          inputMode={
                            campo.tipo === "moeda" ? "decimal" : "decimal"
                          }
                          value={valoresFiscais[campo.chave] ?? ""}
                          onChange={(event) =>
                            handleValorFiscalChange(
                              campo.chave,
                              event.target.value,
                              campo.tipo,
                            )
                          }
                          placeholder={campo.tipo === "moeda" ? "0,00" : "0,00"}
                          className={PANEL_INPUT_CLASS}
                        />
                        {campo.ajuda ? (
                          <p className="text-xs text-muted">{campo.ajuda}</p>
                        ) : null}
                        {state.fieldErrors?.[
                          `valoresFiscais.${campo.chave}`
                        ]?.[0] ? (
                          <p className="text-xs text-error">
                            {
                              state.fieldErrors[
                                `valoresFiscais.${campo.chave}`
                              ][0]
                            }
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>

                  {formulaRegime ? (
                    <div className="rounded-xl border border-concreto/10 bg-surface/60 p-4">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted">
                        Como calculamos
                      </p>
                      <p className="mt-2 text-sm leading-relaxed text-foreground">
                        {formulaRegime}
                      </p>
                    </div>
                  ) : null}
                </div>

                <p className="text-xs leading-relaxed text-muted">
                  Confirme estes valores com seu contador. O sistema usa o que
                  você preencher para estimar — não substitui orientação
                  contábil.
                </p>
              </div>
            ) : null}
          </div>
        </FieldGroupAccordion>

        {semSite ? null : (
          <FieldGroupAccordion
            id="negocio-visibilidade"
            title="Visibilidade da página pública"
            headerAction={
              <RestaurarVisibilidadeButton
                onClick={() => setRestoreModalOpen(true)}
              />
            }
            isLast
          >
            <VisibilidadePublicaFields
              values={visibilidade}
              onChange={(field, value) => {
                setDirty(true);
                setVisibilidade((current) => ({ ...current, [field]: value }));
              }}
              isPetshop={isPetshop}
              nicho={nicho}
              subSegmento={subSegmento}
            />
          </FieldGroupAccordion>
        )}
        {/* Rodapé do painel: salvar. */}
        <div className="flex">
          <SaveFormButton
            isPending={isPending}
            isDirty={dirty}
            saveTrigger={saveTrigger}
            idleLabel="Salvar negócio"
          />
        </div>
      </FieldGroupList>

      {restoreModalOpen ? (
        <RestaurarVisibilidadeModal
          isPending={isPending}
          onCancel={() => setRestoreModalOpen(false)}
          onConfirm={() => {
            setVisibilidade({ ...VISIBILIDADE_PADRAO });
            setDirty(true);
            setRestoreModalOpen(false);
            window.requestAnimationFrame(() => {
              formRef.current?.requestSubmit();
            });
          }}
        />
      ) : null}

    </form>
  );
}

const TRANSITION_PREVIEW_CLASS: Record<EfeitoTransicaoSlug, string> = {
  fade: previewStyles.fade,
  "slide-left": previewStyles.slideLeft,
  "slide-up": previewStyles.slideUp,
  "zoom-cross": previewStyles.zoomCross,
  curtain: previewStyles.curtain,
  "blur-dissolve": previewStyles.blurDissolve,
  flash: previewStyles.flash,
  "diagonal-wipe": previewStyles.diagonalWipe,
  mosaic: previewStyles.mosaic,
  glitch: previewStyles.glitch,
};

const FOTO_VIVA_PREVIEW_CLASS: Record<EfeitoFotoVivaSlug, string> = {
  "kenburns-classico": previewStyles.kenburnsClassico,
  "kenburns-reverso": previewStyles.kenburnsReverso,
  respiracao: previewStyles.respiracao,
  "drift-left": previewStyles.driftLeft,
  "drift-up": previewStyles.driftUp,
  parallax: previewStyles.parallax,
  pulso: previewStyles.pulso,
  oscilacao: previewStyles.oscilacao,
  "zoom-dramatico": previewStyles.zoomDramatico,
  flicker: previewStyles.flicker,
};

export function FotosHeroField({
  fotoCapaTab,
  onTabChange,
  selectedFotos,
  onToggleFoto,
  onClearAll,
  pendingUploadPreview,
  onUploadChange,
  canClear,
  efeitoTransicao,
  onEfeitoTransicaoChange,
  tempoTransicaoSegundos,
  onTempoTransicaoSegundosChange,
  efeitoFotoViva,
  onEfeitoFotoVivaChange,
  efeitoFotoVivaAtivo,
  onEfeitoFotoVivaAtivoChange,
  galeriaFotos = [],
}: {
  fotoCapaTab: FotoCapaTab;
  onTabChange: (tab: FotoCapaTab) => void;
  selectedFotos: string[];
  onToggleFoto: (path: string) => void;
  onClearAll: () => void;
  pendingUploadPreview: string | null;
  onUploadChange: (url: string | null) => void;
  canClear: boolean;
  efeitoTransicao: EfeitoTransicaoSlug;
  onEfeitoTransicaoChange: (slug: EfeitoTransicaoSlug) => void;
  tempoTransicaoSegundos: number;
  onTempoTransicaoSegundosChange: (seconds: number) => void;
  efeitoFotoViva: EfeitoFotoVivaSlug;
  onEfeitoFotoVivaChange: (slug: EfeitoFotoVivaSlug) => void;
  efeitoFotoVivaAtivo: boolean;
  onEfeitoFotoVivaAtivoChange: (ativo: boolean) => void;
  galeriaFotos?: Array<{ id: string; url: string }>;
}) {
  const [larguraUpload, setLarguraUpload] = useState<number | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  return (
    <div className="space-y-6">
      <p className="block text-sm font-medium text-foreground">Fotos do hero</p>

      <div className="flex gap-6 border-b border-border">
        <FotoCapaTabButton
          active={fotoCapaTab === "galeria"}
          onClick={() => onTabChange("galeria")}
        >
          Galeria
        </FotoCapaTabButton>
        <FotoCapaTabButton
          active={fotoCapaTab === "upload"}
          onClick={() => onTabChange("upload")}
        >
          Minha foto
        </FotoCapaTabButton>
      </div>

      {selectedFotos.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3">
          {selectedFotos.map((path, index) => (
            <div key={path} className="relative">
              {brokenImages[path] ? (
                <GaleriaPlaceholder
                  label={`${index + 1}`}
                  className="h-16 w-24 rounded-lg"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={path}
                  alt={`Foto ${index + 1} selecionada`}
                  className="h-16 w-24 rounded-lg object-cover shadow-card"
                  onError={() =>
                    setBrokenImages((current) => ({ ...current, [path]: true }))
                  }
                />
              )}
              <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-white">
                {index + 1}
              </span>
            </div>
          ))}
          {canClear ? (
            <button
              type="button"
              onClick={onClearAll}
              className="text-sm font-medium text-muted transition-colors hover:text-accent"
            >
              Limpar seleção
            </button>
          ) : null}
        </div>
      ) : null}

      {fotoCapaTab === "galeria" ? (
        <div>
          <p className="mb-3 text-sm text-muted">
            Selecione até 8 fotos (clique para alternar)
          </p>
          {galeriaFotos.length === 0 ? (
            <p className="mb-3 max-w-[680px] text-sm text-muted">
              Nenhuma foto disponível para este segmento. A galeria é definida
              pelo sistema.
            </p>
          ) : null}
          <div className="grid max-w-[680px] grid-cols-2 gap-3 sm:grid-cols-4">
            {galeriaFotos.map((foto, index) => {
              const photo = {
                path: foto.url,
                label: `Foto ${index + 1}`,
              };
              const order = selectedFotos.indexOf(photo.path);
              const isSelected = order >= 0;
              const isBroken = brokenImages[photo.path];

              return (
                <button
                  key={photo.path}
                  type="button"
                  onClick={() => onToggleFoto(photo.path)}
                  className={`relative h-[100px] w-[160px] max-w-full overflow-hidden rounded-lg transition-transform ${
                    isSelected
                      ? "scale-[1.02] border-2 border-accent"
                      : "border border-border"
                  }`}
                  aria-pressed={isSelected}
                  aria-label={photo.label}
                >
                  {isBroken ? (
                    <GaleriaPlaceholder
                      label={photo.label}
                      className="h-full w-full"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photo.path}
                      alt={photo.label}
                      className="h-[100px] w-[160px] object-cover"
                      onError={() =>
                        setBrokenImages((current) => ({
                          ...current,
                          [photo.path]: true,
                        }))
                      }
                    />
                  )}
                  {isSelected ? (
                    <>
                      <span
                        className="absolute inset-0 flex items-center justify-center bg-black/40 text-lg font-semibold text-white"
                        aria-hidden
                      >
                        ✓
                      </span>
                      <span className="absolute left-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-white">
                        {order + 1}
                      </span>
                    </>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-1.5">
          <label
            htmlFor="fotoCapa"
            className="block text-sm font-medium text-foreground"
          >
            Enviar foto de capa
          </label>
          <p id="fotoCapa-hint" className="text-xs text-muted">
            JPG, PNG, WebP ou GIF. Recomendado: 1600px de largura ou mais. A
            foto enviada será adicionada à seleção.
          </p>
          {larguraUpload !== null && larguraUpload < 1600 ? (
            <p role="status" className="text-xs font-medium text-ember">
              Esta foto tem {larguraUpload}px de largura. O recomendado é 1600px ou
              mais{larguraUpload < 1200
                ? "; no computador o topo do site mostra só o nome, sem a foto"
                : ""}
              .
            </p>
          ) : null}
          {pendingUploadPreview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={pendingUploadPreview}
              alt="Prévia do upload"
              className="mb-2 h-20 w-32 rounded-lg object-cover shadow-card"
            />
          ) : null}
          <input
            id="fotoCapa"
            name="fotoCapa"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            aria-describedby="fotoCapa-hint"
            onChange={(event) => {
              const file = event.target.files?.[0];
              const url = file ? URL.createObjectURL(file) : null;
              onUploadChange(url ?? pendingUploadPreview);
              setLarguraUpload(null);
              if (url) {
                const img = new window.Image();
                img.onload = () => setLarguraUpload(img.naturalWidth);
                img.src = url;
              }
            }}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground file:mr-3 file:rounded-md file:border-0 file:bg-background file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-foreground"
          />
        </div>
      )}

      {selectedFotos.length >= 2 ? (
        <>
          <EffectPickerSection
            title="Efeito de transição entre fotos"
            label="Como as fotos vão trocar"
            options={EFEITO_TRANSICAO_OPTIONS}
            selected={efeitoTransicao}
            onSelect={(slug) =>
              onEfeitoTransicaoChange(slug as EfeitoTransicaoSlug)
            }
            previewClassFor={(slug) =>
              TRANSITION_PREVIEW_CLASS[slug as EfeitoTransicaoSlug]
            }
          />

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="tempoTransicaoSegundos"
                className="text-sm font-medium text-foreground"
              >
                Tempo entre fotos
              </label>
              <p
                id="tempoTransicaoSegundos-valor"
                className="text-sm text-muted tabular-nums"
              >
                {tempoTransicaoSegundos}{" "}
                {tempoTransicaoSegundos === 1 ? "segundo" : "segundos"}
              </p>
            </div>
            <input
              id="tempoTransicaoSegundos"
              name="tempoTransicaoSegundos"
              type="range"
              min={MIN_TEMPO_TRANSICAO_SEGUNDOS}
              max={MAX_TEMPO_TRANSICAO_SEGUNDOS}
              step={1}
              value={tempoTransicaoSegundos}
              aria-describedby="tempoTransicaoSegundos-valor"
              aria-valuetext={`${tempoTransicaoSegundos} ${
                tempoTransicaoSegundos === 1 ? "segundo" : "segundos"
              }`}
              onChange={(event) =>
                onTempoTransicaoSegundosChange(Number(event.target.value))
              }
              className="h-2 w-full cursor-pointer accent-accent"
            />
          </div>
        </>
      ) : null}

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p
              id="efeito-foto-viva-titulo"
              className="text-sm font-medium text-foreground"
            >
              Efeito de foto viva
            </p>
            <p id="efeito-foto-viva-descricao" className="text-sm text-muted">
              Deixar a foto com movimento
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-foreground">
            <span id="efeito-foto-viva-acao">Ativar efeito de foto viva</span>
            <button
              type="button"
              role="switch"
              aria-checked={efeitoFotoVivaAtivo}
              aria-labelledby="efeito-foto-viva-titulo efeito-foto-viva-acao"
              aria-describedby="efeito-foto-viva-descricao"
              onClick={() => onEfeitoFotoVivaAtivoChange(!efeitoFotoVivaAtivo)}
              className={`relative h-6 w-11 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-luz-servico/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
                efeitoFotoVivaAtivo ? "bg-accent" : "bg-border"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  efeitoFotoVivaAtivo ? "translate-x-5" : "translate-x-0.5"
                }`}
                aria-hidden
              />
            </button>
          </div>
        </div>

        {efeitoFotoVivaAtivo ? (
          <EffectPickerSection
            label="Escolha o movimento"
            options={EFEITO_FOTO_VIVA_OPTIONS}
            selected={efeitoFotoViva}
            onSelect={(slug) =>
              onEfeitoFotoVivaChange(slug as EfeitoFotoVivaSlug)
            }
            previewClassFor={(slug) =>
              FOTO_VIVA_PREVIEW_CLASS[slug as EfeitoFotoVivaSlug]
            }
          />
        ) : null}

        <p className="text-xs text-muted">
          A foto parece estar viva, com movimento sutil e contínuo
        </p>
      </div>
    </div>
  );
}

export function GaleriaPublicaField({
  galeriaFotos,
  fotosDoUpload,
  selecionadas,
  onToggle,
  onClearAll,
}: {
  galeriaFotos: Array<{ id: string; url: string }>;
  fotosDoUpload: string[];
  selecionadas: string[];
  onToggle: (path: string) => void;
  onClearAll: () => void;
}) {
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const disponiveis = Array.from(
    new Set([
      ...galeriaFotos.map((foto) => foto.url),
      ...fotosDoUpload,
      ...selecionadas,
    ]),
  ).filter((url) => url.trim().length > 0);

  return (
    <div className="space-y-3 border-t border-border pt-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-foreground">
          Galeria &ldquo;Nosso trabalho&rdquo;
        </p>
        {selecionadas.length > 0 ? (
          <button
            type="button"
            onClick={onClearAll}
            className="text-sm font-medium text-muted transition-colors hover:text-accent"
          >
            Limpar seleção
          </button>
        ) : null}
      </div>
      <p className="max-w-[680px] text-sm text-muted">
        Escolha quais fotos aparecem na vitrine da sua página pública. Sem
        seleção, a vitrine usa as fotos do hero acima — nunca a galeria inteira
        do segmento.
      </p>

      {disponiveis.length === 0 ? (
        <p className="max-w-[680px] text-sm text-muted">
          Nenhuma foto disponível ainda.
        </p>
      ) : (
        <div className="grid max-w-[680px] grid-cols-2 gap-3 sm:grid-cols-4">
          {disponiveis.map((path, index) => {
            const label = `Foto ${index + 1}`;
            const isSelected = selecionadas.includes(path);
            const isBroken = brokenImages[path];

            return (
              <button
                key={path}
                type="button"
                onClick={() => onToggle(path)}
                className={`relative h-[100px] w-[160px] max-w-full overflow-hidden rounded-lg transition-transform ${
                  isSelected
                    ? "scale-[1.02] border-2 border-accent"
                    : "border border-border"
                }`}
                aria-pressed={isSelected}
                aria-label={`${label} na vitrine`}
              >
                {isBroken ? (
                  <GaleriaPlaceholder label={label} className="h-full w-full" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={path}
                    alt={label}
                    className="h-[100px] w-[160px] object-cover"
                    onError={() =>
                      setBrokenImages((current) => ({
                        ...current,
                        [path]: true,
                      }))
                    }
                  />
                )}
                {isSelected ? (
                  <span
                    className="absolute inset-0 flex items-center justify-center bg-black/40 text-lg font-semibold text-white"
                    aria-hidden
                  >
                    ✓
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function EffectPickerSection({
  title,
  label,
  options,
  selected,
  onSelect,
  previewClassFor,
}: {
  title?: string;
  label: string;
  options: ReadonlyArray<{ slug: string; label: string }>;
  selected: string;
  onSelect: (slug: string) => void;
  previewClassFor: (slug: string) => string;
}) {
  return (
    <div className="space-y-3">
      {title ? (
        <p className="text-sm font-medium text-foreground">{title}</p>
      ) : null}
      <p className="text-sm text-muted">{label}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {options.map((option) => {
          const isSelected = selected === option.slug;
          const previewClass = previewClassFor(option.slug);

          return (
            <button
              key={option.slug}
              type="button"
              onClick={() => onSelect(option.slug)}
              className={`${previewStyles.effectCard} relative rounded-lg border p-2 text-left transition-colors ${
                isSelected
                  ? "border-accent bg-accent/5"
                  : "border-border hover:border-accent/50"
              }`}
              aria-pressed={isSelected}
            >
              <div className={previewStyles.preview}>
                <div
                  className={`${previewStyles.previewInner} ${previewClass}`}
                  aria-hidden
                />
              </div>
              <p
                className={`${previewStyles.effectCardLabel} mt-2 text-xs leading-snug text-foreground`}
              >
                {option.label}
              </p>
              {isSelected ? (
                <span
                  className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[10px] text-white"
                  aria-hidden
                >
                  ✓
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FotoCapaTabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`border-b-2 px-1 pb-2 text-sm font-medium transition-colors ${
        active
          ? "border-accent text-foreground"
          : "border-transparent text-muted hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function GaleriaPlaceholder({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <div
      className={`flex items-center justify-center bg-gradient-to-br from-surface to-background text-xs font-medium text-muted ${className ?? ""}`}
    >
      {label}
    </div>
  );
}

export function UploadField({
  id,
  name,
  label,
  preview,
  onRemove,
  onChange,
  canRemove,
}: {
  id: string;
  name: string;
  label: string;
  preview: string | null;
  onRemove: () => void;
  onChange: (url: string | null) => void;
  canRemove: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-foreground">
        {label}
      </label>
      {preview ? (
        <div className="mb-3 flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview}
            alt={label}
            className="h-20 w-20 rounded-xl object-cover shadow-card"
          />
          {canRemove ? (
            <button
              type="button"
              onClick={onRemove}
              className="text-sm font-medium text-muted transition-colors hover:text-accent"
            >
              Remover
            </button>
          ) : null}
        </div>
      ) : null}
      <input
        id={id}
        name={name}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={(event) => {
          const file = event.target.files?.[0];
          onChange(file ? URL.createObjectURL(file) : preview);
        }}
        className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground file:mr-3 file:rounded-md file:border-0 file:bg-background file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-foreground"
      />
    </div>
  );
}
