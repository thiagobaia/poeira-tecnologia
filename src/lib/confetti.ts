/**
 * Confete leve em canvas — sem dependência externa.
 */

type ConfettiOpts = {
  /** Burst mais longo / denso (primeira ativação). */
  full?: boolean
  durationMs?: number
}

type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  w: number
  h: number
  rot: number
  vr: number
  color: string
  life: number
}

const CORES = [
  "#1F5C3F",
  "#5B8CFF",
  "#22C55E",
  "#FBBF24",
  "#F472B6",
  "#FFFFFF",
  "#A78BFA",
]

export function dispararConfete(opts: ConfettiOpts = {}): () => void {
  if (typeof window === "undefined") return () => {}

  const full = opts.full ?? true
  const durationMs = opts.durationMs ?? (full ? 2800 : 1400)
  const canvas = document.createElement("canvas")
  canvas.setAttribute("aria-hidden", "true")
  canvas.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999"
  document.body.appendChild(canvas)

  const ctx = canvas.getContext("2d")
  if (!ctx) {
    canvas.remove()
    return () => {}
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  function resize() {
    canvas.width = window.innerWidth * dpr
    canvas.height = window.innerHeight * dpr
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  resize()
  window.addEventListener("resize", resize)

  const particles: Particle[] = []
  const count = full ? 140 : 60
  const cx = window.innerWidth / 2
  const cy = window.innerHeight * 0.28

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2
    const speed = 4 + Math.random() * (full ? 12 : 8)
    particles.push({
      x: cx + (Math.random() - 0.5) * 80,
      y: cy + (Math.random() - 0.5) * 40,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (full ? 6 : 3),
      w: 6 + Math.random() * 8,
      h: 4 + Math.random() * 6,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.4,
      color: CORES[Math.floor(Math.random() * CORES.length)],
      life: 1,
    })
  }

  const started = performance.now()
  let raf = 0
  let cancelled = false

  function frame(now: number) {
    if (cancelled || !ctx) return
    const elapsed = now - started
    const t = Math.min(1, elapsed / durationMs)
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)

    for (const p of particles) {
      p.vy += 0.18
      p.vx *= 0.995
      p.x += p.vx
      p.y += p.vy
      p.rot += p.vr
      p.life = 1 - t

      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot)
      ctx.globalAlpha = Math.max(0, p.life)
      ctx.fillStyle = p.color
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
      ctx.restore()
    }

    if (t < 1) {
      raf = requestAnimationFrame(frame)
    } else {
      cleanup()
    }
  }

  function cleanup() {
    cancelled = true
    cancelAnimationFrame(raf)
    window.removeEventListener("resize", resize)
    canvas.remove()
  }

  raf = requestAnimationFrame(frame)
  return cleanup
}
