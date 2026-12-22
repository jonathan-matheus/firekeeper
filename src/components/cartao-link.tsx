import type { Link } from "@/lib/links";

import { Icone } from "./icones";

/** Um endereço que ocupa uma linha inteira da descrição. Abre em outra aba. */
export function CartaoLink({ nome, link }: { nome: string; link: Link }) {
  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex min-h-[60px] items-center gap-(--espaco-12) rounded-grande border-(length:--borda-media) border-linha py-1.5 pr-2.5 pl-3.5"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate texto-rotulo-forte text-destaque-texto underline">
          {nome}
        </span>
        <span className="block truncate texto-legenda-normal text-texto-apoio">{link.texto}</span>
      </span>
      <span className="text-destaque-texto">
        <Icone nome="link" />
      </span>
    </a>
  );
}
