import { prisma } from "@/lib/prisma";
import { normalizeUploadPublicUrl } from "@/lib/uploads";

export type PerfilUsuarioConfig = {
  nome: string;
  sobrenome: string | null;
  email: string;
  telefone: string | null;
  fotoPerfil: string | null;
};

export type DadosPessoaisConfig = {
  cpf: string | null;
  telefone: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  estado: string | null;
};

export const DADOS_PESSOAIS_VAZIOS: DadosPessoaisConfig = {
  cpf: null,
  telefone: null,
  cep: null,
  logradouro: null,
  numero: null,
  complemento: null,
  bairro: null,
  cidade: null,
  estado: null,
};

export async function carregarDadosConfiguracoesConta(opts: {
  userId: string;
  accountId: string | null;
  emailFallback?: string;
}): Promise<{
  perfilUsuario: PerfilUsuarioConfig;
  dadosPessoais: DadosPessoaisConfig;
}> {
  const [dbUser, account] = await Promise.all([
    prisma.user.findUnique({
      where: { id: opts.userId },
      select: {
        nome: true,
        sobrenome: true,
        email: true,
        telefone: true,
        fotoPerfil: true,
      },
    }),
    opts.accountId
      ? prisma.account.findUnique({
          where: { id: opts.accountId },
          select: {
            cpf: true,
            telefone: true,
            cep: true,
            logradouro: true,
            numero: true,
            complemento: true,
            bairro: true,
            cidade: true,
            estado: true,
          },
        })
      : Promise.resolve(null),
  ]);

  return {
    perfilUsuario: {
      nome: dbUser?.nome ?? "",
      sobrenome: dbUser?.sobrenome ?? null,
      email: dbUser?.email ?? opts.emailFallback ?? "",
      telefone: dbUser?.telefone ?? null,
      fotoPerfil: normalizeUploadPublicUrl(dbUser?.fotoPerfil) ?? null,
    },
    dadosPessoais: account
      ? {
          cpf: account.cpf,
          telefone: account.telefone,
          cep: account.cep,
          logradouro: account.logradouro,
          numero: account.numero,
          complemento: account.complemento,
          bairro: account.bairro,
          cidade: account.cidade,
          estado: account.estado,
        }
      : DADOS_PESSOAIS_VAZIOS,
  };
}
