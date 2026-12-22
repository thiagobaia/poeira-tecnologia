import "server-only";

import { existsSync } from "node:fs";
import path from "node:path";
import { catalogoModulos, GIF_MODULO, type ModuloId } from "@/lib/modulos-unidade";

/** Módulos cujo GIF já está em /public — evita 404 pedindo arquivo que não existe. */
export function modulosComGif(nicho?: string | null): ModuloId[] {
  return catalogoModulos(nicho).map((m) => m.id).filter((id) =>
    existsSync(path.join(process.cwd(), "public", GIF_MODULO(id))),
  );
}
