// Confere os campos de uma rotina que chegam de fora.

import { COMUNS, lerCampos, type Leitores } from "@/lib/campos";

export type CamposRotina = {
  titulo: string;
  descricao: string;
  diasSemana: number[];
  diasUnicaCoisa: number[];
  inicio: string;
  termino: string;
  lembrete: boolean;
};

const dias = (valor: unknown) =>
  Array.isArray(valor) && valor.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    ? [...new Set(valor as number[])].sort()
    : undefined;

const LEITORES: Leitores<CamposRotina> = {
  ...COMUNS,
  diasSemana: [
    (v) => (dias(v)?.length ? dias(v) : undefined),
    "Escolha pelo menos um dia da semana, de 0 (domingo) a 6 (sábado).",
  ],
  diasUnicaCoisa: [dias, "Os dias de A Única Coisa vão de 0 (domingo) a 6 (sábado)."],
};

export const lerCamposRotina = (corpo: Record<string, unknown>) => lerCampos(LEITORES, corpo);
