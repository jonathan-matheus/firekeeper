// Datas e horas para mostrar e para ler o que foi digitado. Não toca no banco:
// serve também para o navegador.

/** O fuso do usuário. Por enquanto, um só para o app todo. */
export const FUSO = "America/Maceio";

/**
 * Lê uma hora digitada ("7", "7h30", "07:30" ou "730") e devolve "07:30", ou
 * null se não der para entender.
 */
export function lerHora(texto: string): string | null {
  const limpo = texto.trim().toLowerCase();
  const partes =
    /^(\d{1,2})(?:\s*[h:]\s*(\d{2})?\s*(?:min|m)?)?$/.exec(limpo) ?? /^(\d{1,2})(\d{2})$/.exec(limpo);
  if (!partes) return null;
  const [hora, minuto] = [Number(partes[1]), Number(partes[2] ?? 0)];
  if (hora > 23 || minuto > 59) return null;
  return `${String(hora).padStart(2, "0")}:${String(minuto).padStart(2, "0")}`;
}

/** "07:30" vira "7h30", e "13:00" vira "13h". */
export function escreverHora(hora: string): string {
  const [h, m] = hora.split(":");
  return `${Number(h)}h${m === "00" ? "" : m}`;
}

/** Quanto dura, em texto. Término menor que o início é no dia seguinte. */
export function escreverDuracao(inicio: string, termino: string): string {
  const minutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3));
  const total = (minutos(termino) - minutos(inicio) + 24 * 60) % (24 * 60);
  const [h, m] = [Math.floor(total / 60), total % 60];
  if (!h) return `${m}min`;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

/** O dia e a hora de um momento, no fuso do usuário: "2026-12-22" e "07:30". */
export function noFuso(momento: Date | string) {
  // O formato sueco é o próprio "2026-12-22 07:30".
  const [dia, hora] = new Intl.DateTimeFormat("sv-SE", {
    timeZone: FUSO,
    dateStyle: "short",
    timeStyle: "short",
  })
    .format(new Date(momento))
    .split(" ");
  return { dia, hora };
}

/** "2026-12-23" vira "Quarta, 23 de dezembro". */
export function escreverDia(dia: string): string {
  const data = new Date(`${dia}T00:00:00Z`);
  const parte = (opcoes: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("pt-BR", { ...opcoes, timeZone: "UTC" }).format(data);
  const semana = NOMES_DOS_DIAS[data.getUTCDay()];
  return `${maiuscula(semana)}, ${data.getUTCDate()} de ${parte({ month: "long" })}`;
}

/** De 0, domingo, a 6, sábado, como no banco. */
export const NOMES_DOS_DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/** A ordem em que a semana aparece: de segunda a domingo. */
export const ORDEM_DA_SEMANA = [1, 2, 3, 4, 5, 6, 0];

export const maiuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** "A, B e C". */
export const juntar = (partes: string[]) =>
  new Intl.ListFormat("pt-BR", { type: "conjunction" }).format(partes);

/** Dias da semana em texto: "terça e quinta", "segunda a quinta" ou "todos os dias". */
export function escreverDias(dias: number[]): string {
  if (dias.length === 7) return "todos os dias";
  const posicoes = ORDEM_DA_SEMANA.flatMap((dia, posicao) => (dias.includes(dia) ? [posicao] : []));
  const nome = (posicao: number) => NOMES_DOS_DIAS[ORDEM_DA_SEMANA[posicao]];
  const [primeira, ultima] = [posicoes[0], posicoes[posicoes.length - 1]];
  if (posicoes.length > 2 && ultima - primeira === posicoes.length - 1) {
    return `${nome(primeira)} a ${nome(ultima)}`;
  }
  return juntar(posicoes.map(nome));
}
