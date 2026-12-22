"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { Aviso } from "@/components/aviso";
import { Botao } from "@/components/botao";

export type AvisoAberto = {
  mensagem: string;
  /** Devolve o texto do problema, ou null se deu certo. */
  desfazer: () => Promise<string | null>;
};

const AVISO_MS = 10_000;

const Avisos = createContext<{
  aberto: boolean;
  /** Mostra um aviso no lugar do anterior. Sem aviso, só tira o anterior. */
  avisar: (aviso?: AvisoAberto) => void;
} | null>(null);

export function useAvisos() {
  const avisos = useContext(Avisos);
  if (!avisos) throw new Error("useAvisos precisa estar dentro de ProvedorDeAvisos.");
  return avisos;
}

/** Um aviso por vez, para o app todo: ele continua à vista ao trocar de tela. */
export function ProvedorDeAvisos({ children }: { children: ReactNode }) {
  // O número recomeça a contagem quando dois avisos seguidos têm o mesmo texto.
  const [atual, setAtual] = useState<(AvisoAberto & { numero: number }) | null>(null);
  const avisar = useCallback(
    (aviso?: AvisoAberto) =>
      setAtual((antes) => (aviso ? { ...aviso, numero: (antes?.numero ?? 0) + 1 } : null)),
    [],
  );
  const fechar = useCallback(() => setAtual(null), []);
  const valor = useMemo(() => ({ aberto: !!atual, avisar }), [atual, avisar]);
  return (
    <Avisos value={valor}>
      {children}
      {atual && <AvisoComDesfazer key={atual.numero} {...atual} aoFechar={fechar} />}
    </Avisos>
  );
}

/** No celular, acima da barra de navegação. No PC, no canto de baixo. */
export function LugarDoAviso({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`fixed inset-x-(--espaco-20) bottom-[98px] z-20 lg:right-[50px] lg:bottom-[42px] lg:left-auto lg:w-[452px] ${className}`}
    >
      {children}
    </div>
  );
}

/** Some sozinho, menos enquanto a pessoa está desfazendo ou se algo deu errado. */
function AvisoComDesfazer({
  mensagem,
  desfazer,
  aoFechar,
}: AvisoAberto & { aoFechar: () => void }) {
  const router = useRouter();
  const [desfazendo, setDesfazendo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (desfazendo || erro) return;
    const espera = setTimeout(aoFechar, AVISO_MS);
    return () => clearTimeout(espera);
  }, [desfazendo, erro, aoFechar]);

  async function aoTocar() {
    setDesfazendo(true);
    const problema = await desfazer();
    router.refresh();
    if (!problema) return aoFechar();
    setErro(problema);
    setDesfazendo(false);
  }

  return (
    <LugarDoAviso>
      <Aviso
        mensagem={erro ?? mensagem}
        acao={
          <Botao
            tipo="destaque"
            tamanho="pequeno"
            disabled={desfazendo}
            onClick={erro ? aoFechar : aoTocar}
          >
            {erro ? "Fechar" : "Desfazer"}
          </Botao>
        }
      />
    </LugarDoAviso>
  );
}
