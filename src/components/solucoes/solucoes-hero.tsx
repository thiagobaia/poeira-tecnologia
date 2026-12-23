import { HeroPublico, type FotoPublica } from "@/components/publico/pagina-publica";
import { isNichoSelecionavelNoCadastro, nomesDosNichos, type NichoValue } from "@/lib/nicho";
import { ArrowRight, PawPrint, Scissors, Sparkles } from "lucide-react";
import Link from "next/link";

type NichoCard = {
  nicho: NichoValue;
  nome: string;
  href: string;
  Icon: typeof Scissors;
};

/** Mesmos ícones do menu Soluções e dos slugs de segmento (tesoura, pata, sparkles). */
const NICHOS: NichoCard[] = [
  {
    nicho: "BARBEARIA",
    nome: "Barbearia",
    href: "/sistema-para-barbearia",
    Icon: Scissors,
  },
  {
    nicho: "PETSHOP",
    nome: "Pet shop",
    href: "/sistema-para-pet-shop",
    Icon: PawPrint,
  },
  {
    nicho: "ESTETICA",
    nome: "Estética e Beleza",
    href: "/sistema-para-estetica",
    Icon: Sparkles,
  },
];

/** Profissionais dos segmentos ligados. As cinco primeiras são as dos três juntos; o resto completa quando há menos. */
const FOTOS: (FotoPublica & { nicho: NichoValue })[] = [
  { nicho: "BARBEARIA", src: "/home/fotos/barbearia.webp", alt: "Barbeiro cortando o cabelo de um cliente", legenda: "Barbearia" },
  { nicho: "PETSHOP", src: "/landing/petshop/fotos/hero-1-a.webp", alt: "Profissional secando e escovando um cachorro", legenda: "Banho e tosa" },
  { nicho: "ESTETICA", src: "/landing/estetica/fotos/hero-2.webp", alt: "Esteticista aplicando máscara facial numa cliente", legenda: "Estética" },
  { nicho: "PETSHOP", src: "/landing/petshop/fotos/hero-2-a.webp", alt: "Passeador com quatro cachorros na coleira", legenda: "Dog walker" },
  { nicho: "ESTETICA", src: "/landing/estetica/fotos/hero-3.webp", alt: "Manicure pintando as unhas de uma cliente", legenda: "Unhas" },
  { nicho: "ESTETICA", src: "/landing/estetica/fotos/hero-1.webp", alt: "Cabeleireira penteando o cabelo de uma cliente no salão", legenda: "Salão" },
  { nicho: "PETSHOP", src: "/landing/petshop/fotos/hero-3-a.webp", alt: "Cachorros juntos num espaço de creche", legenda: "Creche" },
  { nicho: "BARBEARIA", src: "/landing/barbearia/fotos/entrada-pronto.webp", alt: "Barbeiro cortando o cabelo de um cliente", legenda: "Corte" },
  { nicho: "BARBEARIA", src: "/landing/barbearia/fotos/quiz.webp", alt: "Barbeiro sorrindo com a tesoura na mão", legenda: "Equipe" },
  { nicho: "BARBEARIA", src: "/landing/barbearia/fotos/entrada-ajustes.webp", alt: "Barbeiro acertando o corte de um cliente", legenda: "Acabamento" },
  { nicho: "PETSHOP", src: "/home/fotos/petshop.webp", alt: "Tosador cuidando de um cachorro", legenda: "Tosa" },
  { nicho: "ESTETICA", src: "/home/fotos/estetica.webp", alt: "Profissional de beleza atendendo uma cliente", legenda: "Beleza" },
];

/**
 * Hero de /planos: o sistema por segmento ou só a Central, com as fotos de
 * quem usa. Os segmentos só aparecem com cadastro habilitado no admin.
 */
export function SolucoesHero({
  nichosDisponiveis,
}: {
  /** Nichos habilitados no admin (Configurações > Geral). */
  nichosDisponiveis: string[];
}) {
  const nichos = NICHOS.filter((n) =>
    isNichoSelecionavelNoCadastro(n.nicho, nichosDisponiveis),
  );

  const fotos = FOTOS.filter((f) => nichos.some((n) => n.nicho === f.nicho)).slice(0, 5);

  return (
    <div className="pp">
      <HeroPublico
        eyebrow="Planos e preços"
        titulo={
          <>
            Um plano pro seu negócio. <span className="pp-destaque">Tudo no mesmo sistema.</span>
          </>
        }
        sub={`O sistema completo para ${nomesDosNichos(nichosDisponiveis)}, do agendamento ao financeiro. Os preços estão logo abaixo.`}
        fotos={fotos.map(({ src, alt, legenda }) => ({ src, alt, legenda }))}
      >
        <ul className="pp-nichos">
          {nichos.map(({ nicho, nome, href, Icon }) => (
            <li key={nicho}>
              <Link href={href} className="pp-nicho">
                <span className="pp-icone">
                  <Icon aria-hidden size={22} />
                </span>
                <span className="pp-nicho__nome">{nome}</span>
                <ArrowRight aria-hidden size={20} className="pp-nicho__seta" />
              </Link>
            </li>
          ))}
        </ul>
      </HeroPublico>
    </div>
  );
}
