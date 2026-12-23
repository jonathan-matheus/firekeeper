// Ícones do Penpot, desenhados num quadro de 24 por 24. A cor vem do texto.
const DESENHOS = {
  hoje: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  semana: (
    <>
      <rect x="4" y="6" width="16" height="14" rx="2" />
      <path d="M4 10h16M8 3v4M16 3v4" />
    </>
  ),
  objetivos: <path d="M5 21V4h13l-3 4 3 4H5" />,
  revisao: <path d="M5 20v-6M12 20V5M19 20v-9" />,
  direita: <path d="m9.5 6 6 6-6 6" />,
  esquerda: <path d="m14.5 6-6 6 6 6" />,
  lapis: <path d="m6 18 .8-3.2L16 5.6 18.4 8l-9.2 9.2L6 18Z" />,
  mais: <path d="M12 5v14M5 12h14" />,
  fechar: <path d="m7 7 10 10M17 7 7 17" />,
  video: (
    <>
      <rect x="4" y="7" width="10" height="10" rx="3" />
      <path d="m15 11 6-3v8l-6-3" />
    </>
  ),
  link: (
    <path d="M14 5h5v5M19 5l-8 8M10 6H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" />
  ),
  feito: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  trava: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="3" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
};

export type NomeDoIcone = keyof typeof DESENHOS;

/** Sempre decorativo: quem usa o ícone sozinho dá o nome no aria-label do botão. */
export function Icone({ nome }: { nome: NomeDoIcone }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-(--tamanho-icone) shrink-0 fill-none stroke-current stroke-2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {DESENHOS[nome]}
    </svg>
  );
}
