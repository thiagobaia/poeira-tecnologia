import type { VarianteHome } from "@/components/home/nova/hero-cadastro";
import Image from "next/image";

const DOR: Record<
  VarianteHome,
  {
    titulo: string;
    /** width/height na proporção real do arquivo (evita aviso do next/image). */
    foto: { src: string; alt: string; width: number; height: number };
    texto: string;
  }
> = {
  /** Créditos em public/home/fotos/CREDITOS.md. */
  home: {
    titulo: "Você abriu um negócio pra ser dono. Hoje você é a recepcionista dele.",
    foto: {
      src: "/home/fotos/dores/dor-1-b.webp",
      alt: "Cabeleireira no balcão mexendo no tablet enquanto uma cliente é atendida ao fundo",
      width: 720,
      height: 481,
    },
    texto:
      "Responde WhatsApp entre um cliente e outro. Não sabe quem parou de vir. Fecha o mês sem saber pra onde foi o dinheiro.",
  },
  /** Créditos em public/landing/petshop/fotos/CREDITOS.md. */
  petshop: {
    titulo: "O tutor manda mensagem. Suas mãos estão num cachorro molhado.",
    foto: {
      src: "/landing/petshop/fotos/dor-b.webp",
      alt: "Mãos com chuveirinho dando banho num buldogue",
      width: 720,
      height: 540,
    },
    texto:
      "No passeio, são cinco coleiras na mão. No hotel, é o check-in de domingo à noite. Na tosa, é o pet que não para quieto. E a mensagem esperando.",
  },
  /** Créditos em public/landing/estetica/fotos/CREDITOS.md. */
  estetica: {
    titulo: "A cliente pergunta se tem horário. Suas mãos estão em outra cliente.",
    foto: {
      src: "/landing/estetica/fotos/dor.webp",
      alt: "Mãos de manicure com luvas pretas segurando a mão de uma cliente de unha vermelha",
      width: 720,
      height: 540,
    },
    texto:
      "Na unha, é o esmalte que não pode borrar. Na sobrancelha, é a pinça na mão. Na estética, é a ficha de anamnese no papel que ninguém acha. E a mensagem esperando.",
  },
  /** Créditos em public/landing/barbearia/fotos/CREDITOS.md. */
  barbearia: {
    titulo: "O cliente pergunta se tem horário. Sua mão está na navalha.",
    foto: {
      src: "/landing/barbearia/fotos/dominio.webp",
      alt: "Barbeiro cortando o cabelo de um cliente sentado na cadeira",
      width: 1920,
      height: 1100,
    },
    texto: "Entre um corte e outro, a mensagem fica esperando. E o cliente marca em outro lugar.",
  },
};

/** A dor: uma frase, uma foto, um parágrafo. */
export function Dores({ variante = "home" }: { variante?: VarianteHome }) {
  const dor = DOR[variante];
  return (
    <section className="nh-sec nh-sec--dor" aria-labelledby="nh-dor-titulo">
      <h2 id="nh-dor-titulo" className="nh-sec__h">
        {dor.titulo}
      </h2>
      <div className="nh-sec__foto">
        <Image
          src={dor.foto.src}
          alt={dor.foto.alt}
          width={dor.foto.width}
          height={dor.foto.height}
          sizes="(max-width: 760px) 100vw, 720px"
          loading="lazy"
        />
      </div>
      <p className="nh-sec__p">{dor.texto}</p>
      <p className="nh-sec__ponte">Agora imagina o contrário.</p>
    </section>
  );
}
