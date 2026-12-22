/**
 * Confete leve em canvas — dispara uma vez, sem som, sem dependência.
 * Respeita prefers-reduced-motion (não-op no caller).
 */

type Particula = {
  x: number
  y: number
  vx: number
  vy: number
  w: number
  h: number
  rot: number
  vr: number
  cor: string
  vida: number
}

const CORES_CSS = [
  "--accent",
  "--status-confirmado",
  "--status-aguardando",
  "--foreground",
]

function corDeVar(nome: string): string {
  if (typeof window === "undefined") return "#1F5C3F"
  const v = getComputedStyle(document.documentElement)
    .getPropertyValue(nome)
    .trim()
  return v || "#1F5C3F"
}

export function dispararConfeteUmaVez(opts?: {
  duracaoMs?: number
  particulas?: number
}): void {
  if (typeof window === "undefined" || typeof document === "undefined") return

  const duracaoMs = opts?.duracaoMs ?? 2200
  const qtd = opts?.particulas ?? 90

  const canvas = document.createElement("canvas")
  canvas.setAttribute("aria-hidden", "true")
  canvas.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:80"
  document.body.appendChild(canvas)

  const ctx = canvas.getContext("2d")
  if (!ctx) {
    canvas.remove()
    return
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  function resize() {
    canvas.width = Math.floor(window.innerWidth * dpr)
    canvas.height = Math.floor(window.innerHeight * dpr)
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  resize()

  const cores = CORES_CSS.map(corDeVar)
  const lista: Particula[] = []
  const cx = window.innerWidth / 2
  const cy = window.innerHeight * 0.28

  for (let i = 0; i < qtd; i++) {
    const ang = (Math.PI * 2 * i) / qtd + (Math.random() - 0.5) * 0.4
    const vel = 4 + Math.random() * 8
    lista.push({
      x: cx + (Math.random() - 0.5) * 40,
      y: cy + (Math.random() - 0.5) * 20,
      vx: Math.cos(ang) * vel,
      vy: Math.sin(ang) * vel - 2 - Math.random() * 4,
      w: 4 + Math.random() * 6,
      h: 6 + Math.random() * 8,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.35,
      cor: cores[i % cores.length]!,
      vida: 1,
    })
  }

  const inicio = performance.now()
  let raf = 0

  function frame(agora: number) {
    const t = (agora - inicio) / duracaoMs
    if (t >= 1) {
      cancelAnimationFrame(raf)
      canvas.remove()
      window.removeEventListener("resize", resize)
      return
    }

    ctx!.clearRect(0, 0, window.innerWidth, window.innerHeight)
    const g = 0.18

    for (const p of lista) {
      p.vy += g
      p.x += p.vx
      p.y += p.vy
      p.rot += p.vr
      p.vx *= 0.99
      p.vida = 1 - t

      ctx!.save()
      ctx!.globalAlpha = Math.max(0, p.vida)
      ctx!.translate(p.x, p.y)
      ctx!.rotate(p.rot)
      ctx!.fillStyle = p.cor
      ctx!.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
      ctx!.restore()
    }

    raf = requestAnimationFrame(frame)
  }

  window.addEventListener("resize", resize)
  raf = requestAnimationFrame(frame)
}
