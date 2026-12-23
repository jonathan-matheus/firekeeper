"use client";

import { useRouter } from "next/navigation";

import { BotaoIcone } from "@/components/botao-icone";
import { somarDias } from "@/lib/horario";

import { EstaSemana } from "../esta-semana";

type Props = { /** A segunda da semana mostrada. */ de: string; hoje: string };

export function TrocarSemana({ de, hoje }: Props) {
  const router = useRouter();
  const irPara = (dia: string) => router.push(`/revisao?semana=${dia}`, { scroll: false });
  return (
    <div className="flex gap-(--espaco-8)">
      <EstaSemana de={de} hoje={hoje} href={`/revisao?semana=${hoje}`} lugar="cabecalho" />
      <BotaoIcone icone="esquerda" rotulo="Semana anterior" onClick={() => irPara(somarDias(de, -7))} />
      <BotaoIcone
        icone="direita"
        rotulo="Próxima semana"
        // O mesmo limite da API: a semana atual.
        disabled={somarDias(de, 7) > hoje}
        onClick={() => irPara(somarDias(de, 7))}
      />
    </div>
  );
}
