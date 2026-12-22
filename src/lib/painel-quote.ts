const FRASES_MOTIVACIONAIS = [
  "Cada cliente satisfeito é o melhor marketing que existe.",
  "Excelência não é um ato, é um hábito.",
  "O sucesso é a soma de pequenos esforços repetidos dia após dia.",
  "Quem cuida bem do cliente nunca fica sem trabalho.",
  "A qualidade do atendimento define o futuro do seu negócio.",
  "Grandes resultados começam com pequenas atitudes consistentes.",
  "Seu negócio cresce na mesma medida em que você cuida das pessoas.",
  "Um sorriso sincero abre mais portas do que qualquer desconto.",
  "A confiança do cliente se constrói um atendimento de cada vez.",
  "Quem transforma rotina em excelência nunca passa despercebido.",
  "O cliente não compra apenas um serviço — compra uma experiência.",
  "Disciplina hoje é liberdade amanhã no seu negócio.",
  "Cada dia é uma nova chance de surpreender positivamente.",
  "Quem escuta o cliente aprende o caminho certo para crescer.",
  "Pequenos detalhes fazem a diferença entre o comum e o memorável.",
  "A persistência vence quando o talento descansa.",
  "Seu trabalho fala por você — faça com que diga coisas boas.",
  "Negócios duradouros nascem de relacionamentos verdadeiros.",
  "Invista em qualidade e o retorno virá naturalmente.",
  "O melhor investimento é no cuidado com quem confia em você.",
  "Organização e dedicação transformam sonhos em resultados.",
  "Cada atendimento é uma oportunidade de fidelizar para sempre.",
  "Quem entrega mais do que promete conquista clientes para a vida.",
  "A jornada do sucesso começa com o primeiro passo bem dado.",
  "Seja a referência que você gostaria de encontrar.",
  "Crescer é aprender algo novo a cada cliente atendido.",
  "A reputação se constrói em silêncio e se espalha em voz alta.",
  "Faça hoje o que outros adiam — amanhã você agradece.",
  "O segredo do crescimento está na constância, não na sorte.",
  "Quando você cuida do seu negócio, ele cuida do seu futuro.",
];

export function getPainelQuote(): string {
  const index = new Date().getDate() % FRASES_MOTIVACIONAIS.length;
  return FRASES_MOTIVACIONAIS[index];
}
