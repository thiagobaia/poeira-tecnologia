export type RedesSociaisConfig = {
  instagram: string | null;
  facebook: string | null;
  tiktok: string | null;
  youtube: string | null;
  siteUrl: string | null;
};

export type RedeSocialPublica = {
  tipo: "instagram" | "facebook" | "tiktok" | "youtube" | "site";
  url: string;
  label: string;
};

function ensureHttps(url: string): string {
  if (/^https?:\/\//i.test(url)) {
    return url;
  }

  return `https://${url}`;
}

function normalizeInstagram(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";

  if (/^https?:\/\//i.test(trimmed) || trimmed.includes("instagram.com")) {
    return ensureHttps(trimmed.replace(/^@/, ""));
  }

  const handle = trimmed.replace(/^@/, "");
  return `https://instagram.com/${handle}`;
}

function normalizeFacebook(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";

  if (/^https?:\/\//i.test(trimmed) || trimmed.includes("facebook.com")) {
    return ensureHttps(trimmed);
  }

  return `https://facebook.com/${trimmed.replace(/^@/, "")}`;
}

function normalizeTiktok(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";

  if (/^https?:\/\//i.test(trimmed) || trimmed.includes("tiktok.com")) {
    return ensureHttps(trimmed);
  }

  const handle = trimmed.replace(/^@/, "");
  return `https://tiktok.com/@${handle}`;
}

function normalizeYoutube(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";

  if (/^https?:\/\//i.test(trimmed) || trimmed.includes("youtube.com")) {
    return ensureHttps(trimmed);
  }

  const handle = trimmed.replace(/^@/, "");
  return `https://youtube.com/@${handle}`;
}

function normalizeSite(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";

  return ensureHttps(trimmed);
}

export function resolverRedesSociaisPublicas(
  config: RedesSociaisConfig,
): RedeSocialPublica[] {
  const redes: RedeSocialPublica[] = [];

  if (config.instagram?.trim()) {
    redes.push({
      tipo: "instagram",
      url: normalizeInstagram(config.instagram),
      label: "Instagram",
    });
  }

  if (config.facebook?.trim()) {
    redes.push({
      tipo: "facebook",
      url: normalizeFacebook(config.facebook),
      label: "Facebook",
    });
  }

  if (config.tiktok?.trim()) {
    redes.push({
      tipo: "tiktok",
      url: normalizeTiktok(config.tiktok),
      label: "TikTok",
    });
  }

  if (config.youtube?.trim()) {
    redes.push({
      tipo: "youtube",
      url: normalizeYoutube(config.youtube),
      label: "YouTube",
    });
  }

  if (config.siteUrl?.trim()) {
    redes.push({
      tipo: "site",
      url: normalizeSite(config.siteUrl),
      label: "Site",
    });
  }

  return redes;
}

export function temRedesSociais(config: RedesSociaisConfig): boolean {
  return resolverRedesSociaisPublicas(config).length > 0;
}
