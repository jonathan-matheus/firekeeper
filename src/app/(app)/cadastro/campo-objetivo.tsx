import { useEffect, useState } from "react";

import { CampoSelecao } from "@/components/campo";
import type { Objetivo } from "@/lib/objetivos";
import { pedir } from "@/lib/pedir";

type Props = { id: string; valor: string | null; aoMudar: (id: string | null) => void };

/**
 * Só aparece para quem tem um objetivo. Se a busca falhar, o campo também não
 * aparece, e salvar mantém a ligação que a rotina já tinha.
 */
export function CampoObjetivo({ id, valor, aoMudar }: Props) {
  const [objetivo, setObjetivo] = useState<Objetivo | null>(null);

  useEffect(() => {
    let saiu = false;
    pedir<{ objetivo: Objetivo | null }>("GET", "/api/objetivos").then((resposta) => {
      if (!saiu && resposta.ok) setObjetivo(resposta.dados.objetivo);
    });
    return () => {
      saiu = true;
    };
  }, []);

  if (!objetivo) return null;
  return (
    <CampoSelecao
      id={id}
      rotulo="Objetivo"
      vazio="Sem objetivo ligado"
      opcional
      grupos={[{ opcoes: [{ valor: objetivo.id, texto: objetivo.titulo }] }]}
      value={valor ?? ""}
      onChange={(evento) => aoMudar(evento.target.value || null)}
    />
  );
}
