import { MARCAS } from "@/marcas";

interface Props {
  id: string;
  nome: string;
  /** pequena: em listas. grande: cartão da página inicial. barra: topo do menu. */
  tamanho?: "pequena" | "grande" | "barra";
}

export function Logo({ id, nome, tamanho = "pequena" }: Props) {
  const marca = MARCAS[id];
  if (!marca) return <span className="font-semibold">{nome}</span>;
  if (marca.branca && tamanho === "barra") {
    return <img src={marca.logo} alt={nome} className="h-9 w-auto self-start" />;
  }
  if (marca.branca && tamanho === "grande") {
    return (
      <span data-marca={id} className="block h-16 w-full rounded-lg bg-primary px-3 py-2">
        {/* A máscara pinta a logo branca com a cor escura da marca. */}
        <span
          role="img"
          aria-label={nome}
          className="block h-full w-full bg-primary-foreground"
          style={{ mask: `url("${marca.logo}") center / contain no-repeat` }}
        />
      </span>
    );
  }
  return (
    <span
      data-marca={id}
      className={`block bg-(--marca-logo) ${
        tamanho === "grande"
          ? "h-16 w-full rounded-lg px-3 py-2"
          : "mb-1 h-10 w-28 rounded-md border px-2 py-1 lg:mb-0"
      }`}
    >
      <img src={marca.logo} alt={nome} className="h-full w-full object-contain" />
    </span>
  );
}
