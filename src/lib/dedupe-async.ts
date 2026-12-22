type CacheEntry<T> = {
  promise?: Promise<T>;
  value?: T;
  expiresAt?: number;
};

const stores = new Map<string, Map<string, CacheEntry<unknown>>>();

export type DedupeOptions = {
  /** TTL do resultado em ms. `0` = só compartilha Promise em voo. */
  ttlMs?: number;
  namespace?: string;
};

/**
 * Deduplica chamadas async iguais: concorrentes compartilham a mesma Promise.
 * Com `ttlMs`, o resultado fica em cache curto (ex.: Strict Mode remount).
 */
export function dedupeAsync<T>(
  key: string,
  fn: () => Promise<T>,
  options: DedupeOptions = {},
): Promise<T> {
  const { ttlMs = 0, namespace = "default" } = options;

  let store = stores.get(namespace);
  if (!store) {
    store = new Map();
    stores.set(namespace, store);
  }

  const existing = store.get(key) as CacheEntry<T> | undefined;

  if (existing?.promise) {
    return existing.promise;
  }

  if (
    existing &&
    existing.value !== undefined &&
    existing.expiresAt != null &&
    Date.now() < existing.expiresAt
  ) {
    return Promise.resolve(existing.value);
  }

  const promise = fn().then(
    (value) => {
      if (ttlMs > 0) {
        store!.set(key, {
          value,
          expiresAt: Date.now() + ttlMs,
        });
      } else {
        store!.delete(key);
      }
      return value;
    },
    (error: unknown) => {
      store!.delete(key);
      throw error;
    },
  );

  store.set(key, { promise });
  return promise;
}

/** Invalida entradas de um namespace (opcionalmente por prefixo de chave). */
export function invalidateDedupe(namespace: string, keyPrefix?: string) {
  const store = stores.get(namespace);
  if (!store) return;

  if (!keyPrefix) {
    store.clear();
    return;
  }

  for (const key of [...store.keys()]) {
    if (key === keyPrefix || key.startsWith(keyPrefix)) {
      store.delete(key);
    }
  }
}
