"use server";

import bcrypt from "bcryptjs";
import { requireComercialOuAdmin } from "@/lib/campanhas";
import {
  parsePreferenciasComercial,
  type PreferenciasComercial,
} from "@/lib/comercial-preferencias";
import { enviarEmail } from "@/lib/email";
import { isTemaPanel, type TemaPanel } from "@/lib/panel-theme";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export type ConfigActionState = {
  success: boolean;
  message: string;
};

const TIPO_VERIFICACAO = "VERIFICACAO_EMAIL";

async function profissionalDaSessao() {
  const sessao = await requireComercialOuAdmin();
  const profissional = await prisma.profissionalPlataforma.findFirst({
    where: { userId: sessao.userId, ativo: true },
  });
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: sessao.userId },
    select: {
      id: true,
      nome: true,
      email: true,
      fotoPerfil: true,
      temaPanel: true,
      temaEscuro: true,
    },
  });
  return { sessao, profissional, user };
}

/** Envia código de 6 dígitos para o novo e-mail (antes de trocar). */
export async function enviarCodigoNovoEmailComercial(
  novoEmail: string,
): Promise<ConfigActionState> {
  await requireComercialOuAdmin();
  const email = novoEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, message: "E-mail inválido." };
  }

  const existente = await prisma.user.findUnique({ where: { email } });
  if (existente) {
    return { success: false, message: "Este e-mail já está em uso." };
  }

  const codigo = Math.floor(100000 + Math.random() * 900000).toString();
  const expiraEm = new Date(Date.now() + 10 * 60 * 1000);

  await prisma.emailVerificationCode.upsert({
    where: { email_tipo: { email, tipo: TIPO_VERIFICACAO } },
    update: { codigo, expiraEm, usado: false, tentativas: 0, tokenReset: null },
    create: {
      email,
      codigo,
      tipo: TIPO_VERIFICACAO,
      expiraEm,
      usado: false,
    },
  });

  await enviarEmail({
    para: email,
    assunto: "Confirme seu novo e-mail — Poeira Tecnologia",
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#1F5C3F">Confirmação de e-mail</h2>
        <p>Use o código abaixo para confirmar a troca de e-mail no painel Comercial:</p>
        <div style="font-size:36px;font-weight:bold;letter-spacing:8px;text-align:center;padding:24px;background:#f4f4f4;border-radius:8px;margin:24px 0">
          ${codigo}
        </div>
        <p style="color:#666;font-size:14px">Expira em 10 minutos.</p>
      </div>
    `,
  });

  return { success: true, message: "Código enviado para o novo e-mail." };
}

export async function salvarPerfilComercial(
  _prev: ConfigActionState,
  formData: FormData,
): Promise<ConfigActionState> {
  const { profissional, user } = await profissionalDaSessao();
  const nome = String(formData.get("nome") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const codigo = String(formData.get("codigoEmail") ?? "").trim();

  if (!nome) return { success: false, message: "Informe o nome." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, message: "E-mail inválido." };
  }

  const emailMudou = email !== user.email.toLowerCase();

  if (emailMudou) {
    if (!/^\d{6}$/.test(codigo)) {
      return {
        success: false,
        message: "Para trocar o e-mail, informe o código de 6 dígitos enviado.",
      };
    }
    const record = await prisma.emailVerificationCode.findUnique({
      where: { email_tipo: { email, tipo: TIPO_VERIFICACAO } },
    });
    if (!record || record.usado || record.expiraEm < new Date()) {
      return { success: false, message: "Código inválido ou expirado." };
    }
    if (record.codigo !== codigo) {
      return { success: false, message: "Código incorreto." };
    }
    const emUso = await prisma.user.findFirst({
      where: { email, NOT: { id: user.id } },
    });
    if (emUso) {
      return { success: false, message: "Este e-mail já está em uso." };
    }
    await prisma.emailVerificationCode.update({
      where: { email_tipo: { email, tipo: TIPO_VERIFICACAO } },
      data: { usado: true },
    });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { nome, ...(emailMudou ? { email } : {}) },
  });

  if (profissional) {
    await prisma.profissionalPlataforma.update({
      where: { id: profissional.id },
      data: {
        nome,
        ...(emailMudou ? { email } : {}),
      },
    });
  }

  revalidatePath("/comercial/configuracoes");
  revalidatePath("/comercial");
  return {
    success: true,
    message: emailMudou
      ? "Perfil e e-mail atualizados."
      : "Perfil atualizado.",
  };
}

export async function trocarSenhaComercial(
  _prev: ConfigActionState,
  formData: FormData,
): Promise<ConfigActionState> {
  const { user } = await profissionalDaSessao();
  const senhaAtual = String(formData.get("senhaAtual") ?? "");
  const novaSenha = String(formData.get("novaSenha") ?? "");
  const confirmar = String(formData.get("confirmarSenha") ?? "");

  if (novaSenha.length < 8) {
    return {
      success: false,
      message: "A nova senha precisa ter ao menos 8 caracteres.",
    };
  }
  if (novaSenha !== confirmar) {
    return {
      success: false,
      message: "A confirmação não confere com a nova senha.",
    };
  }

  const completo = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { senha: true },
  });
  const ok = await bcrypt.compare(senhaAtual, completo.senha);
  if (!ok) {
    return { success: false, message: "Senha atual incorreta." };
  }

  const hash = await bcrypt.hash(novaSenha, 12);
  await prisma.user.update({
    where: { id: user.id },
    data: { senha: hash },
  });

  return { success: true, message: "Senha alterada com sucesso." };
}

export async function salvarNotificacoesComercial(
  _prev: ConfigActionState,
  formData: FormData,
): Promise<ConfigActionState> {
  const { profissional } = await profissionalDaSessao();
  if (!profissional) {
    return {
      success: false,
      message:
        "Preferências de notificação disponíveis só para profissionais Comercial.",
    };
  }

  const atuais = parsePreferenciasComercial(profissional.preferencias);
  const next: PreferenciasComercial = {
    ...atuais,
    emailCampanhaAprovada: formData.get("emailCampanhaAprovada") === "1",
    emailRevisaoSolicitada: formData.get("emailRevisaoSolicitada") === "1",
    emailCampanhaAprovadaOutros:
      formData.get("emailCampanhaAprovadaOutros") === "1",
    emailRelatorioSemanal: formData.get("emailRelatorioSemanal") === "1",
    emailChamadoEncaminhado:
      formData.get("emailChamadoEncaminhado") === "1",
  };

  await prisma.profissionalPlataforma.update({
    where: { id: profissional.id },
    data: { preferencias: next },
  });

  revalidatePath("/comercial/configuracoes");
  return { success: true, message: "Preferências de notificação salvas." };
}

/**
 * Salva localização (cidade, estado, latitude, longitude) do profissional.
 * Usada pelo card de clima no dashboard `/comercial`.
 */
export async function salvarLocalizacaoComercial(
  _prev: ConfigActionState,
  formData: FormData,
): Promise<ConfigActionState> {
  const { profissional } = await profissionalDaSessao();
  if (!profissional) {
    return {
      success: false,
      message: "Localização disponível só para profissionais Comercial.",
    };
  }

  const cidade = String(formData.get("cidade") ?? "").trim();
  const estado = String(formData.get("estado") ?? "").trim().toUpperCase();
  const latRaw = String(formData.get("latitude") ?? "").trim();
  const lonRaw = String(formData.get("longitude") ?? "").trim();
  const limpar = formData.get("limparLocalizacao") === "1";

  if (limpar) {
    await prisma.profissionalPlataforma.update({
      where: { id: profissional.id },
      data: { cidade: null, estado: null, latitude: null, longitude: null },
    });
    revalidatePath("/comercial/configuracoes");
    revalidatePath("/comercial");
    return { success: true, message: "Localização removida." };
  }

  if (!cidade) {
    return { success: false, message: "Informe a cidade." };
  }
  if (estado && !/^[A-Z]{2}$/.test(estado)) {
    return {
      success: false,
      message: "UF deve ter 2 letras (ex.: SP).",
    };
  }

  const latitude = latRaw ? Number(latRaw) : null;
  const longitude = lonRaw ? Number(lonRaw) : null;
  const coordsValidas =
    latitude != null &&
    Number.isFinite(latitude) &&
    longitude != null &&
    Number.isFinite(longitude);

  await prisma.profissionalPlataforma.update({
    where: { id: profissional.id },
    data: {
      cidade,
      estado: estado || null,
      latitude: coordsValidas ? latitude : null,
      longitude: coordsValidas ? longitude : null,
    },
  });

  revalidatePath("/comercial/configuracoes");
  revalidatePath("/comercial");
  return {
    success: true,
    message: coordsValidas
      ? "Localização atualizada com coordenadas exatas."
      : "Localização salva. O clima será resolvido pela cidade.",
  };
}

export async function salvarAparenciaComercial(
  _prev: ConfigActionState,
  formData: FormData,
): Promise<ConfigActionState> {
  const { user, profissional } = await profissionalDaSessao();
  const temaRaw = String(formData.get("tema") ?? "claro");
  const idioma = String(formData.get("idioma") ?? "pt-BR");
  const densidadeRaw = String(formData.get("densidade") ?? "confortavel");
  const densidade =
    densidadeRaw === "compacto" || densidadeRaw === "espacoso"
      ? (densidadeRaw as "compacto" | "espacoso")
      : "confortavel";

  if (!isTemaPanel(temaRaw)) {
    return { success: false, message: "Tema inválido." };
  }
  const tema: TemaPanel = temaRaw;

  await prisma.user.update({
    where: { id: user.id },
    data: {
      temaPanel: tema,
      temaEscuro: tema === "escuro",
    },
  });

  if (profissional) {
    const atuais = parsePreferenciasComercial(profissional.preferencias);
    await prisma.profissionalPlataforma.update({
      where: { id: profissional.id },
      data: {
        preferencias: { ...atuais, idioma, densidade },
      },
    });
  }

  revalidatePath("/comercial/configuracoes");
  revalidatePath("/comercial");
  return { success: true, message: "Aparência atualizada." };
}
