import { MARCA } from "@/marca";
import { headers } from "next/headers";

export const RAZAO_SOCIAL_PLATAFORMA = MARCA.empresa;
export const CNPJ_PLATAFORMA = MARCA.documento;
export const SEDE_PLATAFORMA = MARCA.cidade;
export const EMAIL_DPO_PLATAFORMA = MARCA.email;
export const FORO_PLATAFORMA = MARCA.cidade;
export const LEGAL_ATUALIZADO_EM = MARCA.geradoEm;
export const VERSAO_TERMOS_ATUAL = "1.0";

/** IP do titular a partir dos headers da requisição. */
export async function ipDaRequisicao(): Promise<string | null> {
  const lista = await headers();
  const encaminhado = lista.get("x-forwarded-for");
  if (encaminhado) return encaminhado.split(",")[0]?.trim() ?? null;
  return lista.get("x-real-ip");
}
