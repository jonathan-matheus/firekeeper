# Firekeeper

App web para planejar a rotina, registrar o que aconteceu de verdade e melhorar a partir disso. Vai substituir o Google Calendar do usuário. Começa como uso pessoal e pode virar um produto da Bonfire.

**Situação (22/12/2026):** conceito. Escopo da versão 1 aprovado; protótipo em andamento no Penpot (Hoje, Detalhe do bloco, Encerrar bloco, Semana, Cadastro, Objetivos e Revisão semanal aprovados; Login em revisão). No arquivo do Penpot, as telas ficam em duas páginas, **Celular** e **PC**, cada uma com o seu fluxo, e a página **Design system** guarda os padrões. No código, existem a estrutura base (Next.js, Drizzle e PostgreSQL no Docker), as contas, o login, o design system, a navegação, a geração dos blocos, as APIs de rotinas, de compromissos, da agenda, dos conflitos, dos resultados, dos objetivos e da revisão, a tela de cadastro, a tela Hoje, o detalhe do bloco, a tela de encerrar, a tela Semana, a tela Objetivos e a tela Revisão. Com ela, todas as telas da versão 1 existem.

O ciclo do produto: **Objetivo → Rotina → Execução → Motivo → Ajuste → Rotina melhor.**

## Conceitos

- **Rotina:** o modelo que se repete. Tem título, descrição, dias da semana, início, término e, se fizer sentido, um objetivo ligado.
- **Compromisso:** normalmente único. Tem título, descrição, data, início, término, local ou link e pessoas.
- **Bloco:** a ocorrência de uma rotina ou de um compromisso num dia. É o bloco que guarda o resultado.
- **Time box:** o horário de término é um limite. Quando acaba, o bloco encerra e pede o resultado.
- **A Única Coisa:** a coisa mais importante do dia, sempre em destaque. É uma só, mas pode ocupar mais de um horário: estudar de manhã e à tarde são duas rotinas e a mesma coisa.

## Regras

| | Rotina | Compromisso |
|---|---|---|
| Resultado | Feito, parcial ou não feito | Realizado, remarcado, cancelado ou faltei |
| Pede motivo e ação | Em parcial e não feito | Só em "faltei" |

1. **Motivo:** uma categoria (estourou o tempo, interrupção, cansaço, imprevisto, esqueci, planejei mal) ou "Outro", que abre um campo para escrever o motivo. O que for escrito 3 vezes em "Outro" passa a aparecer entre as opções.
2. **Ação preventiva:** o que será feito diferente. Fica pendente até o usuário responder se funcionou.
3. **Registro rápido:** encerrar um bloco deve levar uns 15 segundos.
4. **Conflito:** se um compromisso cair em cima de uma rotina, o app avisa e oferece três saídas: mover o bloco (já sugerindo um horário livre), dispensar naquele dia ou manter os dois. Bloco dispensado não conta como falha, mas a revisão semanal mostra quantos foram. As três podem ser desfeitas.
5. **Histórico:** mudar uma rotina vale dali em diante e nunca altera os blocos passados.
6. **Objetivos:** um objetivo maior por vez, com prazo e uma lista de passos em ordem, sem divisão por ano, mês ou semana. Os passos ficam em fila: o próximo só abre quando o atual é concluído. Não há histórico de objetivos: para começar outro, a pessoa exclui o atual.
7. **Detalhe do bloco:** tocar em qualquer bloco abre título, descrição, horário e links. No celular, sobe uma folha de baixo; no PC, abre um painel à direita, sem sair da tela Hoje. Fecha no X ou clicando fora.
8. **Links:** todo endereço no link ou na descrição fica clicável e abre em nova aba. Link de videochamada (Google Meet, por exemplo) vira o botão "Entrar", no detalhe e também direto no bloco.
9. **Encerrar bloco:** primeiro só o resultado, com um toque. "Feito" e "Realizado" já terminam ali. "Parcial", "Não feito" e "Faltei" pedem o motivo e a ação preventiva, e "Salvar" só libera com os dois preenchidos. A confirmação mostra a data em que o app vai perguntar se a ação funcionou (7 dias depois).
10. **Cadastro:** um formulário só, com a escolha entre rotina e compromisso no topo. O time box é calculado pelo início e término. Os lembretes já vêm ligados.
11. **Edição:** ao editar uma rotina, a mudança vale "de hoje em diante" ou "só hoje". Marcar um compromisso como "Remarcado" abre a edição dele para escolher a nova data. "Excluir" pede confirmação.
12. **Contas:** só entra quem tem conta. A conta é criada por um comando no servidor, que pede a senha sem mostrá-la e guarda só o hash. O app não tem cadastro aberto.

## Telas da versão 1

1. **Hoje:** linha do tempo, bloco atual com cronômetro e A Única Coisa em destaque.
2. **Semana:** no PC, grade de sete dias por hora; no celular, a semana em miniatura e a lista do dia escolhido. O PC mostra o total de horas por tipo (A Única Coisa, rotina e compromisso).
3. **Cadastro:** rotina ou compromisso.
4. **Detalhe do bloco:** título, descrição, links e resultado.
5. **Encerrar bloco:** resultado, motivo e ação preventiva.
6. **Objetivos:** o objetivo maior e os passos até ele, em ordem.
7. **Revisão semanal:** revisa a semana anterior. Mostra o percentual cumprido (feitos sobre o total, sem os dispensados), a comparação com a semana anterior, os números por tipo, o dia a dia, os motivos mais comuns e as ações combinadas há 7 dias, que o usuário marca como "manter" ou "rever".
8. **Login:** e-mail e senha, com mensagem de erro genérica. Sem tela de cadastro nem de "esqueci a senha": no começo, as contas e as senhas novas são criadas pela linha de comando.

Os **lembretes** por e-mail também fazem parte da versão 1: sem eles, o app não substitui o Google Calendar.

## Base técnica

- Next.js, Drizzle e PostgreSQL, como no Ignitab.
- Funciona no PC e no celular, e pode ser instalado (PWA). Os lembretes vão por e-mail.
- Hospedagem na VPS, com HTTPS e **login desde o primeiro dia**.
- Todo dado pertence a um usuário, para permitir o produto no futuro.
- Fuso do usuário: America/Maceio.

## Como rodar

Precisa do Docker e, para o editor e o hook de pré-commit, do NVM: `nvm use` escolhe o Node do `.nvmrc`. Na primeira vez, crie o `.env` (`cp .env.example .env && chmod 600 .env`) e troque a senha. Depois de subir, rode o `db:migrate` e crie a sua conta.

```bash
docker compose up -d                          # app em http://localhost:3200
docker compose logs -f app                    # acompanhar o app
docker compose down                           # parar (os dados ficam em data/)

docker compose exec app npm run conta criar voce@exemplo.com   # cria a conta (pede a senha sem mostrar)
docker compose exec app npm run conta senha voce@exemplo.com   # troca a senha e encerra as sessões abertas

docker compose exec app npm test              # testes automáticos, num banco separado
docker compose exec app npm run lint
docker compose exec app npm run typecheck
docker compose exec app npm run email voce@exemplo.com         # testa o envio de e-mail
docker compose exec app npm run icones        # refaz os ícones do app a partir da marca
docker compose exec app npm run db:generate   # gera a migração a partir de src/db/schema.ts
docker compose exec app npm run db:migrate    # aplica no banco
```

- **Hook de pré-commit:** o Husky roda o lint e todos os testes antes de cada commit, no container, e cancela o commit se algo falhar. Ative uma vez por clone, no PC, com `nvm use && npm run prepare` (depois do primeiro `docker compose up -d`, que instala as dependências). O hook fica em `.husky/pre-commit`.
- **Banco:** PostgreSQL 18 em `127.0.0.1:5434`, para usar com DBeaver ou `psql`.
- **Teste rápido:** http://localhost:3200/api/saude diz se o app fala com o banco.
- **Só no PC:** este é o ambiente de desenvolvimento, então as portas ficam em `127.0.0.1`.
- **Testes:** gravam de verdade no banco `firekeeper_teste`, apagado e recriado com as migrações a cada `npm test`. O banco de desenvolvimento não é tocado.

## API First

- **Toda função existe primeiro na API** (`src/app/api/`), e a tela só consome. Nada de Server Actions.
- **Três camadas:** a regra fica em `src/lib/` e recebe o banco como parâmetro; a rota só traduz HTTP; a tela chama a rota com `fetch`. Para a primeira carga, uma página pode ler direto de `src/lib/`, sem passar por HTTP, mas sem regra própria.
- **Erros:** sempre `{ "erro": { "codigo", "mensagem" } }`, com o status HTTP certo. O código é para o programa, e a mensagem, para a pessoa. Alguns trazem mais dados, como as rotinas em conflito.
- **Rotas que alteram dados:** recebem JSON, lido com `lerJson()`, que também barra formulários de outros sites.
- **Testes:** Vitest, nas regras e nas rotas, sem interface gráfica.

| Rota | O que faz |
|---|---|
| `POST /api/sessao` | Entra com `{ email, senha }`. 204, 400, 401, 429 ou 503 |
| `GET /api/sessao` | Diz quem está usando. 200 ou 401 |
| `DELETE /api/sessao` | Sai. 204 |
| `GET /api/saude` | Diz se o app fala com o banco |
| `GET /api/rotinas` | Lista as rotinas, por horário. 200 |
| `POST /api/rotinas` | Cria uma rotina. 201, 400 ou 409 |
| `GET /api/rotinas/<id>` | Mostra uma rotina. 200 ou 404 |
| `PATCH /api/rotinas/<id>` | Edita, com `vale`: `"hoje_em_diante"` ou `"so_hoje"`. 200, 400, 404 ou 409 |
| `DELETE /api/rotinas/<id>` | Exclui a rotina e os blocos que ainda não terminaram. 204 ou 404 |
| `POST /api/compromissos` | Cria um compromisso. 201 ou 400 |
| `GET /api/compromissos/<id>` | Mostra um compromisso. 200 ou 404 |
| `PATCH /api/compromissos/<id>` | Edita ou remarca. 200, 400, 404 ou 409 |
| `DELETE /api/compromissos/<id>` | Exclui o compromisso e o bloco que ainda não terminou. 204 ou 404 |
| `GET /api/agenda` | Os blocos de hoje, de um dia (`?dia=2026-12-23`) ou da semana em que ele cai (`?semana=2026-12-23`). 200 ou 400 |
| `POST /api/blocos/<id>/conflito` | Resolve o conflito de um bloco de rotina. 200, 400, 404 ou 409 |
| `DELETE /api/blocos/<id>/conflito?acao=mover` | Desfaz `mover`, `dispensar` ou `manter`. 200, 400, 404 ou 409 |
| `PUT /api/blocos/<id>/resultado` | Registra ou troca o resultado do bloco. 200, 400, 404 ou 409 |
| `PUT /api/blocos/<id>/avaliacao` | Responde se a ação preventiva funcionou. 200, 400, 404 ou 409 |
| `GET /api/motivos` | Os motivos que a pessoa mais escreveu em "Outro". 200 |
| `GET /api/acoes` | As ações que esperam essa resposta. 200 |
| `GET /api/objetivos` | O objetivo maior, ou `null`. 200 |
| `POST /api/objetivos` | Cadastra o objetivo maior. 201, 400 ou 409 |
| `PATCH /api/objetivos/<id>` | Edita o objetivo. 200, 400, 404 ou 409 |
| `DELETE /api/objetivos/<id>` | Exclui o objetivo e os passos. 204 ou 404 |
| `PUT /api/passos/<id>/progresso` | Registra quanto do passo já foi feito. 200, 400, 404 ou 409 |
| `GET /api/revisao` | Os números da semana passada ou da semana de um dia (`?semana=2026-12-14`). 200 ou 400 |

As rotas com dados respondem 401 sem sessão. O que é de outro usuário responde 404, como se não existisse.

**Campos da rotina:** `titulo`, `descricao`, `diasSemana` e `diasUnicaCoisa` (de 0, domingo, a 6, sábado), `inicio` e `termino` (`"07:30"`), `lembrete` e `objetivoId` (o objetivo maior, ou `null`). Para criar, são obrigatórios o título, os dias e os horários. Na edição, vão só os que mudam.

- **"De hoje em diante"** devolve `{ rotina }`. O que já terminou não muda.
- **"Só hoje"** aceita título, descrição e horários, e devolve `{ bloco }`. Responde 409 `sem_bloco_hoje` se a rotina não cair hoje, ou `bloco_terminado` se o bloco de hoje já tiver acabado.
- **A Única Coisa:** se outra rotina já for a única em algum dos dias, a resposta é 409 `unica_coisa_ocupada`, com `conflitos: [{ id, titulo, dias }]`, e nada é salvo. Para trocar, repita o pedido com `trocarUnicaCoisa: true`: a outra deixa de ser a única só nesses dias. Se for a mesma coisa em outro horário, repita com `juntarUnicaCoisa: true`: as duas ficam ligadas e valem no mesmo dia. Só dá para juntar se a resposta trouxe `podeJuntar: true`, ou seja, se os conflitos não são com coisas diferentes.

**Campos do compromisso:** `titulo`, `descricao`, `dia` (`"2026-12-23"`), `inicio` e `termino` (`"15:00"`), `local` (um endereço ou um link), `pessoas` (lista de nomes) e `lembrete`. Para criar, são obrigatórios o título, o dia e os horários. Na edição, vão só os que mudam. Não há uma lista de compromissos: eles aparecem na agenda.

- **Compromisso que já terminou** só pode ser remarcado, para um horário que ainda não passou: o bloco antigo fica no histórico. Outra mudança responde 409 `compromisso_terminado`.

**Agenda:** devolve `{ hoje, de, ate, vespera, dias, totais, conflitos }`. Abrir um dia gera os blocos dele.

- **`vespera`:** os blocos do dia anterior ao período que passam da meia-noite. Eles continuam pertencendo ao dia em que começaram, e não entram em `dias` nem em `totais`.
- **`dias`:** todos os dias do período, até os vazios, cada um com `{ dia, unicaCoisaId, blocos }`. O `unicaCoisaId` é o primeiro bloco de A Única Coisa do dia, ou `null`: os outros têm `unicaCoisa: true`.
- **`totais`:** os minutos de `unicaCoisa`, `rotina` e `compromisso` no período. A Única Coisa não entra na conta de rotina, e o bloco dispensado, o remarcado e o cancelado não entram em nenhuma.
- **Período:** a semana vai de segunda a domingo. Dá para ver qualquer dia passado e até um ano à frente.
- **Horários dos blocos:** `inicio` e `termino` são momentos em UTC (`"2026-12-23T18:00:00.000Z"`), para a tela contar o tempo.
- **`conflitos`:** cada rotina com um compromisso em cima, como `{ dia, blocoId, compromissoBlocoIds, titulos, encontro, sugestao }`. Os `titulos` são os dos compromissos, e `encontro` é quando o primeiro cai em cima da rotina. A `sugestao` é `{ inicio, termino }`, ou `null` se não houver horário livre no dia.

**Conflitos:** só existem entre rotina e compromisso, e enquanto nenhum dos dois terminou. As saídas mexem só no bloco da rotina, naquele dia, e devolvem `{ bloco }`.

- **Mover:** `{ "acao": "mover", "inicio": "10:00" }`. Mantém a duração e o dia, e responde 409 `horario_indisponivel` se o horário estiver ocupado ou já tiver passado.
- **Dispensar:** `{ "acao": "dispensar" }`. O bloco continua na agenda, com `dispensado: true`, e deixa o horário livre.
- **Manter os dois:** `{ "acao": "manter" }`. O aviso só volta se outro compromisso cair em cima.
- **Sugestão:** o primeiro horário livre depois do atual ou, se não houver, o último antes dele. Não passa da meia-noite nem começa antes do primeiro bloco do dia.
- **Desfazer:** vale para as três saídas, até o bloco terminar. O movido volta ao horário da rotina, com `movidoDe` vazio.

**Resultado:** `{ "resultado": "feito" }`. As listas ficam em `src/lib/campos-resultado.ts`, e as regras, em `src/lib/resultados.ts`.

- **Rotina:** `feito`, `parcial` ou `nao_feito`. **Compromisso:** `realizado`, `remarcado`, `cancelado` ou `faltei`.
- **`parcial`, `nao_feito` e `faltei`** exigem também `motivo` (`estourou_o_tempo`, `interrupcao`, `cansaco`, `imprevisto`, `esqueci`, `planejei_mal` ou `outro`) e `acao` (o que será feito diferente, com até 280 caracteres). Com `outro`, o `motivoTexto` é o próprio motivo: obrigatório, com até 40 caracteres. Com os demais, é um detalhe opcional, com até 280. Nos outros resultados, esses campos são ignorados.
- **Motivos frequentes:** `/api/motivos` devolve `{ frequentes: ["Acordei tarde"] }`, com até 6 motivos escritos 3 vezes ou mais em `outro`. Maiúsculas, acentos e pontuação não contam como diferença, e vale a grafia mais recente. Para usar um deles, envie `outro` com esse texto.
- **Quando:** qualquer bloco até o fim de hoje, mesmo antes do horário. De amanhã em diante, só `remarcado` e `cancelado`; os outros respondem 409 `bloco_futuro`. Um bloco dispensado responde 409 `bloco_dispensado`.
- **Remarcar:** primeiro o resultado `remarcado`, e depois o `PATCH` do compromisso com a nova data. O bloco antigo fica no histórico, e nasce outro.
- **"Funcionou?":** a resposta traz `perguntarEm`, 7 dias depois do registro. A partir desse dia, a ação aparece em `/api/acoes`, até receber `{ "avaliacao": "manter" }` ou `"rever"`. Antes dele, a resposta é 409 `cedo_demais`. Trocar a ação recomeça os 7 dias; corrigir só o motivo, não.

**Objetivos:** `{ "titulo": "Viver da minha empresa", "prazo": "2029-12", "passos": [{ "titulo": "Enviar 3 propostas" }] }`. Para cadastrar, os três são obrigatórios, com até 50 passos. As regras ficam em `src/lib/objetivos.ts`.

- **Um por pessoa:** o `GET` devolve `{ objetivo }`, que é `null` se não houver nenhum. Cadastrar o segundo responde 409 `ja_existe`.
- **Passo:** `{ id, titulo, quantidade, feitos, situacao }`. A `situacao` é `concluido`, `atual` ou `fechado`: o atual é sempre o primeiro que não terminou, e por isso o próximo abre sozinho.
- **Quantidade:** sem o campo `quantidade`, ela vem do número logo depois do verbo: "Enviar 3 propostas" são 3. Sem número ali, é 1. "Faturar 10 mil reais" também é 1.
- **Progresso:** `{ "feitos": 2 }` é o total, e não quanto somar, para um pedido repetido não contar duas vezes. A resposta é `{ objetivo, abriu }`, em que `abriu` é o próximo passo, só quando este se completa. Um passo ainda fechado responde 409 `passo_fechado`. Diminuir reabre um passo concluído, e o andamento do seguinte fica guardado. Só vale para o último concluído: nos outros, a resposta é 409 `passo_concluido`.
- **Editar os passos:** envie a lista inteira, na nova ordem, com o `id` dos que já existem. O que faltar é excluído. Os concluídos ficam no começo, e só o texto deles muda (409 `passo_concluido`). A quantidade precisa ser maior que o já feito (409 `quantidade_ja_feita`).
- **Prazo:** é um mês, e não pode ser um que já passou. Se venceu depois, o resto ainda pode ser editado.

**Revisão:** devolve `{ hoje, de, ate, cumprido, anterior, dispensados, unicaCoisa, rotinas, compromissos, dias, motivos, acoes }`. As contas ficam em `src/lib/revisao.ts`, com testes. Vai até a semana atual.

- **O que conta:** o bloco que já terminou ou já tem resultado. O que terminou sem resultado entra no total e aparece em `cumprido.semResultado`. Os dispensados, os remarcados e os cancelados não entram.
- **Percentual:** feitos e realizados sobre o total. Sem nenhum bloco, é `null`, e não zero. A `anterior.diferenca` é em pontos.
- **`unicaCoisa`** conta dias, e não blocos: o dia só é cumprido com todos os blocos dela feitos, e só entra na conta quando o último termina ou tem resultado. Os blocos já estão dentro de `rotinas`. Em `naoFeitos`, entram também as faltas.
- **`motivos`:** do mais comum para o menos comum. Cada motivo escrito em `outro` conta separado, com o nome em `texto`. O `horario` só vem quando o motivo se repete numa janela de até 3 horas.
- **`acoes`:** as combinadas nos blocos daquela semana, já avaliadas ou não. `podeAvaliar` diz se os 7 dias passaram.

## Rotinas, compromissos e blocos

`gerarBlocos()` (`src/lib/blocos.ts`) cria os blocos dos dias pedidos, no fuso America/Maceio. Ela pode rodar várias vezes sem repetir nada.

- **O bloco copia os dados da origem.** Por isso, editar ou excluir uma rotina ou um compromisso não muda o histórico.
- **Bloco que já terminou, ou que já tem resultado, nunca muda.** O outro acompanha a origem, a não ser que tenha sido ajustado só naquele dia (`ajustado`). Mesmo ajustado, ele acompanha A Única Coisa da rotina.
- **`vale_desde`:** uma rotina não gera blocos que terminaram antes desse momento. Toda mudança passa por `src/lib/rotinas.ts`, que antes gera os dias passados que não foram abertos e depois atualiza os futuros já gerados.
- **A Única Coisa:** a rotina guarda em quais dias da semana ela é a única (`dias_unica_coisa`), porque a troca com outra rotina vale só nos dias em que as duas coincidem. As rotinas que são a mesma coisa têm o mesmo `unica_grupo` e podem coincidir. Desligar A Única Coisa numa delas desfaz a ligação. O banco não impede duas coisas diferentes no mesmo dia: quem recusa é `src/lib/rotinas.ts`. Se a única do dia já terminou, a troca só vale a partir do próximo dia.
- **Depois da meia-noite:** se o término for menor que o início, a rotina ou o compromisso termina no dia seguinte, e o bloco pertence ao dia em que começa.

## Tela Hoje

Fica em `src/app/(app)/hoje/`, e as contas, em `src/lib/linha-do-tempo.ts`, com testes.

- **Cartão em destaque:** o bloco que está acontecendo, com o tempo que resta. Se houver dois, vale A Única Coisa e, depois, o que começou por último. Sem nenhum, mostra quanto falta para A Única Coisa. Só ela é laranja: os outros usam a cor do tipo.
- **O dia:** uma lista, no celular, sem repetir o bloco do cartão; uma linha do tempo por hora, no PC, da primeira à última hora ocupada.
- **Largura, no PC:** a coluna da direita só existe quando há cartão em destaque ou o "Funcionou?". Sem eles, a linha do tempo ocupa a tela toda.
- **Atualização:** o cronômetro usa o relógio do aparelho. A tela busca os dados de novo quando o dia vira e quando a pessoa volta ao app.
- **"Entrar":** aparece no bloco e no cartão quando há uma videochamada, e abre em outra aba.
- **Resultados:** o bloco encerrado sai do cartão e mostra o resultado na lista e na linha do tempo. O remarcado e o cancelado ficam apagados, como o dispensado.
- **"Funcionou?":** a ação combinada há 7 dias, com "Sim, manter" e "Não, rever". Aparece uma por vez, da mais antiga para a mais nova: no PC, ao lado do dia; no celular, depois da lista.
- **"Para onde isso leva":** só no PC, quando a rotina do cartão está ligada ao objetivo. Vai do bloco ao passo atual e ao objetivo.

## Tela Semana

Fica em `src/app/(app)/semana/` e usa as posições de `src/lib/linha-do-tempo.ts`, como a tela Hoje.

- **Endereço:** `/semana?dia=2026-12-24` abre a semana desse dia, já com ele escolhido no celular. Sem o dia, ou com um que não existe, vale hoje. O dia continua no endereço ao abrir e fechar o detalhe e o cadastro (`src/lib/endereco.ts`).
- **PC:** a grade dos sete dias, com a marca de agora e as horas de cada tipo. **Celular:** a semana em miniatura e a lista do dia escolhido.
- **"Esta semana":** volta para a semana atual, com hoje escolhido. No PC, fica junto das setas; no celular, abaixo do título, só fora da semana atual. É o mesmo botão da Revisão (`src/app/(app)/esta-semana.tsx`).
- **Horas mostradas:** das 7h às 19h, ou mais, se houver blocos fora disso.
- **Depois da meia-noite:** o bloco continua no dia seguinte, mas só conta uma vez nos totais.
- **Conflito:** um aviso fixo, um por vez, abre a folha com as três saídas (`?conflito=<id do bloco>`, em `src/app/(app)/conflito/`). Depois, o aviso com "Desfazer" fica 10 segundos.
- **Blocos no mesmo horário:** o compromisso fica por cima da rotina se o nome dela continuar à vista. Se não, ficam lado a lado.
- **Resultados:** só o remarcado e o cancelado aparecem na semana, apagados, porque deixam o horário livre. Os outros ficam no detalhe.
- **Ainda não entraram:** os feriados.

Os avisos com "Desfazer" passam todos por `useAvisos()` (`src/app/(app)/avisos.tsx`), um por vez.

## Detalhe do bloco

Fica em `src/app/(app)/detalhe/` e abre pelo endereço, `?bloco=<id>`. Usa os blocos que a tela de trás já carregou, sem outra chamada à API.

- **Links:** as contas ficam em `src/lib/links.ts`, com testes. Um endereço no meio da descrição vira link. Sozinho numa linha, ou como `Nome: endereço`, vira um cartão. Só valem endereços `http` e `https`.
- **Sem `https://`:** no meio do texto, só conta com `www.` ou com uma barra depois do domínio (`exemplo.com/aula`), para não confundir com o fim de uma frase.
- **Videochamada:** Google Meet, Zoom, Microsoft Teams, Jitsi Meet e Webex. Vale a do campo "Link ou local" ou, sem ela, a primeira da descrição.
- **Resultado:** mostra o motivo e a ação combinada. O botão é "Encerrar bloco" durante o horário, "Marcar resultado" fora dele e "Mudar resultado" depois.
- **Ainda não entrou:** o objetivo da rotina.

## Tela de encerrar

Fica em `src/app/(app)/encerrar/` e abre pelo endereço, `?encerrar=<id do bloco>`, na tela Hoje e na Semana. Os textos e as escolhas de cada bloco ficam em `src/lib/textos-resultado.ts`, com testes.

- **Escolhas:** só as que a API aceita. De amanhã em diante, um compromisso só pode ser remarcado ou cancelado, e uma rotina não tem o que marcar.
- **"Outro":** abre o campo para escrever o motivo. Os motivos frequentes aparecem antes dele, como opções, e já valem com um toque.
- **Motivo e ação:** a folha não fecha com um clique fora, para ninguém perder o que digitou. Ao mudar um resultado, os textos de antes já vêm preenchidos.
- **"Remarcado"** registra o resultado e abre a edição do compromisso na nova data (`?compromisso=<id>&remarcar=sim`). Fechar sem salvar mantém o resultado, sem criar outro bloco.
- **No fim:** "A seguir" mostra o próximo bloco de hoje, ou a folha diz quando vai perguntar se a ação funcionou.

## Tela Objetivos

Fica em `src/app/(app)/objetivos/`. O formulário abre pelo endereço, `?objetivo`, para cadastrar e para editar. As contas e os textos ficam em `src/lib/textos-objetivo.ts`, com testes.

- **Sem objetivo:** só o botão "Cadastrar objetivo".
- **"+1":** soma um ao passo atual, e o aviso tem "Desfazer". Ao completar, o próximo abre na própria lista.
- **"Desmarcar":** fica no último passo concluído e tira um do que foi feito. Para voltar mais, desmarque um por vez, do último para o primeiro.
- **Formulário:** Enter abre um passo logo abaixo, até no meio da lista, e um campo vazio não vira passo. Os concluídos não podem ser removidos.
- **Excluir:** pede confirmação e apaga também os passos. Não dá para desfazer.
- **Pergunta de foco:** só no PC e só com uma Única Coisa por fazer, hoje ou amanhã.
- **Fora por enquanto (22/12/2026):** a folha "Passo concluído" e o "Reservar horário", que continuam no Penpot.

## Tela Revisão

Fica em `src/app/(app)/revisao/` e abre na semana passada. As setas trocam a semana pelo endereço, `?semana=<um dia dela>`, até a atual, e "Esta semana" vai direto para ela. Os números vêm de `src/lib/revisao.ts`, e os textos, de `src/lib/textos-revisao.ts`, os dois com testes.

- **Cumprido:** o percentual, a diferença para a semana anterior e o que ficou fora da conta. Os blocos sem resultado aparecem no fim da barra, na cor do trilho.
- **Dia a dia:** a barra é laranja a partir de 80%. Um dia sem blocos mostra um traço.
- **Motivos:** a frase embaixo só aparece quando o mais comum se repetiu.
- **Ações:** as combinadas naquela semana. Antes dos 7 dias, a tela diz quando vai perguntar. "Mudar" troca uma resposta já dada.

## Tela de cadastro

Fica em `src/app/(app)/cadastro/` e abre por cima de qualquer tela, pelo endereço: `?novo`, `?rotina=<id>` ou `?compromisso=<id>`. Por isso, o botão de voltar fecha, e qualquer tela abre a edição com um link.

- **Horários:** a pessoa digita `7`, `7h30`, `07:30` ou `730`, e o campo mostra o que o app entendeu (`7h30`).
- **A Única Coisa:** a chave vale para todos os dias da rotina. Se outra já ocupa algum deles, a folha "Trocar A Única Coisa?" abre ao salvar, com as saídas trocar, "É a mesma coisa" e manter. Todas já salvam. "É a mesma coisa" não aparece se os dias são de coisas diferentes.
- **"Só hoje"** mostra os dados do bloco de hoje, sem perder o que já foi digitado.
- **"Desfazer"**, depois de criar, exclui o bloco novo e devolve A Única Coisa a quem a perdeu na troca.
- **Com quem:** os nomes são separados por vírgula ou por "e".
- **Objetivo:** liga a rotina ao objetivo maior, e só aparece para quem tem um. Se ele for excluído, a rotina continua, sem a ligação.

As contas e os textos ficam em `src/lib/cadastro.ts` e `src/lib/horario.ts`, com testes. As telas chamam a API com `pedir()` (`src/lib/pedir.ts`).

## Lembretes

Vão por e-mail, para o endereço da conta: 5 minutos antes de uma rotina e 10 antes de um compromisso. A chave "Lembrete" do cadastro liga e desliga cada um.

- **Relógio:** o próprio servidor procura o que está na hora, uma vez por minuto (`src/instrumentation.ts` e `src/lib/relogio.ts`). Funciona com o app fechado, porque ele gera os blocos que faltam.
- **Sem repetir:** o bloco guarda o início já lembrado (`lembrete_de`). Se ele mudar de horário, sai outro lembrete.
- **Falha no envio:** tenta de novo a cada minuto, até o bloco começar. O que já começou não é mais lembrado. O log mostra só o código do erro.
- **Não saem:** os do bloco dispensado, do que já tem resultado e do que foi excluído.
- **Configuração:** as variáveis `SMTP_*` e `EMAIL_REMETENTE` do `.env`. Sem elas, os lembretes ficam desligados, e o log diz isso quando o servidor sobe. Depois de mudar o `.env`, rode `docker compose up -d`.
- **Teste:** `docker compose exec app npm run email voce@exemplo.com` envia um e-mail na hora.
- **Só com o servidor ligado:** no PC desligado, nada sai.

As regras ficam em `src/lib/lembretes.ts`, e o texto, em `src/lib/textos-lembrete.ts`, com testes.

## App instalável

O manifesto fica em `src/app/manifest.ts`, e os ícones, em `public/icones/` e `src/app/` (`favicon.ico` e `apple-icon.png`). Instalado, o app abre em janela própria, sem a barra do navegador.

- **No PC e no Android, com o Chrome:** use "Instalar" na barra de endereço ou no menu.
- **No iPhone, com o Safari:** Compartilhar e depois "Adicionar à Tela de Início".
- **Precisa de HTTPS**, menos no `localhost`. Por isso, no celular só dá para instalar depois da publicação.
- **Sem internet, o app não abre:** ele não guarda telas nem dados no aparelho.
- **Ícones:** saem da chama da marca com `npm run icones` (`scripts/icones.ts`). Se a marca ou o `--cor-fundo` mudar, atualize também o script ou `src/lib/identidade.ts`.
- **Sem login:** o aparelho busca o manifesto e os ícones sem o cookie, então o `src/proxy.ts` deixa os dois passarem.

## Imagem de produção

O `Dockerfile` monta o app otimizado, pronto para rodar sem o código na máquina. O build é feito no PC, porque a VPS tem 1 vCPU:

```bash
docker build -t firekeeper:$(node -p 'require("./package.json").version') .
```

- **Ao subir:** aplica as migrações pendentes (`scripts/migrar.ts`) e só então liga o servidor, na porta 3000. Se uma migração falhar, o servidor não sobe.
- **Configuração:** vem das variáveis de ambiente, as mesmas do `compose.yml`. Só a `DATABASE_URL` é obrigatória. O `.env` e os dados nunca entram na imagem.
- **Comandos dentro dela:** `docker exec -it <container> npm run conta criar <e-mail>`, `npm run conta senha <e-mail>` e `npm run email <e-mail>`.
- **Saúde:** o `docker ps` mostra `unhealthy` se o app parar de responder ou perder o banco.
- **Usuário:** roda sem root, com o usuário `node`.
- **Login só com HTTPS**, menos no `localhost`: em produção, o cookie da sessão é `Secure`.

## Versões

O Firekeeper segue o padrão **MAJOR.MINOR.PATCH** (versionamento semântico), como `0.1.0`. O que mudou em cada versão está no `CHANGELOG.md`.

| Parte | Quando sobe | Exemplo |
|---|---|---|
| **MAJOR** | Muda algo que já existia de um jeito incompatível, ou exige uma ação de quem usa | Refazer o cadastro das rotinas |
| **MINOR** | Novidade que não quebra nada | A tela Objetivos |
| **PATCH** | Correção, sem novidade | Um espaço vazio na tela Hoje |

- Quando uma parte sobe, as da direita voltam a zero: `0.1.3` vira `0.2.0`.
- **Antes da 1.0.0**, o app ainda está em construção, e uma mudança incompatível sobe só o MINOR. A `1.0.0` sai quando todas as telas da versão 1 estiverem prontas.
- **Durante o trabalho:** o PR que muda algo para quem usa acrescenta uma linha em "Não lançado", no `CHANGELOG.md`, em "Novidades" ou "Correções". Ele não mexe no número da versão.

**Para lançar uma versão:**

1. Numa branch `versao/X.Y.Z`, rode `docker compose exec app npm version X.Y.Z --no-git-tag-version`, que muda o `package.json` e o `package-lock.json`.
2. No `CHANGELOG.md`, passe o que está em "Não lançado" para `## [X.Y.Z] - AAAA-MM-DD`.
3. Abra o PR com o título `Versão X.Y.Z`. Depois do merge, marque o commit na `main` e envie só a etiqueta:

   ```bash
   git switch main && git pull
   git tag -a vX.Y.Z -m "Versão X.Y.Z" && git push origin vX.Y.Z
   ```

4. Publique na VPS, como em "Versão nova", abaixo.

A imagem Docker leva o mesmo número. Para ver qual está no ar: `ssh bf_fedora_44 docker ps --filter name=firekeeper-app`.

## Produção na VPS

O app fica em `/root/firekeeper/`, na VPS `bf_fedora_44`, no endereço https://firekeeper.getbonfire.com.br. Os arquivos estão em `deploy/vps/`. O merge de um PR não publica nada.

- **Rede:** nenhuma porta publicada. Só o proxy Caddy fala com o app, e cuida do HTTPS. O banco fica numa rede interna.
- **DNS:** só o registro A, para `179.197.64.118`, sem AAAA. Por IPv6, o proxy vê todos os visitantes com o mesmo IP, e o limite de tentativas de login seria dividido entre todos.
- **Dados:** os da VPS são separados dos do PC.

### Primeira publicação

1. Crie o registro A do subdomínio na Hostinger.
2. No PC, monte e envie a imagem, os arquivos e a configuração do proxy:

   ```bash
   V=$(node -p 'require("./package.json").version')
   docker build -t firekeeper:$V .
   docker save firekeeper:$V | gzip -1 | ssh bf_fedora_44 'gunzip | docker load'
   ssh bf_fedora_44 'mkdir -p -m 700 /root/firekeeper'
   scp deploy/vps/{compose.yml,.env.example,backup.sh,restaurar.sh,testar-backup.sh} bf_fedora_44:/root/firekeeper/
   scp deploy/vps/systemd/* bf_fedora_44:/etc/systemd/system/
   scp deploy/vps/firekeeper.getbonfire.com.br.caddy bf_fedora_44:/root/proxy/sites/
   ```

3. Na VPS, em `/root/firekeeper/`: copie o `.env.example` para `.env`, com `chmod 600`, preencha a senha do banco e o e-mail, e rode `docker compose up -d`.
4. Ligue o endereço: `docker exec proxy caddy validate --config /etc/caddy/Caddyfile` e, se estiver certo, `docker exec proxy caddy reload --config /etc/caddy/Caddyfile`.
5. Crie a conta e teste o e-mail: `docker compose exec app npm run conta criar <e-mail>` e `docker compose exec app npm run email <e-mail>`.
6. Ligue o backup: `systemctl daemon-reload && systemctl enable --now firekeeper-backup.timer`. No PC, copie `deploy/vps/systemd-pc/*` para `~/.config/systemd/user/` e rode `systemctl --user daemon-reload && systemctl --user enable --now firekeeper-puxar-backup.timer`.
7. Copie também o arquivo `.caddy` para `infra/proxy/sites/`, no PC, que guarda a cópia do proxy.

### Versão nova

Primeiro lance a versão, como em "Versões". Depois, na `main` e no commit da etiqueta, monte e envie a imagem, como acima, e troque a versão, com um backup antes:

```bash
ssh bf_fedora_44 "cd /root/firekeeper && ./backup.sh && sed -i 's/^FIREKEEPER_VERSAO=.*/FIREKEEPER_VERSAO=$V/' .env && docker compose up -d app"
```

Se algo em `deploy/vps/` mudou, copie também o arquivo antes.

Para voltar atrás, ponha a versão anterior no `.env` e rode `docker compose up -d app`. Se a versão nova trouxe uma migração, restaure também o backup.

### Backup

- **Na VPS:** todo dia às 03:40, em `/root/backups/firekeeper/`, por 7 dias.
- **No PC:** copiado todo dia às 12:55 para `~/Backups/firekeeper/`, por 30 dias, com a cópia conferida.
- **Testar:** `deploy/vps/testar-backup.sh <arquivo>` restaura num banco descartável e mostra o que voltou, sem tocar na produção.
- **Restaurar:** na VPS, `./restaurar.sh <arquivo>`. O backup entra primeiro num banco à parte e só depois troca de lugar com o atual, que fica guardado em `antes-da-restauracao-….sql.gz`. Esse arquivo não é apagado sozinho.

## Contas e sessões

- **Senha:** de 12 a 256 caracteres, guardada só como hash (scrypt).
- **Sessão:** vale 30 dias. A tela não tem botão de sair, porque o app é de uso pessoal; para encerrar as sessões, troque a senha ou use `DELETE /api/sessao`. O cookie leva um token aleatório, e o banco guarda só o hash dele.
- **Tentativas:** em 15 minutos, 5 falhas do mesmo e-mail no mesmo endereço, 20 do mesmo endereço ou 50 do mesmo e-mail bloqueiam o login. Libera sozinho.
- **Endereço de quem entra:** vem do último item do `X-Forwarded-For`. Na VPS, o app precisa ficar atrás do Caddy, que escreve esse cabeçalho.
- **Rota ou página nova:** a rota da API usa `comUsuario()` (`src/lib/api.ts`), e a página chama `exigirUsuario()` (`src/lib/sessao-atual.ts`). As duas filtram pelo id do usuário recebido. O `src/proxy.ts` só vê se o cookie existe.

## Fora da versão 1

Integração com o Google Calendar, receber convites de outras pessoas, MCP, cadastro público, planos e cobrança.

## Ordem de construção

1. Protótipo no Penpot: Hoje, Encerrar bloco e Semana
2. Login, rotinas, compromissos e tela Hoje
3. Resultado, motivo e ação preventiva
4. Lembretes e publicação na VPS
5. Objetivos
6. Revisão semanal

Depois da etapa 4, usar junto com o Google Calendar por umas duas semanas, até confiar nos lembretes.

## Nome

Firekeeper é a guardiã da fogueira em Dark Souls: manter o fogo aceso é manter a rotina. **Antes de virar produto, pesquisar marca e domínio**, porque o nome vem do jogo e nada foi verificado.

## Pasta

- `src/app/`: páginas do Next.js. As rotas da API ficam em `src/app/api/`.
- `src/db/`: conexão e tabelas (Drizzle). As migrações ficam em `drizzle/`.
- `src/lib/`: contas, sessões, login, rotinas, compromissos, blocos, agenda e conflitos. Os testes ficam em `__tests__/`.
- `public/icones/`: os ícones do app instalado.
- `scripts/`: os comandos de contas (`conta.ts`), de teste do e-mail (`email.ts`) e dos ícones (`icones.ts`), e o que aplica as migrações em produção (`migrar.ts`).
- `deploy/vps/`: o que roda na VPS (compose, proxy e backup).
- `testes/`: preparação do banco de teste.
- `data/`: dados do PostgreSQL. Não vai para o Git.
- `video/`: apresentação do conceito. `apresentacao.html` é a fonte e `exportar.py` gera o MP4 (precisa de `playwright`, `numpy` e `ffmpeg`). As telas do vídeo são ilustrativas, não o protótipo.

## Design system

Fica na página **Design system** do arquivo do Penpot, criada em 21/12/2026.

- **Tokens** (conjunto `firekeeper`): `cor.*`, `texto.*` (13 estilos), `canto.*`, `espaco.*`, `borda.*` e `tamanho.*`. No código, eles ficam em `src/app/globals.css`, com os mesmos nomes; os de texto viram classes (`texto.titulo.tela` é `texto-titulo-tela`).
- **Componentes:** Botão, Botão de ícone, Campo, Opção, Estado, Chave, Aviso, Bloco da semana, Navegação celular, Menu PC, Marca (logo, nas versões clara e escura), Alternador, Dia da semana, Time box, Linha com chave, Escolha, Botão com ícone e Folha. No código há também a Etiqueta e o Cartão de link, tirados da tela do detalhe.
- **No código:** os componentes ficam em `src/components/`, e http://localhost:3200/design-system mostra todos juntos, para comparar com o Penpot (só no desenvolvimento).
- **Regra:** tela nova usa só tokens e componentes. Se faltar algo, ele é criado primeiro no design system.
- **Ainda sem componente** (usam só os tokens): linhas de lista.

## Licença

[MIT](LICENSE).
