import { useEffect, useRef, useState, type PointerEvent as Toque } from "react";

const BORDA = 48;

function colunaEm(x: number, y: number): string | null {
  const alvo = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-etapa]");
  return alvo?.dataset["etapa"] ?? null;
}

/**
 * Arrasta cartões entre colunas marcadas com data-etapa: com o mouse, na hora;
 * no celular, segurando o dedo, para não brigar com a rolagem da tela.
 */
export function useArrastar(soltar: (id: string, etapa: string) => void) {
  const [arrasto, setArrasto] = useState<{ id: string; sobre: string | null } | null>(null);
  const quadro = useRef<HTMLDivElement>(null);
  const fantasma = useRef<HTMLDivElement>(null);
  const cancelar = useRef<(() => void) | null>(null);
  const ativo = useRef(false);

  useEffect(() => {
    const el = quadro.current;
    // O React registra touchmove como passivo, e aí não dá para segurar a rolagem.
    const segurar = (e: TouchEvent) => {
      if (ativo.current && e.cancelable) e.preventDefault();
    };
    el?.addEventListener("touchmove", segurar, { passive: false });
    return () => {
      el?.removeEventListener("touchmove", segurar);
      cancelar.current?.();
    };
  }, []);

  function pegar(id: string, e: Toque) {
    if (e.button !== 0 || !e.isPrimary || cancelar.current) return;
    const dedo = e.pointerType !== "mouse";
    const inicio = { x: e.clientX, y: e.clientY };
    let pos = inicio;
    let sobre: string | null = null;
    let quadroAnimado = 0;

    const passo = () => {
      const caixa = quadro.current;
      if (!caixa) return;
      const { left, right } = caixa.getBoundingClientRect();
      if (pos.x < left + BORDA) caixa.scrollLeft -= 12;
      else if (pos.x > right - BORDA) caixa.scrollLeft += 12;
      if (fantasma.current) {
        fantasma.current.style.transform = `translate(${pos.x + 8}px, ${pos.y + 8}px)`;
      }
      const agora = colunaEm(pos.x, pos.y);
      if (agora !== sobre) {
        sobre = agora;
        setArrasto({ id, sobre });
      }
      quadroAnimado = requestAnimationFrame(passo);
    };
    const comecar = () => {
      ativo.current = true;
      setArrasto({ id, sobre: null });
      passo();
    };
    const espera = dedo ? window.setTimeout(comecar, 350) : 0;

    const aoMover = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      pos = { x: ev.clientX, y: ev.clientY };
      if (ativo.current || Math.hypot(pos.x - inicio.x, pos.y - inicio.y) < 6) return;
      if (dedo) fim();
      else comecar();
    };
    const aoSoltar = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      const alvo = ativo.current ? colunaEm(ev.clientX, ev.clientY) : null;
      if (ativo.current) {
        // Soltar em cima do próprio cartão não pode abrir a ficha.
        const engolir = (c: MouseEvent) => {
          c.stopPropagation();
          c.preventDefault();
        };
        window.addEventListener("click", engolir, { capture: true, once: true });
        window.setTimeout(() => window.removeEventListener("click", engolir, true), 50);
      }
      fim();
      if (alvo) soltar(id, alvo);
    };
    const aoTeclar = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") fim();
    };
    const semMenu = (ev: Event) => {
      if (dedo) ev.preventDefault();
    };
    function fim() {
      window.clearTimeout(espera);
      cancelAnimationFrame(quadroAnimado);
      window.removeEventListener("pointermove", aoMover);
      window.removeEventListener("pointerup", aoSoltar);
      window.removeEventListener("pointercancel", fim);
      window.removeEventListener("keydown", aoTeclar);
      window.removeEventListener("contextmenu", semMenu);
      ativo.current = false;
      cancelar.current = null;
      setArrasto(null);
    }
    cancelar.current = fim;
    window.addEventListener("pointermove", aoMover);
    window.addEventListener("pointerup", aoSoltar);
    window.addEventListener("pointercancel", fim);
    window.addEventListener("keydown", aoTeclar);
    window.addEventListener("contextmenu", semMenu);
  }

  return { arrasto, quadro, fantasma, pegar };
}
