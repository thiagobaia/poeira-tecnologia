"use client";

import { useSyncExternalStore } from "react";

/**
 * Menu lateral aberto por padrão; recolhido mostra só os ícones. A escolha
 * fica no navegador e vale pro menu e pro botão do topo ao mesmo tempo.
 */
const CHAVE_SO_ICONES = "tenant-sidebar-so-icones";
const EVENTO_SO_ICONES = "plataforma-sidebar-so-icones";

function ler() {
  try {
    return localStorage.getItem(CHAVE_SO_ICONES) === "true";
  } catch {
    return false;
  }
}

function assinar(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENTO_SO_ICONES, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENTO_SO_ICONES, onChange);
  };
}

export function useMenuRecolhido() {
  const recolhido = useSyncExternalStore(assinar, ler, () => false);
  function alternar() {
    try {
      localStorage.setItem(CHAVE_SO_ICONES, String(!recolhido));
    } catch {}
    window.dispatchEvent(new Event(EVENTO_SO_ICONES));
  }
  return { recolhido, alternar };
}
