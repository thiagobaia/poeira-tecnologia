import { permanentRedirect } from "next/navigation";

/** O cadastro de afiliado agora fica no topo de /afiliados (cadastro rápido). */
export default function AfiliadoCadastroPage() {
  permanentRedirect("/afiliados");
}
