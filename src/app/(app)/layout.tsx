import { Suspense } from "react";

import { MenuPc, NavegacaoCelular } from "@/components/navegacao";

import { ProvedorDeAvisos } from "./avisos";
import { Cadastro } from "./cadastro/cadastro";

// A moldura das telas de quem já entrou. Ela não confere a sessão: um layout não
// é refeito a cada navegação, então cada página chama exigirUsuario().
export default function LayoutDoApp({ children }: LayoutProps<"/">) {
  return (
    <ProvedorDeAvisos>
      <div className="flex flex-1">
        <MenuPc className="sticky top-0 h-dvh max-lg:hidden" />
        {/* No celular, o espaço de baixo é o da barra fixa. */}
        <main className="flex min-w-0 flex-1 flex-col gap-(--espaco-20) px-(--espaco-20) pt-14 pb-[102px] lg:px-10 lg:pt-(--espaco-32) lg:pb-(--espaco-32)">
          {children}
        </main>
        <NavegacaoCelular className="fixed inset-x-0 bottom-0 z-10 lg:hidden" />
        {/* O cadastro abre por cima de qualquer tela, conforme o endereço. */}
        <Suspense>
          <Cadastro />
        </Suspense>
      </div>
    </ProvedorDeAvisos>
  );
}
