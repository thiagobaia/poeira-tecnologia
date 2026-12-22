import "server-only";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

import type { ChaveAgente } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Chaves dos agentes externos. A chave é `kor_ag_` + 32 bytes aleatórios;
 * só o SHA-256 dela fica no banco, e ela aparece uma vez, na criação.
 */

const PREFIXO = "kor_ag_";
const CACHE_TTL_MS = 45_000;

type CacheEntrada = { chave: ChaveAgente; expiraEm: number };
const cachePorHash = new Map<string, CacheEntrada>();

export function hashChave(chave: string): string {
  return createHash("sha256").update(chave, "utf8").digest("hex");
}

export function gerarChave(): { chave: string; prefixo: string; hash: string } {
  const chave = `${PREFIXO}${randomBytes(32).toString("base64url")}`;
  return { chave, prefixo: chave.slice(0, PREFIXO.length + 6), hash: hashChave(chave) };
}

/** Invalida o cache depois de desativar/mudar escopos no admin. */
export function invalidarCacheChave(opts?: { hash?: string; id?: string }) {
  if (!opts?.hash && !opts?.id) {
    cachePorHash.clear();
    return;
  }
  for (const [h, e] of cachePorHash) {
    if ((opts.hash && h === opts.hash) || (opts.id && e.chave.id === opts.id)) cachePorHash.delete(h);
  }
}

function lembrar(hash: string, chave: ChaveAgente) {
  cachePorHash.set(hash, { chave, expiraEm: Date.now() + CACHE_TTL_MS });
  if (cachePorHash.size > 500) {
    const agora = Date.now();
    for (const [k, v] of cachePorHash) if (v.expiraEm < agora) cachePorHash.delete(k);
  }
}

/** Lê `Authorization: Bearer kor_ag_…` e devolve a chave ativa, ou null. */
export async function chaveDoCabecalho(authorization: string | null): Promise<ChaveAgente | null> {
  const m = authorization?.match(/^Bearer\s+(kor_ag_[A-Za-z0-9_-]{20,100})\s*$/);
  if (!m) return null;
  const hash = hashChave(m[1]!);

  const cached = cachePorHash.get(hash);
  if (cached && cached.expiraEm > Date.now()) {
    if (!cached.chave.ativo) return null;
    marcarUltimoUso(cached.chave);
    return cached.chave;
  }

  const chave = await prisma.chaveAgente.findUnique({ where: { hash } });
  if (!chave || !chave.ativo) {
    cachePorHash.delete(hash);
    return null;
  }
  // A busca já é pelo hash; a comparação em tempo constante é só por garantia.
  if (!timingSafeEqual(Buffer.from(chave.hash, "hex"), Buffer.from(hash, "hex"))) return null;
  lembrar(hash, chave);
  marcarUltimoUso(chave);
  return chave;
}

function marcarUltimoUso(chave: ChaveAgente) {
  if (chave.ultimoUsoEm && Date.now() - chave.ultimoUsoEm.getTime() <= 60_000) return;
  chave.ultimoUsoEm = new Date();
  void prisma.chaveAgente.update({ where: { id: chave.id }, data: { ultimoUsoEm: chave.ultimoUsoEm } }).catch(() => {});
}
