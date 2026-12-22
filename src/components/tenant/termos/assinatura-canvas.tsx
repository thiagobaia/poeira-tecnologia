"use client";

import { Button } from "@/components/ui/button";
import { useEffect, useRef } from "react";

type AssinaturaCanvasProps = {
  onChange: (dataUrl: string | null) => void;
};

export function AssinaturaCanvas({ onChange }: AssinaturaCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const desenhando = useRef(false);
  const temTinta = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * ratio;
    canvas.height = rect.height * ratio;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#1a1a1a";
  }, []);

  function ponto(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function iniciar(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(event.pointerId);
    desenhando.current = true;
    const { x, y } = ponto(event);
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  function mover(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!desenhando.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = ponto(event);
    ctx.lineTo(x, y);
    ctx.stroke();
    temTinta.current = true;
  }

  function parar() {
    if (!desenhando.current) return;
    desenhando.current = false;
    const canvas = canvasRef.current;
    onChange(canvas && temTinta.current ? canvas.toDataURL("image/png") : null);
  }

  function limpar() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    temTinta.current = false;
    onChange(null);
  }

  return (
    <div className="space-y-2">
      <canvas
        ref={canvasRef}
        className="h-40 w-full touch-none rounded-[20px] bg-white ring-1 ring-border"
        onPointerDown={iniciar}
        onPointerMove={mover}
        onPointerUp={parar}
        onPointerLeave={parar}
      />
      <div className="flex justify-end">
        <Button type="button" variant="secondary" size="sm" onClick={limpar}>
          Limpar
        </Button>
      </div>
    </div>
  );
}
