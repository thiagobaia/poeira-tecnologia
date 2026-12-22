import { redirect } from "next/navigation";

type Props = {
  searchParams: Promise<{ painel?: string; nicho?: string; busca?: string }>;
};

export default async function AdminAprendizadoRedirect({ searchParams }: Props) {
  const { painel, nicho, busca } = await searchParams;
  const params = new URLSearchParams();
  if (painel) params.set("painel", painel);
  if (nicho) params.set("nicho", nicho);
  if (busca) params.set("busca", busca);
  const qs = params.toString();
  redirect(qs ? `/admin/conteudo?${qs}` : "/admin/conteudo");
}
