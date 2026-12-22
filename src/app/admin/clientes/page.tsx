import { redirect } from "next/navigation";

type Props = { searchParams: Promise<{ status?: string; busca?: string }> };

export default async function AdminClientesRedirect({ searchParams }: Props) {
  const { status, busca } = await searchParams;
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (busca) params.set("busca", busca);
  const qs = params.toString();
  redirect(qs ? `/admin/contas?${qs}` : "/admin/contas");
}
