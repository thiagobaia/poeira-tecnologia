import {
  DCV_DELEGATION_TARGET,
  FALLBACK_ORIGIN,
} from "@/lib/dominio-proprio";
import {
  cloudflareCustomHostnameConfigurado,
  consultarCustomHostname,
  criarCustomHostname,
  mapearStatusCloudflare,
  removerCustomHostname,
} from "@/lib/cloudflare-custom-hostname";
import {
  consultarDnsDominio,
  resumoDnsPublico,
  statusAPartirDoDns,
  type DnsDiagnostico,
} from "@/lib/dominio-dns";
import { DominioOrigem, DominioStatus } from "@/generated/prisma/client";
import { getCapacidadeDominios } from "@/lib/pacotes-acesso";
import { prisma } from "@/lib/prisma";

const RATE_LIMIT_MS = 30_000;
const ultimaChecagem = new Map<string, number>();

const includeDominio = {
  unidades: {
    include: {
      unidade: {
        select: {
          id: true,
          nome: true,
          nicho: true,
          subdominio: { select: { slug: true } },
        },
      },
    },
  },
} as const;

export function montarInstrucoesDns(dominio: string) {
  const apex = dominio.replace(/^www\./, "");
  // O registro de validação só existe com Cloudflare for SaaS configurado.
  const comCloudflare = cloudflareCustomHostnameConfigurado() && Boolean(DCV_DELEGATION_TARGET);
  return {
    cname: {
      tipo: "CNAME",
      nome: "www",
      valor: FALLBACK_ORIGIN,
    },
    dcv: comCloudflare
      ? { tipo: "CNAME", nome: `_acme-challenge.${apex}`, valor: DCV_DELEGATION_TARGET }
      : null,
    a: null,
    registros: [
      {
        tipo: "CNAME",
        nome: "www",
        valor: FALLBACK_ORIGIN,
        ttl: 3600,
        rotulo: "www (CNAME)",
      },
      {
        tipo: "CNAME",
        nome: "@",
        valor: FALLBACK_ORIGIN,
        ttl: 3600,
        rotulo: "Raiz / apex (CNAME, ALIAS ou ANAME — nunca um IP)",
      },
      ...(comCloudflare
        ? [{ tipo: "CNAME", nome: `_acme-challenge.${apex}`, valor: DCV_DELEGATION_TARGET, ttl: 3600, rotulo: "SSL automático" }]
        : []),
    ],

  };
}

export async function determinarOrigemDominio(
  accountId: string,
  planoIncluiDominio: boolean,
): Promise<DominioOrigem> {
  if (!planoIncluiDominio) {
    return DominioOrigem.PACOTE;
  }

  const jaTemPlano = await prisma.dominioCustom.count({
    where: {
      accountId,
      origem: DominioOrigem.PLANO,
      dominioStatus: { not: DominioStatus.DESCONECTADO },
    },
  });

  return jaTemPlano === 0 ? DominioOrigem.PLANO : DominioOrigem.PACOTE;
}

function parseDiagnostico(raw: string | null): DnsDiagnostico | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DnsDiagnostico;
  } catch {
    return null;
  }
}

type DominioComUnidades = {
  id: string;
  dominio: string;
  dominioStatus: DominioStatus;
  origem: DominioOrigem;
  dominioErroMsg: string | null;
  criadoEm: Date;
  conectadoEm: Date | null;
  dnsVerificadoEm: Date | null;
  dnsResultado: string | null;
  forcadoAtivoEm: Date | null;
  cloudflareHostnameId: string | null;
  unidades: Array<{
    vinculadoEm: Date;
    unidade: {
      id: string;
      nome: string;
      nicho: string;
      subdominio: { slug: string } | null;
    };
  }>;
};

export function serializarDominio(
  registro: DominioComUnidades,
  extras?: {
    dns?: DnsDiagnostico | null;
    rateLimited?: boolean;
    visao?: "cliente" | "admin";
  },
) {
  const dns = extras?.dns ?? parseDiagnostico(registro.dnsResultado);
  const visao = extras?.visao ?? "cliente";
  const dnsPublico = dns
    ? {
        resumo:
          dns.resumoPublico ??
          resumoDnsPublico({
            nxdomain: dns.nxdomain,
            resolveu: dns.resolveu,
            aponta: dns.apontaParaPlataforma,
            httpOk: Boolean(dns.httpOk),
          }),
        codigo: dns.codigo,
        apontaParaPlataforma: dns.apontaParaPlataforma,
      }
    : null;
  const dnsAdmin = dns
    ? {
        resumo: dns.resumo,
        codigo: dns.codigo,
        apontaParaPlataforma: dns.apontaParaPlataforma,
        cname: dns.cname,
        a: dns.a,
        ns: dns.ns,
        wwwCname: dns.wwwCname ?? [],
        wwwA: dns.wwwA ?? [],
        httpOk: dns.httpOk ?? false,
        httpStatus: dns.httpStatus ?? null,
        esperado: dns.esperado,
      }
    : null;
  return {
    id: registro.id,
    dominio: registro.dominio,
    status: registro.dominioStatus,
    origem: registro.origem,
    erroMsg: registro.dominioErroMsg,
    criadoEm: registro.criadoEm.toISOString(),
    conectadoEm: registro.conectadoEm?.toISOString() ?? null,
    dnsVerificadoEm: registro.dnsVerificadoEm?.toISOString() ?? null,
    dns: visao === "admin" ? dnsAdmin : dnsPublico,
    forcadoAtivo: Boolean(registro.forcadoAtivoEm),
    cloudflareHostnameId: registro.cloudflareHostnameId,
    instrucoes: montarInstrucoesDns(registro.dominio),
    rateLimited: extras?.rateLimited ?? false,
    unidades: registro.unidades.map((v) => ({
      id: v.unidade.id,
      nome: v.unidade.nome,
      nicho: v.unidade.nicho,
      slug: v.unidade.subdominio?.slug ?? null,
      vinculadoEm: v.vinculadoEm.toISOString(),
    })),
  };
}

async function registrarLog(opts: {
  dominioCustomId: string;
  de: DominioStatus | null;
  para: DominioStatus;
  origem: string;
  mensagem?: string | null;
}) {
  if (opts.de === opts.para && !opts.mensagem) return;
  await prisma.dominioStatusLog.create({
    data: {
      dominioCustomId: opts.dominioCustomId,
      de: opts.de,
      para: opts.para,
      origem: opts.origem,
      mensagem: opts.mensagem ?? null,
    },
  });
}

export async function sincronizarStatusDominio(
  dominioCustomId: string,
  opts?: {
    ignorarRateLimit?: boolean;
    origem?: string;
    respeitarForcado?: boolean;
    visao?: "cliente" | "admin";
  },
) {
  const origem = opts?.origem ?? "sistema";
  const visao = opts?.visao ?? (origem === "admin" ? "admin" : "cliente");
  const registro = await prisma.dominioCustom.findUnique({
    where: { id: dominioCustomId },
    include: includeDominio,
  });

  if (!registro) return null;

  if (registro.dominioStatus === DominioStatus.DESCONECTADO) {
    return serializarDominio(registro, { visao });
  }

  const agora = Date.now();
  const ultima = ultimaChecagem.get(dominioCustomId) ?? 0;
  if (!opts?.ignorarRateLimit && agora - ultima < RATE_LIMIT_MS) {
    return serializarDominio(registro, { rateLimited: true, visao });
  }
  ultimaChecagem.set(dominioCustomId, agora);

  const diagnostico = await consultarDnsDominio(registro.dominio);

  let sslAtivo: boolean | null = null;
  let erroCf: string | null = null;
  if (registro.cloudflareHostnameId) {
    try {
      const cfResult = await consultarCustomHostname(
        registro.cloudflareHostnameId,
      );
      const mapeado = mapearStatusCloudflare(cfResult);
      sslAtivo = mapeado.sslAtivo;
      if (mapeado.status === "ERRO") erroCf = mapeado.erroMsg;
    } catch (error) {
      console.error("[dominio] Cloudflare lookup:", error);
    }
  }

  let proximoStatus = statusAPartirDoDns(
    diagnostico,
    sslAtivo,
  ) as DominioStatus;

  const respeitarForcado = opts?.respeitarForcado !== false;
  if (
    respeitarForcado &&
    registro.forcadoAtivoEm &&
    origem === "cron" &&
    proximoStatus !== DominioStatus.ATIVO
  ) {
    await prisma.dominioCustom.update({
      where: { id: dominioCustomId },
      data: {
        dnsVerificadoEm: new Date(),
        dnsResultado: JSON.stringify(diagnostico),
        dominioErroMsg: diagnostico.resumo,
      },
    });
    return serializarDominio(
      {
        ...registro,
        dnsVerificadoEm: new Date(),
        dnsResultado: JSON.stringify(diagnostico),
      },
      { dns: diagnostico, visao },
    );
  }

  const novoConectadoEm =
    proximoStatus === DominioStatus.ATIVO && !registro.conectadoEm
      ? new Date()
      : registro.conectadoEm;

  const statusMudou = proximoStatus !== registro.dominioStatus;

  await prisma.dominioCustom.update({
    where: { id: dominioCustomId },
    data: {
      dominioStatus: proximoStatus,
      dominioErroMsg:
        proximoStatus === DominioStatus.ATIVO
          ? null
          : erroCf || diagnostico.resumo,
      conectadoEm: novoConectadoEm,
      dnsVerificadoEm: new Date(),
      dnsResultado: JSON.stringify(diagnostico),
      ...(proximoStatus === DominioStatus.ATIVO
        ? { forcadoAtivoEm: null, forcadoAtivoPor: null }
        : {}),
    },
  });

  if (statusMudou) {
    await registrarLog({
      dominioCustomId,
      de: registro.dominioStatus,
      para: proximoStatus,
      origem,
      mensagem: diagnostico.resumo,
    });
  }

  const atualizado = await prisma.dominioCustom.findUnique({
    where: { id: dominioCustomId },
    include: includeDominio,
  });
  return atualizado
    ? serializarDominio(atualizado, { dns: diagnostico, visao })
    : null;
}

export async function sincronizarDominiosPendentes(accountId: string) {
  const pendentes = await prisma.dominioCustom.findMany({
    where: {
      accountId,
      dominioStatus: {
        notIn: [DominioStatus.ATIVO, DominioStatus.DESCONECTADO],
      },
    },
    select: { id: true },
  });

  for (const item of pendentes) {
    try {
      await sincronizarStatusDominio(item.id, {
        origem: "page-load",
        respeitarForcado: false,
      });
    } catch (error) {
      console.error("[dominio] sync no carregamento:", error);
    }
  }
}

export async function verificarTodosDominios() {
  const dominios = await prisma.dominioCustom.findMany({
    where: { dominioStatus: { not: DominioStatus.DESCONECTADO } },
    select: { id: true, dominioStatus: true },
  });

  let mudaram = 0;
  let verificados = 0;

  for (const item of dominios) {
    try {
      const resultado = await sincronizarStatusDominio(item.id, {
        ignorarRateLimit: true,
        origem: "cron",
        respeitarForcado: true,
      });
      verificados += 1;
      if (resultado && resultado.status !== item.dominioStatus) mudaram += 1;
    } catch (error) {
      console.error("[dominio] lote:", error);
    }
  }

  return { total: dominios.length, verificados, mudaram };
}

export async function forcarDominioAtivo(
  dominioCustomId: string,
  autorId: string,
) {
  const registro = await prisma.dominioCustom.findUnique({
    where: { id: dominioCustomId },
    include: includeDominio,
  });
  if (!registro) return null;
  if (registro.dominioStatus === DominioStatus.DESCONECTADO) {
    throw new Error("Reconecte o domínio antes de forçar ativo.");
  }

  const agora = new Date();
  await prisma.dominioCustom.update({
    where: { id: dominioCustomId },
    data: {
      dominioStatus: DominioStatus.ATIVO,
      dominioErroMsg: null,
      conectadoEm: registro.conectadoEm ?? agora,
      forcadoAtivoEm: agora,
      forcadoAtivoPor: autorId,
    },
  });
  await registrarLog({
    dominioCustomId,
    de: registro.dominioStatus,
    para: DominioStatus.ATIVO,
    origem: "admin",
    mensagem: `Forçado por admin em ${agora.toISOString()}`,
  });

  const atualizado = await prisma.dominioCustom.findUnique({
    where: { id: dominioCustomId },
    include: includeDominio,
  });
  return atualizado ? serializarDominio(atualizado, { visao: "admin" }) : null;
}

export async function desconectarDominio(
  dominioCustomId: string,
  origem = "cliente",
) {
  const registro = await prisma.dominioCustom.findUnique({
    where: { id: dominioCustomId },
    select: {
      id: true,
      cloudflareHostnameId: true,
      dominioStatus: true,
    },
  });
  if (!registro) return null;

  if (registro.cloudflareHostnameId) {
    try {
      await removerCustomHostname(registro.cloudflareHostnameId);
    } catch (error) {
      console.error("[dominio] remover Cloudflare:", error);
    }
  }

  await prisma.$transaction([
    prisma.dominioUnidade.deleteMany({ where: { dominioCustomId } }),
    prisma.dominioCustom.update({
      where: { id: dominioCustomId },
      data: {
        dominioStatus: DominioStatus.DESCONECTADO,
        cloudflareHostnameId: null,
        dominioErroMsg: null,
        forcadoAtivoEm: null,
        forcadoAtivoPor: null,
      },
    }),
  ]);

  await registrarLog({
    dominioCustomId,
    de: registro.dominioStatus,
    para: DominioStatus.DESCONECTADO,
    origem,
    mensagem: "Domínio desconectado",
  });

  return true;
}

export async function reconectarDominio(dominioCustomId: string) {
  const registro = await prisma.dominioCustom.findUnique({
    where: { id: dominioCustomId },
  });
  if (!registro) return null;
  if (registro.dominioStatus !== DominioStatus.DESCONECTADO) {
    throw new Error("Domínio não está desconectado.");
  }

  let hostnameId: string | null = null;
  if (cloudflareCustomHostnameConfigurado()) {
    const cf = await criarCustomHostname(registro.dominio);
    hostnameId = cf.id;
  }

  await prisma.dominioCustom.update({
    where: { id: dominioCustomId },
    data: {
      dominioStatus: DominioStatus.PENDENTE,
      cloudflareHostnameId: hostnameId,
      dominioErroMsg: null,
      conectadoEm: null,
    },
  });
  await registrarLog({
    dominioCustomId,
    de: DominioStatus.DESCONECTADO,
    para: DominioStatus.PENDENTE,
    origem: "admin",
    mensagem: "Reconectado",
  });

  return sincronizarStatusDominio(dominioCustomId, {
    ignorarRateLimit: true,
    origem: "admin",
    respeitarForcado: false,
  });
}

export async function logsDoDominio(dominioCustomId: string) {
  return prisma.dominioStatusLog.findMany({
    where: { dominioCustomId },
    orderBy: { criadoEm: "desc" },
    take: 30,
  });
}

export async function capacidadeDominiosResposta(accountId: string) {
  const capacidade = await getCapacidadeDominios(accountId);
  const slotsPlano = capacidade.planoIncluiDominio ? 1 : 0;
  const slotsPacote = capacidade.dominiosExtras;

  return {
    total: capacidade.dominiosDisponiveis,
    usados: capacidade.dominiosUsados,
    disponiveis: Math.max(
      0,
      capacidade.dominiosDisponiveis - capacidade.dominiosUsados,
    ),
    doPlano: slotsPlano,
    dePacote: slotsPacote,
    usadosPlano: capacidade.dominiosPlanoUsados,
    usadosPacote: capacidade.dominiosPacoteUsados,
    excedente: capacidade.dominiosUsados > capacidade.dominiosDisponiveis,
  };
}
