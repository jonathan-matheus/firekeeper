// O que o e-mail de lembrete diz, e com quanta antecedência ele sai. Não toca no
// banco: o cadastro também usa os minutos.

import { asHoras, escreverDia, escreverHora, juntar, maiuscula, noFuso } from "@/lib/horario";
import { acharChamada } from "@/lib/links";

export const ANTECEDENCIA_MIN = { rotina: 5, compromisso: 10 } as const;

type ParaLembrar = {
  id: string;
  tipo: keyof typeof ANTECEDENCIA_MIN;
  dia: string;
  inicio: Date;
  termino: Date;
  titulo: string;
  descricao: string;
  local: string;
  pessoas: string[];
  unicaCoisa: boolean;
};

/** O endereço do app é opcional: sem ele, o e-mail só não leva o link. */
export function escreverLembrete(bloco: ParaLembrar, enderecoDoApp?: string) {
  const [inicio, termino] = [bloco.inicio, bloco.termino].map((m) => noFuso(m).hora);
  const chamada = acharChamada(bloco);
  const linhas = [
    bloco.titulo,
    `${escreverDia(bloco.dia)}, ${escreverHora(inicio)} às ${escreverHora(termino)}`,
    bloco.unicaCoisa && "É A Única Coisa de hoje.",
    chamada && `\nEntrar no ${chamada.chamada}: ${chamada.url}`,
    // O link da chamada não se repete como local.
    bloco.local && !(chamada && bloco.local.includes(chamada.texto)) && `\nLocal: ${bloco.local}`,
    !!bloco.pessoas.length && `\nCom quem: ${juntar(bloco.pessoas)}`,
    enderecoDoApp && `\nVer no Firekeeper: ${new URL(`/?bloco=${bloco.id}`, enderecoDoApp)}`,
  ];
  return {
    assunto: `${maiuscula(asHoras(inicio))}: ${bloco.titulo}`,
    texto: `${linhas.filter(Boolean).join("\n")}\n`,
  };
}
