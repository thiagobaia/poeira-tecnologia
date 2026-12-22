/**
 * Stub do Mercado Pago para `scripts/simular-fluxos-billing.ts`.
 * Ativar com BILLING_E2E_STUB_MP=1. Nunca ligado em produção.
 */

export type E2eStubPreapproval = {
  id: string;
  status: string;
  external_reference?: string | null;
  next_payment_date?: string | null;
  auto_recurring?: { transaction_amount?: number };
};

export type E2eStubPayment = {
  id: string;
  status: string;
  status_detail: string;
  transaction_amount?: number;
  external_reference?: string | null;
  metadata?: Record<string, unknown>;
  date_approved?: string | null;
  point_of_interaction?: { type?: string };
};

type StubStore = {
  preapprovals: Map<string, E2eStubPreapproval>;
  payments: Map<string, E2eStubPayment>;
  cancelledIds: Set<string>;
  createdPreapprovalSeq: number;
};

const g = globalThis as unknown as {
  __plataformaBillingE2eStub?: StubStore;
};

function store(): StubStore {
  if (!g.__plataformaBillingE2eStub) {
    g.__plataformaBillingE2eStub = {
      preapprovals: new Map(),
      payments: new Map(),
      cancelledIds: new Set(),
      createdPreapprovalSeq: 0,
    };
  }
  return g.__plataformaBillingE2eStub;
}

export function billingE2eStubAtivo(): boolean {
  return process.env.BILLING_E2E_STUB_MP === "1";
}

export function e2eStubReset(): void {
  const s = store();
  s.preapprovals.clear();
  s.payments.clear();
  s.cancelledIds.clear();
  s.createdPreapprovalSeq = 0;
}

export function e2eStubSeedPreapproval(pa: E2eStubPreapproval): void {
  store().preapprovals.set(pa.id, { ...pa });
  if (pa.status === "cancelled" || pa.status === "canceled") {
    store().cancelledIds.add(pa.id);
  }
}

export function e2eStubSeedPayment(p: E2eStubPayment): void {
  store().payments.set(String(p.id), { ...p });
}

export function e2eStubGetPreapproval(
  id: string,
): E2eStubPreapproval | null {
  return store().preapprovals.get(id) ?? null;
}

export function e2eStubGetPayment(id: string): E2eStubPayment | null {
  return store().payments.get(String(id)) ?? null;
}

export function e2eStubCancelPreapproval(id: string): void {
  const s = store();
  s.cancelledIds.add(id);
  const existing = s.preapprovals.get(id);
  if (existing) {
    s.preapprovals.set(id, { ...existing, status: "cancelled" });
  } else {
    s.preapprovals.set(id, { id, status: "cancelled" });
  }
}

export function e2eStubWasCancelled(id: string): boolean {
  return store().cancelledIds.has(id);
}

export function e2eStubListAuthorized(accountId: string): {
  id: string;
  status: string;
  externalReference: string | null;
  reason: string | null;
  dateCreated: string | null;
}[] {
  const prefix = `e2e:${accountId}:`;
  const out: {
    id: string;
    status: string;
    externalReference: string | null;
    reason: string | null;
    dateCreated: string | null;
  }[] = [];
  for (const pa of store().preapprovals.values()) {
    const st = (pa.status ?? "").toLowerCase();
    if (st !== "authorized" && st !== "pending") continue;
    const ref = pa.external_reference ?? "";
    if (
      ref.includes(accountId) ||
      pa.id.startsWith(prefix) ||
      pa.id.includes(accountId.slice(0, 8))
    ) {
      out.push({
        id: pa.id,
        status: pa.status,
        externalReference: pa.external_reference ?? null,
        reason: null,
        dateCreated: null,
      });
    }
  }
  return out;
}

export function e2eStubCreatePreapproval(opts: {
  accountId: string;
  subscriptionId: string;
  status?: string;
  nextPaymentDate?: string | null;
  amount?: number;
}): E2eStubPreapproval {
  const s = store();
  s.createdPreapprovalSeq += 1;
  const id = `e2e-pa-${opts.accountId.slice(0, 8)}-${s.createdPreapprovalSeq}`;
  const pa: E2eStubPreapproval = {
    id,
    status: opts.status ?? "authorized",
    external_reference: `${opts.accountId}|${opts.subscriptionId}`,
    next_payment_date: opts.nextPaymentDate ?? null,
    auto_recurring: { transaction_amount: opts.amount },
  };
  s.preapprovals.set(id, pa);
  return pa;
}

export function e2eStubUpdatePreapprovalAmount(
  id: string,
  amount: number,
): void {
  const existing = store().preapprovals.get(id);
  if (!existing) return;
  store().preapprovals.set(id, {
    ...existing,
    auto_recurring: {
      ...(existing.auto_recurring ?? {}),
      transaction_amount: amount,
    },
  });
}

export function e2eStubSetPreapprovalStatus(
  id: string,
  status: string,
): void {
  const existing = store().preapprovals.get(id);
  if (existing) {
    store().preapprovals.set(id, { ...existing, status });
  } else {
    store().preapprovals.set(id, { id, status });
  }
}

export function e2eStubSetPreapprovalNextPayment(
  id: string,
  nextPaymentDate: string,
): void {
  const existing = store().preapprovals.get(id);
  if (!existing) return;
  store().preapprovals.set(id, {
    ...existing,
    next_payment_date: nextPaymentDate,
  });
}
