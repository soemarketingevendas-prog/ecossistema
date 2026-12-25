import logoSoeSales from "@/assets/marcas/soe-sales.webp";
import logoSoe from "@/assets/marcas/soe.webp";
import logoUfo from "@/assets/marcas/studio-ufo.webp";
import logoVia from "@/assets/marcas/via-direta.webp";
import logoViagem from "@/assets/marcas/viagemads.webp";
import { VIA } from "@/lib/rotulos";

const LOGOS: Record<string, { src: string; fundo: string }> = {
  [VIA]: { src: logoVia, fundo: "#101c32" },
  soe: { src: logoSoe, fundo: "#111111" },
  "soe-sales": { src: logoSoeSales, fundo: "#ffffff" },
  "studio-ufo": { src: logoUfo, fundo: "#111111" },
  viagemads: { src: logoViagem, fundo: "#ffffff" },
};

export function Logo({ id, nome, grande }: { id: string; nome: string; grande?: boolean }) {
  const logo = LOGOS[id];
  if (!logo) return <span className="font-semibold">{nome}</span>;
  if (grande) {
    return (
      <span
        className="block h-16 w-full rounded-lg px-3 py-2"
        style={{ background: id === VIA ? "#7fdccd" : logo.fundo }}
      >
        {id === VIA ? (
          // O arquivo é branco: a máscara pinta a logo de azul-marinho sobre o turquesa.
          <span
            role="img"
            aria-label={nome}
            className="block h-full w-full bg-sidebar"
            style={{ mask: `url("${logo.src}") center / contain no-repeat` }}
          />
        ) : (
          <img src={logo.src} alt={nome} className="h-full w-full object-contain" />
        )}
      </span>
    );
  }
  return (
    <span
      className="mb-1 block h-10 w-28 rounded-md border px-2 py-1 lg:mb-0"
      style={{ background: logo.fundo }}
    >
      <img src={logo.src} alt={nome} className="h-full w-full object-contain" />
    </span>
  );
}
