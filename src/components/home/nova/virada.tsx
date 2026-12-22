import type { VarianteHome } from "@/components/home/nova/hero-cadastro";
import { SitePreview } from "@/components/home/nova/site-preview";

const VIRADA: Record<
  VarianteHome,
  { titulo: string; destaque?: string; texto: string; nota?: string }
> = {
  home: {
    titulo: "Você atendendo. O resto acontecendo sozinho.",
    texto:
      "Seu cliente marca pelo seu link. A comissão de cada profissional fecha sozinha. O relatório do mês chega pronto.",
  },
  petshop: {
    titulo: "Você cuida dos pets. O resto acontece sozinho.",
    destaque:
      "Banho, passeio em grupo ou diária de hotel: a agenda já vem do jeito que você trabalha.",
    texto:
      "O tutor marca pelo seu link. O alerta de cada pet aparece na agenda antes de ele chegar. O pacote de banhos faz o tutor voltar toda semana.",
    nota: "App para o tutor: em breve.",
  },
  estetica: {
    titulo: "Você cuida da cliente. O resto acontece sozinho.",
    destaque:
      "Corte, limpeza de pele, unha ou cílios: a agenda já vem do jeito que você trabalha.",
    texto:
      "A cliente marca pelo seu link. A anamnese e o termo de cada uma ficam guardados, sem papel. O pacote de sessões faz ela voltar até o fim do tratamento.",
  },
  barbearia: {
    titulo: "Você corta. O resto acontece sozinho.",
    texto:
      "O cliente marca pelo seu link, o horário cai na agenda do barbeiro certo, e a comissão já sai calculada.",
  },
};

/** A virada: o mesmo preview do hero, com o nome e o tema que a pessoa digitou. */
export function Virada({ variante = "home" }: { variante?: VarianteHome }) {
  const v = VIRADA[variante];
  return (
    <section className="nh-sec nh-sec--virada" aria-labelledby="nh-virada-titulo">
      <h2 id="nh-virada-titulo" className="nh-sec__h">
        {v.titulo}
      </h2>
      <div className="nh-sec__preview">
        <SitePreview />
      </div>
      {v.destaque ? (
        <p className="nh-sec__p">
          <strong>{v.destaque}</strong>
        </p>
      ) : null}
      <p className="nh-sec__p">{v.texto}</p>
      {v.nota ? <p className="nh-sec__nota">{v.nota}</p> : null}
      <p className="nh-sec__ponte">E quanto custa ter tudo isso?</p>
    </section>
  );
}
