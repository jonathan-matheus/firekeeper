# Firekeeper

App web para planejar a rotina, registrar o que aconteceu e melhorar a partir disso. O `README.md` tem os conceitos, as regras do produto e as telas: leia antes de criar uma função nova.

Escreva em português: código (nomes de funções, variáveis e tabelas), comentários, documentação, textos da tela e commits. Os comentários explicam o porquê, não o que a linha faz.

## Comandos

O app, os testes e os comandos rodam no Docker. Comece com `docker compose up -d` (app em http://localhost:3200). No PC, o Node serve para o editor e o Husky: rode `nvm use` antes, que lê a versão do `.nvmrc` (a mesma linha do container).

| Para | Comando |
|---|---|
| Acompanhar o app | `docker compose logs -f app` |
| Testes | `docker compose exec app npm test` |
| Um teste só | `docker compose exec app npm test -- <parte do nome do arquivo>` |
| Lint | `docker compose exec app npm run lint` |
| Tipos | `docker compose exec app npm run typecheck` |
| Build | `docker compose exec app npm run build` |
| Gerar migração, depois de mudar `src/db/schema.ts` | `docker compose exec app npm run db:generate -- --name <nome>` |
| Aplicar migração | `docker compose exec app npm run db:migrate` |
| Criar conta | `docker compose exec app npm run conta criar <e-mail>` |
| Ativar o hook de pré-commit, uma vez por clone (roda no PC, não no container) | `npm run prepare` |
| Refazer os ícones do app, se a marca mudar | `docker compose exec app npm run icones` |
| Testar o envio de e-mail | `docker compose exec app npm run email <e-mail>` |
| Trocar senha | `docker compose exec app npm run conta senha <e-mail>` |

- O comando `conta` pede a senha num terminal interativo: quem roda é o usuário.
- Sem terminal interativo, use `docker compose exec -T`.
- Instale pacotes pelo container, com versão exata: `docker compose exec app npm install --save-exact <pacote>`.

## API First

Toda função nasce como rota da API, e a tela só consome. Não use Server Actions.

1. **Regra**, em `src/lib/`: recebe o banco como parâmetro e não conhece HTTP, cookie nem tela.
2. **Rota**, em `src/app/api/`: só traduz HTTP para a regra e de volta.
3. **Tela**, em `src/app/` e `src/components/`: chama a rota com `fetch`. Para a primeira carga, uma página pode ler direto de `src/lib/`, sem regra própria.

- **Erros:** sempre com `erroDaApi(status, codigo, mensagem)`. O detalhe técnico fica só no log do servidor.
- **Corpo do pedido:** leia com `lerJson()`, que também barra formulários de outros sites. Valide cada campo.

## Segurança dos dados

- **Todo dado pertence a um usuário.** Tabela nova leva `usuario_id` com `onDelete: "cascade"`, e toda consulta, inclusive de alteração e exclusão, filtra por ele.
- **Rota com dados** usa `comUsuario()`, e **página com dados** chama `exigirUsuario()`. O `src/proxy.ts` só vê se o cookie existe: sozinho, não protege nada.
- O id do usuário vem da sessão, nunca do pedido.
- Senhas, tokens e o `.env` não aparecem em log, resposta, commit nem argumento de comando.

## Banco

- Mude as tabelas em `src/db/schema.ts` e gere a migração. Não edite uma migração já aplicada: crie outra.
- Datas são gravadas com fuso (`withTimezone`). O fuso do usuário é America/Maceio.
- Durante a montagem de uma página, o Next recusa `new Date()`: na consulta, use o `now()` do banco.

## Testes

- Só testes comuns, com Vitest, nas regras e nas rotas. Sem testes de interface gráfica por enquanto.
- Ficam em `__tests__/`, ao lado do código, com o nome `*.test.ts`. O teste da rota chama a função dela (`GET`, `POST`…) com um `NextRequest`.
- Usam um PostgreSQL de verdade, num banco separado que é recriado a cada execução. Não simule o banco para testar consultas.
- Toda rota com dados tem um teste provando que um usuário não vê nem altera os dados de outro.

## Telas

- O desenho vem do Penpot. Use só os tokens e componentes do design system. Se faltar algo, avise antes de inventar.
- **Cópia local das telas:** fica em `telas/`, fora do Git, com a imagem e as medidas de cada tela. Consulte ali antes de criar uma tela ou uma regra que ela mostra, sem depender do Penpot aberto. O `telas/LEIAME.md` explica como usar e como atualizar. Se a pasta não existir, ou se o usuário disser que mudou o desenho, peça para ele abrir o Penpot.
- **Tokens:** ficam em `src/app/globals.css`, com os mesmos nomes (`cor.fundo` é `--cor-fundo`). O topo do arquivo mostra a classe de cada grupo, como `bg-fundo`, `rounded-grande`, `texto-titulo-tela` e `p-(--espaco-16)`.
- **Componentes:** ficam em `src/components/`, um arquivo por componente do Penpot. Procure ali antes de criar outro. http://localhost:3200/design-system mostra todos juntos (só no desenvolvimento): inclua lá os novos.
- **Tela nova de quem já entrou:** vai em `src/app/(app)/`, que já traz a navegação, e começa com o `Cabecalho`.
- Toda tela funciona no celular e no PC.

## Armadilhas

- Os arquivos usados por `scripts/conta.ts` (`src/db/`, `src/lib/contas.ts` e `src/lib/senha.ts`) rodam direto no Node, sem o Next: entre eles, importe com caminho relativo e extensão `.ts`, sem `@/`.
- O mesmo vale para `src/lib/email.ts`, usado por `scripts/email.ts`.
- A imagem de produção só leva para os comandos os pacotes copiados no `Dockerfile`: se um deles passar a usar outro pacote, acrescente-o lá e teste o comando dentro da imagem.
- O relógio dos lembretes começa junto com o servidor: depois de mudar `src/lib/relogio.ts` ou `src/lib/lembretes.ts`, reinicie o app para valer.
- Se uma classe do Tailwind não aparecer no desenvolvimento, o cache do CSS ficou velho (acontece ao trocar muitos arquivos de uma vez). Salve o `src/app/globals.css` de novo.

## Fluxo de trabalho

Nenhuma alteração é feita direto na `main`. Toda mudança passa por uma branch e um PR:

1. Atualize a `main` e crie a branch: `git switch main && git pull && git switch -c <tipo>/<assunto>` (por exemplo, `feat/rotinas`, `fix/login`, `docs/readme`, `ci/testes`).
2. Faça commits pequenos, um assunto por vez. O hook roda o lint e os testes no PC.
3. Envie a branch e abra o PR: `git push -u origin HEAD` e `gh pr create`. A descrição diz o que mudou, por quê e como foi testado.
4. O GitHub roda o lint e os testes de novo (`.github/workflows/verificacao.yml`). Acompanhe com `gh pr checks --watch`. Se falhar, corrija na mesma branch.
5. O PR só vai para a `main` com tudo passando no PC e no GitHub, e com o aval do usuário.
6. Depois do merge, apague a branch no GitHub e no PC: `git switch main && git pull && git push origin --delete <branch> && git branch -d <branch>`. Só apague branch já mesclada: se o `-d` recusar, veja o que falta na `main` em vez de forçar com `-D`.

- **Versões:** MAJOR.MINOR.PATCH, com as regras no `README.md`. O PR que muda algo para quem usa acrescenta uma linha em "Não lançado", no `CHANGELOG.md`. O número só sobe no PR de lançamento, e a etiqueta e a publicação na VPS esperam o aval do usuário.
- Um PR trata de um assunto só. Mudança sem relação vai em outra branch.
- Não envie nada direto para a `main`, nem force o envio nela.

## Antes de terminar

- Testes, lint, tipos e build passando.
- `README.md` atualizado, se mudou uma rota, um comando ou uma regra.
- O hook de pré-commit (Husky) roda o lint e todos os testes, com o app no ar. Se ele cancelar o commit, corrija a causa: não pule com `--no-verify`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
