"use server";

import { signIn } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  INVALID_CREDENTIALS_MESSAGE,
  validateTenantCredentials,
} from "@/lib/tenant-auth";
import { loginSchema } from "@/lib/validations/auth";
import { AuthError } from "next-auth";

export type TenantLoginState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export async function loginTenant(
  tenantSlug: string,
  _prevState: TenantLoginState,
  formData: FormData,
): Promise<TenantLoginState> {
  const raw = {
    email: formData.get("email"),
    senha: formData.get("senha"),
  };

  const parsed = loginSchema.safeParse(raw);

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { email, senha } = parsed.data;
  const normalizedSlug = tenantSlug.trim().toLowerCase();

  const credentialsValid = await validateTenantCredentials(
    email,
    senha,
    normalizedSlug,
  );

  if (!credentialsValid) {
    return {
      success: false,
      message: INVALID_CREDENTIALS_MESSAGE,
    };
  }

  try {
    await signIn("credentials", {
      email,
      senha,
      tenantSlug: normalizedSlug,
      redirect: false,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        success: false,
        message: INVALID_CREDENTIALS_MESSAGE,
      };
    }

    throw error;
  }

  // Primeiro login do dono na unidade: o guia da página pública some de vez.
  await prisma.unidade
    .updateMany({
      where: {
        accountId: credentialsValid.account.id,
        subdominio: { slug: normalizedSlug },
        dicaSitePublicoVistaEm: null,
      },
      data: { dicaSitePublicoVistaEm: new Date() },
    })
    .catch(() => undefined);

  return {
    success: true,
    message: "",
  };
}
