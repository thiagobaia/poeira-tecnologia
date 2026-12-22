export type ConfigAbaId = "conta" | "faturamento" | "seguranca" | "perigo";

export type PerfilUsuarioConfigUi = {
  nome: string;
  sobrenome: string | null;
  email: string;
  telefone: string | null;
  fotoPerfil: string | null;
};

export type DadosPessoaisConfigUi = {
  cpf: string | null;
  telefone: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  estado: string | null;
};
