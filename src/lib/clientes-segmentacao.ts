import type { OrigemCadastro } from "@/generated/prisma/client";

export const ORIGEM_CADASTRO_LABELS: Record<OrigemCadastro, string> = {
  APP: "App",
  RECEPCAO: "Recepção",
};

export type ClienteSegmento = "todos" | "melhores" | "sumidos" | "nao-voltaram";

export const CLIENTE_SEGMENTO_LABELS: Record<ClienteSegmento, string> = {
  todos: "Todos",
  melhores: "Melhores clientes",
  sumidos: "Clientes sumidos",
  "nao-voltaram": "Vieram 1 vez",
};
