"use client";

import { loginTenant, type TenantLoginState } from "@/actions/tenant-auth";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";

const initialState: TenantLoginState = {
  success: false,
  message: "",
};

export function useTenantLogin(tenantSlug: string) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    loginTenant.bind(null, tenantSlug),
    initialState,
  );

  useEffect(() => {
    if (state.success) {
      toast.success("Login realizado com sucesso!");
      router.push("/painel");
      router.refresh();
      return;
    }

    if (state.message) {
      toast.error(state.message);
    }
  }, [state, router]);

  return {
    state,
    formAction,
    isPending,
    fieldErrors: state.fieldErrors ?? {},
  };
}
