"use client";

import { useRouter } from "next/navigation";

import { Botao } from "@/components/botao";
import { somarDias } from "@/lib/horario";

type Props = {
  /** A segunda da semana mostrada. */
  de: string;
  hoje: string;
  /** Para onde ir, já com o dia de hoje. */
  href: string;
  /** No PC, fica junto das setas. No celular, que não tem esse espaço, numa linha própria. */
  lugar: "cabecalho" | "linha";
};

/** Volta para a semana atual, por mais longe que a pessoa tenha ido. */
export function EstaSemana({ de, hoje, href, lugar }: Props) {
  const router = useRouter();
  const naAtual = de <= hoje && hoje <= somarDias(de, 6);
  const irPara = () => router.push(href, { scroll: false });
  if (lugar === "cabecalho") {
    return (
      // Na semana atual ele só apaga: se sumisse, as setas mudariam de lugar.
      <Botao
        tipo="secundario"
        tamanho="pequeno"
        disabled={naAtual}
        onClick={irPara}
        className="self-center max-lg:hidden"
      >
        Esta semana
      </Botao>
    );
  }
  if (naAtual) return null;
  return (
    <Botao tipo="secundario" onClick={irPara} className="w-full lg:hidden">
      Esta semana
    </Botao>
  );
}
