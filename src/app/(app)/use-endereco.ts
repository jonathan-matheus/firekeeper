import { usePathname, useSearchParams } from "next/navigation";

import { montarEndereco } from "@/lib/endereco";

/** Monta endereços da tela atual. Precisa de um <Suspense> por fora. */
export function useEndereco() {
  const caminho = usePathname();
  const atual = useSearchParams();
  return (novos?: Record<string, string>) => montarEndereco(caminho, atual, novos);
}
