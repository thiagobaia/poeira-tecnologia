export {
  DCV_DELEGATION_TARGET,
  FALLBACK_ORIGIN,
} from "@/lib/dominio-proprio";

type CloudflareCustomHostnameResult = {
  id: string;
  hostname: string;
  status: string;
  ssl: {
    status: string;
    method: string;
    type: string;
    validation_records?: Array<{
      txt_name: string;
      txt_value: string;
    }>;
    validation_errors?: Array<{ message: string }>;
  };
  verification_errors?: Array<{ message: string }>;
};

type CloudflareResponse<T> = {
  success: boolean;
  result: T;
  errors: Array<{ code: number; message: string }>;
};

function getCloudflareConfig() {
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  const zoneId = process.env.CLOUDFLARE_ZONE_ID;

  if (!apiToken || !zoneId) {
    return null;
  }

  return {
    apiToken,
    zoneId,
    apiBase: `https://api.cloudflare.com/client/v4/zones/${zoneId}`,
  };
}

export function cloudflareCustomHostnameConfigurado() {
  return getCloudflareConfig() !== null;
}

export function urlPainelCloudflareCustomHostnames() {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const zoneId = process.env.CLOUDFLARE_ZONE_ID?.trim();
  if (accountId && zoneId) {
    return `https://dash.cloudflare.com/${accountId}/${zoneId}/ssl-tls/custom-hostnames`;
  }
  return "https://dash.cloudflare.com/";
}

function authHeaders(apiToken: string): HeadersInit {
  return {
    Authorization: `Bearer ${apiToken}`,
    "Content-Type": "application/json",
  };
}

export async function criarCustomHostname(hostname: string) {
  const config = getCloudflareConfig();
  if (!config) {
    throw new Error("Cloudflare não configurado.");
  }

  const res = await fetch(`${config.apiBase}/custom_hostnames`, {
    method: "POST",
    headers: authHeaders(config.apiToken),
    body: JSON.stringify({
      hostname,
      ssl: {
        method: "txt",
        type: "dv",
        settings: {
          min_tls_version: "1.2",
        },
      },
    }),
  });

  const data = (await res.json()) as CloudflareResponse<CloudflareCustomHostnameResult>;

  if (!data.success) {
    const msg = data.errors?.map((e) => e.message).join(", ") ?? "Erro desconhecido";
    throw new Error(`Cloudflare: ${msg}`);
  }

  return data.result;
}

export async function consultarCustomHostname(hostnameId: string) {
  const config = getCloudflareConfig();
  if (!config) {
    throw new Error("Cloudflare não configurado.");
  }

  const res = await fetch(`${config.apiBase}/custom_hostnames/${hostnameId}`, {
    method: "GET",
    headers: authHeaders(config.apiToken),
  });

  const data = (await res.json()) as CloudflareResponse<CloudflareCustomHostnameResult>;

  if (!data.success) {
    const msg = data.errors?.map((e) => e.message).join(", ") ?? "Erro desconhecido";
    throw new Error(`Cloudflare: ${msg}`);
  }

  return data.result;
}

export async function removerCustomHostname(hostnameId: string) {
  const config = getCloudflareConfig();
  if (!config) {
    throw new Error("Cloudflare não configurado.");
  }

  const res = await fetch(`${config.apiBase}/custom_hostnames/${hostnameId}`, {
    method: "DELETE",
    headers: authHeaders(config.apiToken),
  });

  const data = (await res.json()) as CloudflareResponse<{ id: string }>;

  if (!data.success) {
    const msg = data.errors?.map((e) => e.message).join(", ") ?? "Erro desconhecido";
    throw new Error(`Cloudflare: ${msg}`);
  }

  return data.result;
}

export function mapearStatusCloudflare(result: CloudflareCustomHostnameResult): {
  status: "PENDENTE" | "PROPAGANDO" | "ATIVO" | "ERRO";
  erroMsg: string | null;
  sslAtivo: boolean;
} {
  if (result.status === "moved" || result.status === "deleted") {
    return {
      status: "ERRO",
      erroMsg: `Hostname ${result.status} no Cloudflare`,
      sslAtivo: false,
    };
  }

  if (result.ssl.validation_errors && result.ssl.validation_errors.length > 0) {
    return {
      status: "ERRO",
      erroMsg: result.ssl.validation_errors.map((e) => e.message).join(", "),
      sslAtivo: false,
    };
  }

  if (result.verification_errors && result.verification_errors.length > 0) {
    return {
      status: "ERRO",
      erroMsg: result.verification_errors.map((e) => e.message).join(", "),
      sslAtivo: false,
    };
  }

  const sslAtivo = result.status === "active" && result.ssl.status === "active";
  if (sslAtivo) {
    return { status: "ATIVO", erroMsg: null, sslAtivo: true };
  }

  return { status: "PROPAGANDO", erroMsg: null, sslAtivo: false };
}
