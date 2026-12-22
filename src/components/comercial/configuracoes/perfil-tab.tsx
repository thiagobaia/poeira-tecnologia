"use client";

import {
  enviarCodigoNovoEmailComercial,
  salvarLocalizacaoComercial,
  salvarPerfilComercial,
  type ConfigActionState,
} from "@/actions/comercial/configuracoes";
import {
  SettingCard,
  configInputClass,
  configLabelClass,
  configPrimaryButtonClass,
  configSecondaryButtonClass,
} from "@/components/comercial/configuracoes/setting-card";
import { FotoPerfilUploader } from "@/components/perfil/foto-perfil-uploader";
import { cn } from "@/lib/cn";
import {
  buscarEnderecosNominatim,
  extrairCidadeNominatim,
  type NominatimResult,
} from "@/lib/nominatim";
import { MapPin } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const initial: ConfigActionState = { success: false, message: "" };

type Localizacao = {
  cidade: string | null;
  estado: string | null;
  latitude: number | null;
  longitude: number | null;
};

type PerfilTabProps = {
  nome: string;
  email: string;
  fotoPerfil: string | null;
  localizacao: Localizacao;
};

function useToast(state: ConfigActionState) {
  useEffect(() => {
    if (!state.message) return;
    if (state.success) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);
}

function extrairUF(resultado: NominatimResult): string {
  const state = resultado.address?.state;
  if (!state) return "";
  const UF_MAP: Record<string, string> = {
    Acre: "AC",
    Alagoas: "AL",
    Amapá: "AP",
    Amazonas: "AM",
    Bahia: "BA",
    Ceará: "CE",
    "Distrito Federal": "DF",
    "Espírito Santo": "ES",
    Goiás: "GO",
    Maranhão: "MA",
    "Mato Grosso": "MT",
    "Mato Grosso do Sul": "MS",
    "Minas Gerais": "MG",
    Pará: "PA",
    Paraíba: "PB",
    Paraná: "PR",
    Pernambuco: "PE",
    Piauí: "PI",
    "Rio de Janeiro": "RJ",
    "Rio Grande do Norte": "RN",
    "Rio Grande do Sul": "RS",
    Rondônia: "RO",
    Roraima: "RR",
    "Santa Catarina": "SC",
    "São Paulo": "SP",
    Sergipe: "SE",
    Tocantins: "TO",
  };
  return UF_MAP[state] ?? "";
}

function LocalizacaoForm({ localizacao }: { localizacao: Localizacao }) {
  const [state, action, pending] = useActionState(
    salvarLocalizacaoComercial,
    initial,
  );
  useToast(state);

  const [cidade, setCidade] = useState(localizacao.cidade ?? "");
  const [estado, setEstado] = useState(localizacao.estado ?? "");
  const [latitude, setLatitude] = useState<number | null>(
    localizacao.latitude,
  );
  const [longitude, setLongitude] = useState<number | null>(
    localizacao.longitude,
  );
  const [busca, setBusca] = useState("");
  const [sugestoes, setSugestoes] = useState<NominatimResult[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [aberto, setAberto] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const temCoords = latitude != null && longitude != null;

  useEffect(() => {
    function onClickFora(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setAberto(false);
      }
    }
    document.addEventListener("mousedown", onClickFora);
    return () => document.removeEventListener("mousedown", onClickFora);
  }, []);

  useEffect(() => {
    const termo = busca.trim();
    if (termo.length < 3) {
      setSugestoes([]);
      setBuscando(false);
      return;
    }
    setBuscando(true);
    const id = window.setTimeout(() => {
      void buscarEnderecosNominatim(termo)
        .then((resultados) => {
          setSugestoes(resultados);
          setAberto(resultados.length > 0);
        })
        .catch(() => setSugestoes([]))
        .finally(() => setBuscando(false));
    }, 400);
    return () => window.clearTimeout(id);
  }, [busca]);

  function selecionar(r: NominatimResult) {
    const c = extrairCidadeNominatim(r);
    const uf = extrairUF(r);
    if (c) setCidade(c);
    if (uf) setEstado(uf);
    setLatitude(Number(r.lat));
    setLongitude(Number(r.lon));
    setBusca(c ? `${c}${uf ? `, ${uf}` : ""}` : r.display_name);
    setSugestoes([]);
    setAberto(false);
  }

  function limpar() {
    setCidade("");
    setEstado("");
    setLatitude(null);
    setLongitude(null);
    setBusca("");
  }

  return (
    <SettingCard
      title="Localização"
      description="Usada pelo card de clima no dashboard. Digite sua cidade — o mapa completa a UF e as coordenadas."
      footer={
        <>
          {temCoords || cidade ? (
            <button
              type="submit"
              form="localizacao-limpar-form"
              className={configSecondaryButtonClass}
            >
              Remover
            </button>
          ) : null}
          <button
            type="submit"
            form="localizacao-form"
            disabled={pending}
            className={configPrimaryButtonClass}
          >
            {pending ? "Salvando…" : "Salvar localização"}
          </button>
        </>
      }
    >
      <form id="localizacao-limpar-form" action={action} className="hidden">
        <input type="hidden" name="limparLocalizacao" value="1" />
      </form>

      <form id="localizacao-form" action={action} className="space-y-4">
        <input type="hidden" name="latitude" value={latitude ?? ""} />
        <input type="hidden" name="longitude" value={longitude ?? ""} />

        <div ref={containerRef} className="relative">
          <label className={configLabelClass} htmlFor="cidade-busca">
            Buscar endereço
          </label>
          <div className="relative">
            <MapPin
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              id="cidade-busca"
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              onFocus={() => sugestoes.length > 0 && setAberto(true)}
              placeholder="Ex.: São Paulo, SP"
              className={cn(configInputClass, "pl-9")}
              autoComplete="off"
            />
          </div>
          {aberto && sugestoes.length > 0 ? (
            <ul className="absolute left-0 right-0 top-full z-20 mt-1 max-h-60 overflow-auto rounded-xl border border-border bg-surface shadow-lg">
              {sugestoes.map((r) => (
                <li key={r.place_id}>
                  <button
                    type="button"
                    onClick={() => selecionar(r)}
                    className="w-full px-3.5 py-2.5 text-left text-sm text-foreground transition hover:bg-[color-mix(in_srgb,var(--muted)_6%,transparent)]"
                  >
                    {r.display_name}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {buscando ? (
            <p className="mt-1 text-xs text-muted">Buscando…</p>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <div>
            <label className={configLabelClass} htmlFor="cidade">
              Cidade
            </label>
            <input
              id="cidade"
              name="cidade"
              value={cidade}
              onChange={(e) => setCidade(e.target.value)}
              placeholder="Cidade"
              className={configInputClass}
              required
            />
          </div>
          <div>
            <label className={configLabelClass} htmlFor="estado">
              UF
            </label>
            <input
              id="estado"
              name="estado"
              value={estado}
              onChange={(e) => setEstado(e.target.value.toUpperCase().slice(0, 2))}
              maxLength={2}
              placeholder="SP"
              className={cn(configInputClass, "w-24 tabular-nums")}
            />
          </div>
        </div>

        {temCoords ? (
          <p className="text-xs text-muted">
            Coordenadas: {latitude?.toFixed(4)}, {longitude?.toFixed(4)}
          </p>
        ) : cidade ? (
          <p className="text-xs text-muted">
            Sem coordenadas exatas — o clima usará a cidade como referência.
          </p>
        ) : null}

        <button
          type="button"
          onClick={limpar}
          className="text-xs font-medium text-muted underline-offset-2 hover:text-foreground hover:underline"
        >
          Limpar campos
        </button>
      </form>
    </SettingCard>
  );
}

export function PerfilTab({
  nome: nomeInicial,
  email: emailInicial,
  fotoPerfil,
  localizacao,
}: PerfilTabProps) {
  const [state, action, pending] = useActionState(
    salvarPerfilComercial,
    initial,
  );
  useToast(state);

  const [nome, setNome] = useState(nomeInicial);
  const [email, setEmail] = useState(emailInicial);
  const [codigo, setCodigo] = useState("");
  const [enviandoCodigo, setEnviandoCodigo] = useState(false);
  const [foto, setFoto] = useState(fotoPerfil);

  const emailMudou = email.trim().toLowerCase() !== emailInicial.toLowerCase();

  async function enviarCodigo() {
    setEnviandoCodigo(true);
    const r = await enviarCodigoNovoEmailComercial(email);
    if (r.success) toast.success(r.message);
    else toast.error(r.message);
    setEnviandoCodigo(false);
  }

  return (
    <div className="space-y-4">
      <SettingCard
        title="Informações pessoais"
        description="Como você aparece para o Admin e o Suporte."
        footer={
          <button
            type="submit"
            form="perfil-form"
            disabled={pending}
            className={configPrimaryButtonClass}
          >
            {pending ? "Salvando…" : "Salvar alterações"}
          </button>
        }
      >
        <div>
          <p className={configLabelClass}>Foto de perfil</p>
          <FotoPerfilUploader
            fotoAtual={foto}
            onUploaded={(url) => setFoto(url)}
          />
        </div>

        <form id="perfil-form" action={action} className="space-y-4">
          <div>
            <label className={configLabelClass} htmlFor="nome">
              Nome completo
            </label>
            <input
              id="nome"
              name="nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className={configInputClass}
              required
            />
          </div>
          <div>
            <label className={configLabelClass} htmlFor="email">
              E-mail
            </label>
            <input
              id="email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={configInputClass}
              required
            />
            {emailMudou ? (
              <div className="mt-3 space-y-2 rounded-lg border border-border bg-[color-mix(in_srgb,var(--muted)_3%,transparent)] p-3">
                <p className="text-xs text-muted">
                  Enviaremos um código de 6 dígitos para o novo e-mail antes de
                  confirmar a troca.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={enviandoCodigo}
                    onClick={enviarCodigo}
                    className={configSecondaryButtonClass}
                  >
                    {enviandoCodigo ? "Enviando…" : "Enviar código"}
                  </button>
                  <input
                    name="codigoEmail"
                    value={codigo}
                    onChange={(e) =>
                      setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="000000"
                    inputMode="numeric"
                    className={cn(configInputClass, "max-w-[140px] tabular-nums")}
                  />
                </div>
              </div>
            ) : (
              <input type="hidden" name="codigoEmail" value="" />
            )}
          </div>
        </form>
      </SettingCard>

      <LocalizacaoForm localizacao={localizacao} />
    </div>
  );
}
