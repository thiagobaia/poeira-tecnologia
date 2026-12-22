import { getRootDomain } from "@/lib/tenant";

export function getInstitutionalPrecosUrl() {
  if (process.env.NODE_ENV === "development") {
    return "http://localhost:3000/planos";
  }

  return `https://${getRootDomain()}/planos`;
}

export function getInstitutionalDashboardUrl() {
  if (process.env.NODE_ENV === "development") {
    return "http://localhost:3000/dashboard";
  }

  return `https://${getRootDomain()}/dashboard`;
}

export function getInstitutionalSuporteUrl() {
  if (process.env.NODE_ENV === "development") {
    return "http://localhost:3000/dashboard?aba=suporte";
  }

  return `https://${getRootDomain()}/dashboard?aba=suporte`;
}

export function getInstitutionalCheckoutUrl(planId: string) {
  if (process.env.NODE_ENV === "development") {
    return `http://localhost:3000/checkout/${planId}`;
  }

  return `https://${getRootDomain()}/checkout/${planId}`;
}
