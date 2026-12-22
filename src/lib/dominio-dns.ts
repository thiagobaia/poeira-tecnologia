import { promises as dns } from "node:dns";
import { EDGE_ORIGIN, FALLBACK_ORIGIN } from "@/lib/dominio-proprio";
import { getRootDomain } from "@/lib/tenant";

const LOOKUP_TIMEOUT_MS = 5_000;
const HTTP_TIMEOUT_MS = 8_000;

export type DnsDiagnostico = {
  resolveu: boolean;
  nxdomain: boolean;
  cname: string[];
  a: string[];
  ns: string[];
  wwwCname?: string[];
  wwwA?: string[];
  apontaParaPlataforma: boolean;
  httpOk?: boolean;
  httpStatus?: number | null;
  esperado: { cname: string; alvos?: string[]; ip: string | null };
  resumo: string;
  resumoPublico?: string;
  codigo: "ok" | "nxdomain" | "ip_errado" | "nao_resolve";
};

const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;

const CLOUDFLARE_IPV4_CIDRS: Array<[number, number]> = [
  cidrToRange("173.245.48.0/20"),
  cidrToRange("103.21.244.0/22"),
  cidrToRange("103.22.200.0/22"),
  cidrToRange("103.31.4.0/22"),
  cidrToRange("141.101.64.0/18"),
  cidrToRange("108.162.192.0/18"),
  cidrToRange("190.93.240.0/20"),
  cidrToRange("188.114.96.0/20"),
  cidrToRange("197.234.240.0/22"),
  cidrToRange("198.41.128.0/17"),
  cidrToRange("162.158.0.0/15"),
  cidrToRange("104.16.0.0/13"),
  cidrToRange("104.24.0.0/14"),
  cidrToRange("172.64.0.0/13"),
  cidrToRange("131.0.72.0/22"),
];

const CLOUDFLARE_IPV6_PREFIXES = [
  "2400:cb00:",
  "2606:4700:",
  "2803:f800:",
  "2405:b500:",
  "2405:8100:",
  "2a06:98c0:",
  "2c0f:f248:",
];

function cidrToRange(cidr: string): [number, number] {
  const [base, bitsStr] = cidr.split("/");
  const bits = Number(bitsStr);
  const ip = ipv4ToInt(base);
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  const start = (ip & mask) >>> 0;
  const end = start + (2 ** (32 - bits) - 1);
  return [start >>> 0, end >>> 0];
}

function ipv4ToInt(ip: string): number {
  const parts = ip.split(".").map((p) => Number(p));
  if (
    parts.length !== 4 ||
    parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)
  ) {
    return 0;
  }
  return (
    (((parts[0] << 24) >>> 0) +
      ((parts[1] << 16) >>> 0) +
      ((parts[2] << 8) >>> 0) +
      parts[3]) >>>
    0
  );
}

export function ipEhCloudflare(ip: string): boolean {
  if (IPV4_RE.test(ip)) {
    const n = ipv4ToInt(ip);
    return CLOUDFLARE_IPV4_CIDRS.some(([start, end]) => n >= start && n <= end);
  }
  const lower = ip.toLowerCase();
  return CLOUDFLARE_IPV6_PREFIXES.some((p) => lower.startsWith(p));
}

function stripDot(value: string): string {
  return value.replace(/\.$/, "").toLowerCase();
}

function ipEsperado(): string | null {
  const ip = process.env.CLOUDFLARE_TARGET_IP?.trim();
  return ip || null;
}

function alvosCnamePlataforma(): string[] {
  const root = getRootDomain().toLowerCase();
  return [
    stripDot(FALLBACK_ORIGIN),
    stripDot(EDGE_ORIGIN),
    `www.${root}`,
    root,
  ];
}

function cnameApontaParaPlataforma(cnames: string[]): boolean {
  const alvos = new Set(alvosCnamePlataforma());
  const root = getRootDomain().toLowerCase();
  return cnames.some((c) => {
    const n = stripDot(c);
    if (alvos.has(n)) return true;
    if (n === root || n.endsWith(`.${root}`)) return true;
    if (n.endsWith(".cdn.cloudflare.net") || n.endsWith(".cloudflare.net")) {
      return true;
    }
    return false;
  });
}

async function withTimeout<T>(promise: Promise<T>, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), LOOKUP_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function resolveCname(hostname: string): Promise<string[]> {
  try {
    const records = await withTimeout(dns.resolveCname(hostname), []);
    return records.map(stripDot);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOTFOUND" || code === "ENODATA") return [];
    return [];
  }
}

async function resolveA(hostname: string): Promise<{
  ips: string[];
  nxdomain: boolean;
}> {
  try {
    const ips = await withTimeout(dns.resolve4(hostname), []);
    return { ips, nxdomain: false };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOTFOUND") return { ips: [], nxdomain: true };
    return { ips: [], nxdomain: false };
  }
}

async function resolveNs(hostname: string): Promise<string[]> {
  try {
    const records = await withTimeout(dns.resolveNs(hostname), []);
    return records.map(stripDot);
  } catch {
    return [];
  }
}

function apontaParaAlvo(
  cnames: string[],
  ips: string[],
  alvoIps: string[],
  ipFixo: string | null,
): boolean {
  if (cnameApontaParaPlataforma(cnames)) return true;
  if (ipFixo && ips.includes(ipFixo)) return true;
  if (alvoIps.length > 0 && ips.some((ip) => alvoIps.includes(ip))) return true;
  if (ips.some((ip) => ipEhCloudflare(ip))) return true;
  return false;
}

export function resumoDnsPublico(opts: {
  nxdomain: boolean;
  resolveu: boolean;
  aponta: boolean;
  httpOk: boolean;
}): string {
  if (opts.httpOk || opts.aponta) return "Aponta corretamente pra Poeira Tecnologia";
  if (opts.nxdomain || !opts.resolveu) return "Não resolve / NXDOMAIN";
  return "Não aponta pra Poeira Tecnologia";
}

function montarResumoTecnico(opts: {
  nxdomain: boolean;
  resolveu: boolean;
  aponta: boolean;
  httpOk: boolean;
  ips: string[];
  cnames: string[];
}): { resumo: string; codigo: DnsDiagnostico["codigo"] } {
  if (opts.httpOk || opts.aponta) {
    const via =
      opts.cnames.length > 0
        ? `CNAME ${opts.cnames[0]}`
        : opts.ips.length > 0
          ? `A ${opts.ips[0]}`
          : "HTTP";
    return {
      resumo: `Aponta pra Poeira Tecnologia (${via}${opts.httpOk ? " · HTTP ok" : ""})`,
      codigo: "ok",
    };
  }
  if (opts.nxdomain || !opts.resolveu) {
    return { resumo: "Não resolve / NXDOMAIN", codigo: "nxdomain" };
  }
  if (opts.ips.length > 0) {
    return {
      resumo: `Aponta pra ${opts.ips[0]} (IP errado)`,
      codigo: "ip_errado",
    };
  }
  if (opts.cnames.length > 0) {
    return {
      resumo: `Aponta pra ${opts.cnames[0]} (CNAME errado)`,
      codigo: "ip_errado",
    };
  }
  return { resumo: "Não resolve / NXDOMAIN", codigo: "nao_resolve" };
}

async function probeHttp(hostname: string): Promise<{
  ok: boolean;
  status: number | null;
}> {
  for (const protocol of ["https", "http"] as const) {
    try {
      const res = await fetch(`${protocol}://${hostname}/`, {
        method: "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
        headers: { "user-agent": "Poeira Tecnologia-Domain-Check/1.0" },
      });
      if (res.status >= 200 && res.status < 400) {
        return { ok: true, status: res.status };
      }
    } catch {
      /* SSL/timeout */
    }
  }
  return { ok: false, status: null };
}

/** Lookup CNAME/A/NS + HTTP. Aceita VPS, fallback Poeira Tecnologia e IPs da Cloudflare. */
export async function consultarDnsDominio(
  dominio: string,
): Promise<DnsDiagnostico> {
  const esperadoCname = FALLBACK_ORIGIN;
  const esperadoIp = ipEsperado();
  const hostApex = stripDot(dominio.replace(/^www\./, ""));
  const hostWww = `www.${hostApex}`;
  const alvos = alvosCnamePlataforma();

  const [cname, a, ns, wwwCname, wwwA, fallbackA, edgeA, ...alvoExtras] =
    await Promise.all([
      resolveCname(hostApex),
      resolveA(hostApex),
      resolveNs(hostApex),
      resolveCname(hostWww),
      resolveA(hostWww),
      resolveA(FALLBACK_ORIGIN),
      resolveA(EDGE_ORIGIN),
      ...alvos.map((alvo) => resolveA(alvo)),
    ]);

  const alvoIps = [
    ...fallbackA.ips,
    ...edgeA.ips,
    ...alvoExtras.flatMap((r) => r.ips),
  ].filter((ip, i, arr) => arr.indexOf(ip) === i);

  const cnames = [...cname, ...wwwCname];
  const ips = [...a.ips, ...wwwA.ips];
  const nxdomain = a.nxdomain && wwwA.nxdomain && cnames.length === 0;
  const resolveu = cnames.length > 0 || ips.length > 0;

  const [httpApex, httpWww] = await Promise.all([
    probeHttp(hostApex),
    probeHttp(hostWww),
  ]);
  const httpOk = httpApex.ok || httpWww.ok;
  const httpStatus = httpApex.status ?? httpWww.status;

  const apontaDns = apontaParaAlvo(cnames, ips, alvoIps, esperadoIp);
  const apontaParaPlataforma = apontaDns || httpOk;
  const { resumo, codigo } = montarResumoTecnico({
    nxdomain,
    resolveu,
    aponta: apontaDns,
    httpOk,
    ips,
    cnames,
  });
  const resumoPublico = resumoDnsPublico({
    nxdomain,
    resolveu,
    aponta: apontaParaPlataforma,
    httpOk,
  });

  return {
    resolveu,
    nxdomain,
    cname,
    a: a.ips,
    ns,
    wwwCname,
    wwwA: wwwA.ips,
    apontaParaPlataforma,
    httpOk,
    httpStatus,
    esperado: { cname: esperadoCname, alvos, ip: esperadoIp },
    resumo,
    resumoPublico,
    codigo: nxdomain ? "nxdomain" : codigo,
  };
}

/**
 * Valores do enum Prisma: ATIVO, PROPAGANDO, PENDENTE, ERRO_DNS.
 * HTTP 2xx/3xx ou DNS apontando pra Poeira Tecnologia/Cloudflare ⇒ ATIVO.
 */
export function statusAPartirDoDns(
  diagnostico: DnsDiagnostico,
  _sslCloudflareAtivo: boolean | null,
): "PENDENTE" | "PROPAGANDO" | "ATIVO" | "ERRO_DNS" {
  if (diagnostico.httpOk || diagnostico.apontaParaPlataforma) {
    return "ATIVO";
  }
  if (diagnostico.nxdomain || !diagnostico.resolveu) {
    return "PENDENTE";
  }
  return "ERRO_DNS";
}
