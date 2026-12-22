// Acha os endereços no que a pessoa escreveu, para a tela mostrá-los como
// links. Não toca no banco: roda no navegador.

export type Link = {
  /** Sempre http ou https: nunca um endereço que execute código, como "javascript:". */
  url: string;
  /** Como aparece na tela: "meet.google.com/abc". */
  texto: string;
  /** O nome do serviço, se for uma videochamada. */
  chamada: string | null;
};

const SERVICOS = [
  ["Google Meet", /^meet\.google\.com$/],
  ["Zoom", /(^|\.)zoom\.(us|com)$/],
  ["Microsoft Teams", /^teams\.(microsoft|live)\.com$/],
  ["Jitsi Meet", /^meet\.jit\.si$/],
  ["Webex", /(^|\.)webex\.com$/],
] as const;

const DOMINIO = String.raw`(?:[\p{L}\d-]+\.)+\p{L}{2,}`;
const SO_LINK = new RegExp(String.raw`^(?:https?:\/\/\S+|${DOMINIO}(?::\d+)?(?:[/?#]\S*)?)$`, "iu");
// No meio de um texto, "fim.Depois" não é endereço: sem "https://" nem "www.",
// só vale com uma barra depois do domínio.
const NO_TEXTO = new RegExp(
  String.raw`(?<![\p{L}\d@./-])(?:https?:\/\/[^\s<>"“”]+|www\.${DOMINIO}(?:[/?#][^\s<>"“”]*)?|${DOMINIO}\/[^\s<>"“”]*)`,
  "giu",
);

/** O link, se o texto todo for um endereço. */
export function lerLink(texto: string): Link | null {
  const endereco = texto.trim();
  if (!SO_LINK.test(endereco)) return null;
  const temProtocolo = /^https?:\/\//i.test(endereco);
  const url = URL.parse(temProtocolo ? endereco : `https://${endereco}`);
  if (!url) return null;
  // Só a página inicial do serviço não leva a nenhuma chamada.
  const temSala = url.pathname.length > 1;
  const servico = SERVICOS.find(([, dominio]) => dominio.test(url.hostname));
  return {
    url: url.href,
    texto: endereco.replace(/^https?:\/\//i, "").replace(/\/$/, ""),
    chamada: temSala && servico ? servico[0] : null,
  };
}

/** Separa o texto dos endereços que estão no meio dele. */
export function separarLinks(texto: string): (string | Link)[] {
  const partes: (string | Link)[] = [];
  let lido = 0;
  for (const achado of texto.matchAll(NO_TEXTO)) {
    const endereco = semPontuacaoNoFim(achado[0]);
    const link = lerLink(endereco);
    if (!link) continue;
    if (achado.index > lido) partes.push(texto.slice(lido, achado.index));
    partes.push(link);
    lido = achado.index + endereco.length;
  }
  if (lido < texto.length) partes.push(texto.slice(lido));
  return partes;
}

/** O ponto que fecha a frase não faz parte do endereço. O parêntese, só se abriu nele. */
function semPontuacaoNoFim(endereco: string): string {
  let limpo = endereco;
  for (;;) {
    const fim = limpo.at(-1) ?? "";
    const sobra =
      /[.,;:!?'’*_\]]/.test(fim) ||
      (fim === ")" && limpo.split(")").length > limpo.split("(").length);
    if (!sobra) return limpo;
    limpo = limpo.slice(0, -1);
  }
}

export type ParteDaDescricao =
  | { tipo: "texto"; trechos: (string | Link)[] }
  /** Uma linha só com o endereço, ou com "Nome: endereço". */
  | { tipo: "link"; nome: string | null; link: Link };

export function lerDescricao(descricao: string): ParteDaDescricao[] {
  const partes: ParteDaDescricao[] = [];
  let linhas: string[] = [];
  const fecharTexto = () => {
    const texto = linhas.join("\n").trim();
    if (texto) partes.push({ tipo: "texto", trechos: separarLinks(texto) });
    linhas = [];
  };
  for (const linha of descricao.split(/\r?\n/)) {
    const [, nome, endereco] = /^\s*(?:(\S.{0,79}?):\s+)?(\S+)\s*$/.exec(linha) ?? [];
    const [link, ...resto] = endereco ? separarLinks(endereco) : [];
    if (link && typeof link !== "string" && !resto.length) {
      fecharTexto();
      partes.push({ tipo: "link", nome: nome ?? null, link });
    } else {
      linhas.push(linha);
    }
  }
  fecharTexto();
  return partes;
}

/** A videochamada do bloco: a do campo "Link ou local" ou a primeira da descrição. */
export function acharChamada({ local, descricao }: { local: string; descricao: string }) {
  const doLocal = lerLink(local);
  if (doLocal?.chamada) return doLocal;
  const daDescricao = separarLinks(descricao).filter((parte) => typeof parte !== "string");
  return daDescricao.find((link) => link.chamada) ?? null;
}
