import type { acharCaminho } from "@/lib/textos-objetivo";

type Props = { caminho: NonNullable<ReturnType<typeof acharCaminho>>; className?: string };

/** Do bloco em destaque até o objetivo maior. No desenho, existe só no PC. */
export function Caminho({ caminho, className = "" }: Props) {
  const linhas = [
    { nome: "Hoje", texto: caminho.hoje, forte: true },
    { nome: "Passo", texto: caminho.passo, forte: false },
    { nome: "Objetivo", texto: caminho.objetivo, forte: true },
  ];
  return (
    <section
      className={`rounded-cartao bg-superficie px-(--espaco-24) py-(--espaco-20) ${className}`}
    >
      <h2 className="texto-titulo-secao">Para onde isso leva</h2>
      <dl className="mt-(--espaco-16)">
        {linhas.map(({ nome, texto, forte }, i) => (
          <div key={nome} className="group relative flex gap-3.5 not-last:pb-(--espaco-24)">
            {/* O elo passa por trás dos pontos. */}
            <span
              aria-hidden="true"
              className="absolute top-2.5 -bottom-2.5 left-[7px] w-0.5 bg-linha group-last:hidden"
            />
            <span
              aria-hidden="true"
              className={`relative mt-px size-4 shrink-0 rounded-circulo ${i === 0 ? "bg-destaque" : "border-(length:--borda-media) border-borda bg-superficie"}`}
            />
            <dt className="w-[68px] shrink-0 texto-rotulo-normal text-texto-apoio">{nome}</dt>
            <dd
              className={`min-w-0 flex-1 wrap-anywhere ${forte ? "texto-rotulo-forte" : "texto-rotulo-normal"}`}
            >
              {texto}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
