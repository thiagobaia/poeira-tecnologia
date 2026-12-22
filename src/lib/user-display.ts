export function formatUserDisplayName(input: {
  nome?: string | null;
  sobrenome?: string | null;
  email?: string | null;
}): string {
  const parts = [input.nome, input.sobrenome]
    .map((part) => part?.trim())
    .filter(Boolean);

  if (parts.length > 0) {
    return parts.join(" ");
  }

  return input.email?.trim() ?? "";
}

export function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) {
    return "?";
  }

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  const first = parts[0][0] ?? "";
  const last = parts[parts.length - 1][0] ?? "";
  return `${first}${last}`.toUpperCase();
}
