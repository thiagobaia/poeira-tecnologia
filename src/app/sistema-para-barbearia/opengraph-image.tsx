import { OG_ALT, OG_SIZE, renderOgBarbearia } from "./og-arte";

export const alt = OG_ALT;
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOgBarbearia();
}
