import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { noFuso } from "@/lib/horario";

type Opcoes = {
  /** O dia que o servidor chamou de hoje, como "2026-12-22". */
  hoje: string;
  /** A primeira hora mostrada, igual no servidor e no navegador. */
  carregadaEm: Date;
  /** De quanto em quanto tempo o relógio anda. */
  cadaMs: number;
};

/** O relógio da tela, que também busca os dados de novo quando ficam velhos. */
export function useAgora({ hoje, carregadaEm, cadaMs }: Opcoes) {
  const router = useRouter();
  const [agora, setAgora] = useState(carregadaEm);
  useEffect(() => {
    const relogio = setInterval(() => setAgora(new Date()), cadaMs);
    return () => clearInterval(relogio);
  }, [cadaMs]);

  // Uma tela aberta desde ontem busca o novo dia. Insiste, porque o relógio do
  // aparelho pode estar adiantado em relação ao do servidor.
  const virou = noFuso(agora).dia > hoje;
  useEffect(() => {
    if (!virou) return;
    router.refresh();
    const insistir = setInterval(() => router.refresh(), 30_000);
    return () => clearInterval(insistir);
  }, [virou, router]);

  // O celular pode ter ficado horas com o app no fundo.
  useEffect(() => {
    const aoVoltar = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [router]);

  return agora;
}
