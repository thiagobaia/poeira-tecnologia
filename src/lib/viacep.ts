export type ViaCepEndereco = {
  logradouro: string;
  bairro: string;
  cidade: string;
  estado: string;
};

export async function buscarCep(cep: string): Promise<ViaCepEndereco | null> {
  const digits = cep.replace(/\D/g, "");
  if (digits.length !== 8) {
    return null;
  }

  const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
  if (!response.ok) {
    return null;
  }

  const data = await response.json();
  if (data.erro) {
    return null;
  }

  return {
    logradouro: data.logradouro || "",
    bairro: data.bairro || "",
    cidade: data.localidade || "",
    estado: data.uf || "",
  };
}
