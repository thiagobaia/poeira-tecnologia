"use client";

import { UF_OPTIONS } from "@/lib/br-states";
import { mascaraCep } from "@/lib/document-mask";
import { geocodificarEndereco } from "@/lib/nominatim";
import { buscarCep } from "@/lib/viacep";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

const LeafletMapView = dynamic(
  () =>
    import("@/components/maps/leaflet-map").then((module) => ({
      default: module.LeafletMapView,
    })),
  { ssr: false },
);

const BRASIL_CENTRO = { lat: -14.235, lng: -51.9253 };

type EnderecoInteligenteProps = {
  defaultCep?: string | null;
  defaultLogradouro?: string | null;
  defaultNumero?: string | null;
  defaultComplemento?: string | null;
  defaultBairro?: string | null;
  defaultCidade?: string | null;
  defaultEstado?: string | null;
  defaultLatitude?: number | null;
  defaultLongitude?: number | null;
  fieldErrors?: Record<string, string[] | undefined>;
};

const inputStyle: CSSProperties = {
  borderColor: "var(--color-border)",
  background: "var(--color-card)",
  color: "var(--color-text-primary)",
  fontSize: "15px",
};

const inputClass =
  "w-full rounded-xl border px-4 py-3 outline-none transition-colors focus:ring-2 disabled:opacity-60";

function Campo({
  id,
  label,
  children,
  error,
}: {
  id: string;
  label: string;
  children: ReactNode;
  error?: string;
}) {
  return (
    <div className="space-y-2">
      <label
        htmlFor={id}
        className="block text-sm font-medium"
        style={{ color: "var(--color-text-primary)" }}
      >
        {label}
      </label>
      {children}
      {error ? (
        <p
          id={`${id}-error`}
          className="text-xs"
          style={{ color: "var(--color-text-error, #dc2626)" }}
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function EnderecoInteligente({
  defaultCep,
  defaultLogradouro,
  defaultNumero,
  defaultComplemento,
  defaultBairro,
  defaultCidade,
  defaultEstado,
  defaultLatitude,
  defaultLongitude,
  fieldErrors,
}: EnderecoInteligenteProps) {
  const [cep, setCep] = useState(defaultCep ? mascaraCep(defaultCep) : "");
  const [logradouro, setLogradouro] = useState(defaultLogradouro ?? "");
  const [numero, setNumero] = useState(defaultNumero ?? "");
  const [complemento, setComplemento] = useState(defaultComplemento ?? "");
  const [bairro, setBairro] = useState(defaultBairro ?? "");
  const [cidade, setCidade] = useState(defaultCidade ?? "");
  const [estado, setEstado] = useState(defaultEstado ?? "");
  const [limpar, setLimpar] = useState(false);

  const temPinInicial = defaultLatitude != null && defaultLongitude != null;
  const [pin, setPin] = useState(
    temPinInicial
      ? { lat: defaultLatitude as number, lng: defaultLongitude as number }
      : BRASIL_CENTRO,
  );
  const [pinDefinido, setPinDefinido] = useState(temPinInicial);
  const [zoom, setZoom] = useState(temPinInicial ? 16 : 4);

  const [cepBuscando, setCepBuscando] = useState(false);
  const [cepErro, setCepErro] = useState<string | null>(null);
  const [geocodificando, setGeocodificando] = useState(false);

  const ultimoCepBuscado = useRef<string | null>(null);
  const ultimaQueryGeocodificada = useRef<string | null>(null);

  function definirPin(lat: number, lng: number) {
    setPin({ lat, lng });
    setPinDefinido(true);
    setZoom(16);
    setLimpar(false);
  }

  function limparTudo() {
    setCep("");
    setLogradouro("");
    setNumero("");
    setComplemento("");
    setBairro("");
    setCidade("");
    setEstado("");
    setPin(BRASIL_CENTRO);
    setPinDefinido(false);
    setZoom(4);
    setCepErro(null);
    ultimoCepBuscado.current = null;
    ultimaQueryGeocodificada.current = null;
    setLimpar(true);
  }

  // Passo 1 — CEP completo (8 dígitos) → ViaCEP, debounce 300ms.
  useEffect(() => {
    const digits = cep.replace(/\D/g, "");
    if (digits.length !== 8) {
      return;
    }
    if (ultimoCepBuscado.current === digits) {
      return;
    }

    setCepBuscando(true);
    setCepErro(null);
    const id = window.setTimeout(() => {
      buscarCep(digits)
        .then((resultado) => {
          ultimoCepBuscado.current = digits;
          if (!resultado) {
            setCepErro("CEP não encontrado.");
            return;
          }
          if (resultado.logradouro) setLogradouro(resultado.logradouro);
          if (resultado.bairro) setBairro(resultado.bairro);
          if (resultado.cidade) setCidade(resultado.cidade);
          if (resultado.estado) setEstado(resultado.estado);
        })
        .catch(() => setCepErro("Não foi possível buscar o CEP."))
        .finally(() => setCepBuscando(false));
    }, 300);

    return () => window.clearTimeout(id);
  }, [cep]);

  // Passo 3 — endereço completo (logradouro + número + cidade + estado) → Nominatim, uma vez por endereço.
  useEffect(() => {
    const completo = [logradouro, numero, cidade, estado].every(
      (parte) => parte.trim().length > 0,
    );
    if (!completo) {
      return;
    }

    const query = `${logradouro}, ${numero} - ${bairro}, ${cidade} - ${estado}, Brasil`;
    if (ultimaQueryGeocodificada.current === query) {
      return;
    }

    setGeocodificando(true);
    const id = window.setTimeout(() => {
      geocodificarEndereco(query)
        .then((resultado) => {
          ultimaQueryGeocodificada.current = query;
          if (resultado) {
            definirPin(resultado.lat, resultado.lng);
          }
        })
        .catch(() => {})
        .finally(() => setGeocodificando(false));
    }, 600);

    return () => {
      window.clearTimeout(id);
      setGeocodificando(false);
    };
  }, [logradouro, numero, bairro, cidade, estado]);

  return (
    <div className="space-y-4">
      <input type="hidden" name="latitude" value={pinDefinido ? pin.lat : ""} />
      <input type="hidden" name="longitude" value={pinDefinido ? pin.lng : ""} />
      <input type="hidden" name="limparEndereco" value={limpar ? "true" : "false"} />

      <Campo id="cep" label="CEP" error={fieldErrors?.cep?.[0]}>
        <input
          id="cep"
          name="cep"
          type="text"
          inputMode="numeric"
          value={cep}
          onChange={(event) => {
            setLimpar(false);
            setCepErro(null);
            setCep(mascaraCep(event.target.value));
          }}
          placeholder="00000-000"
          className={inputClass}
          style={inputStyle}
        />
        {cepBuscando ? (
          <p className="text-xs" style={{ color: "var(--color-text-secondary)" }}>
            Buscando CEP...
          </p>
        ) : null}
        {cepErro ? (
          <p className="text-xs" style={{ color: "var(--color-text-error, #dc2626)" }}>
            {cepErro}
          </p>
        ) : null}
      </Campo>

      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <Campo id="logradouro" label="Logradouro" error={fieldErrors?.logradouro?.[0]}>
          <input
            id="logradouro"
            name="logradouro"
            type="text"
            value={logradouro}
            onChange={(event) => {
              setLimpar(false);
              setLogradouro(event.target.value);
            }}
            placeholder="Rua, avenida..."
            className={inputClass}
            style={inputStyle}
          />
        </Campo>
        <Campo id="numero" label="Número" error={fieldErrors?.numero?.[0]}>
          <input
            id="numero"
            name="numero"
            type="text"
            value={numero}
            onChange={(event) => {
              setLimpar(false);
              setNumero(event.target.value);
            }}
            placeholder="123"
            className={inputClass}
            style={inputStyle}
          />
        </Campo>
      </div>

      <Campo
        id="complemento"
        label="Complemento (opcional)"
        error={fieldErrors?.complemento?.[0]}
      >
        <input
          id="complemento"
          name="complemento"
          type="text"
          value={complemento}
          onChange={(event) => setComplemento(event.target.value)}
          placeholder="Sala, bloco, fundos..."
          className={inputClass}
          style={inputStyle}
        />
      </Campo>

      <Campo id="bairro" label="Bairro" error={fieldErrors?.bairro?.[0]}>
        <input
          id="bairro"
          name="bairro"
          type="text"
          value={bairro}
          onChange={(event) => setBairro(event.target.value)}
          className={inputClass}
          style={inputStyle}
        />
      </Campo>

      <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
        <Campo id="cidade" label="Cidade" error={fieldErrors?.cidade?.[0]}>
          <input
            id="cidade"
            name="cidade"
            type="text"
            value={cidade}
            onChange={(event) => setCidade(event.target.value)}
            className={inputClass}
            style={inputStyle}
          />
        </Campo>
        <Campo id="estado" label="Estado" error={fieldErrors?.estado?.[0]}>
          <select
            id="estado"
            name="estado"
            value={estado}
            onChange={(event) => setEstado(event.target.value)}
            className={inputClass}
            style={inputStyle}
          >
            <option value="">Selecione</option>
            {UF_OPTIONS.map((uf) => (
              <option key={uf.value} value={uf.value}>
                {uf.label}
              </option>
            ))}
          </select>
        </Campo>
      </div>

      <div className="space-y-2">
        <p
          className="text-sm font-medium"
          style={{ color: "var(--color-text-primary)" }}
        >
          Localização no mapa
        </p>
        <LeafletMapView
          latitude={pin.lat}
          longitude={pin.lng}
          zoom={zoom}
          draggable
          showMarker={pinDefinido}
          onPositionChange={definirPin}
          className="h-[250px] w-full sm:h-[350px]"
        />
        <p className="text-xs" style={{ color: "var(--color-text-secondary)" }}>
          {geocodificando
            ? "Localizando endereço no mapa..."
            : "Arraste o pin ou clique no mapa para ajustar a posição exata."}
        </p>
      </div>

      {logradouro || cep || pinDefinido ? (
        <button
          type="button"
          onClick={limparTudo}
          className="text-sm font-medium transition-colors hover:opacity-80"
          style={{ color: "var(--color-text-secondary)" }}
        >
          Limpar endereço
        </button>
      ) : null}
    </div>
  );
}
