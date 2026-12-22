# Firekeeper

App web para planejar a rotina, registrar o que aconteceu de verdade e melhorar a partir disso. Vai substituir o Google Calendar do usuário. Começa como uso pessoal e pode virar um produto da Bonfire.

**Situação (21/12/2026):** conceito. Escopo da versão 1 aprovado; protótipo em andamento no Penpot (Hoje, Detalhe do bloco, Encerrar bloco, Semana, Cadastro e Objetivos aprovados; Revisão semanal e Login em revisão). No arquivo do Penpot, as telas ficam em duas páginas, **Celular** e **PC**, cada uma com o seu fluxo, e a página **Design system** guarda os padrões. A estrutura base do código existe (Next.js, Drizzle e PostgreSQL no Docker), ainda sem tabelas nem telas.

O ciclo do produto: **Objetivo → Rotina → Execução → Motivo → Ajuste → Rotina melhor.**

## Conceitos

- **Rotina:** o modelo que se repete. Tem título, descrição, dias da semana, início, término e, se fizer sentido, um objetivo ligado.
- **Compromisso:** normalmente único. Tem título, descrição, data, início, término, local ou link e pessoas.
- **Bloco:** a ocorrência de uma rotina ou de um compromisso num dia. É o bloco que guarda o resultado.
- **Time box:** o horário de término é um limite. Quando acaba, o bloco encerra e pede o resultado.
- **A Única Coisa:** o bloco mais importante do dia, sempre em destaque.

## Regras

| | Rotina | Compromisso |
|---|---|---|
| Resultado | Feito, parcial ou não feito | Realizado, remarcado, cancelado ou faltei |
| Pede motivo e ação | Em parcial e não feito | Só em "faltei" |

1. **Motivo:** uma categoria (estourou o tempo, interrupção, cansaço, imprevisto, esqueci, planejei mal) e um texto curto.
2. **Ação preventiva:** o que será feito diferente. Fica pendente até o usuário responder se funcionou.
3. **Registro rápido:** encerrar um bloco deve levar uns 15 segundos.
4. **Conflito:** se um compromisso cair em cima de uma rotina, o app avisa e oferece três saídas: mover o bloco (já sugerindo um horário livre), dispensar naquele dia ou manter os dois. Bloco dispensado não conta como falha, mas a revisão semanal mostra quantos foram. Mover pode ser desfeito.
5. **Histórico:** mudar uma rotina vale dali em diante e nunca altera os blocos passados.
6. **Objetivos:** um objetivo maior ativo, com prazo e uma lista de passos em ordem, sem divisão por ano, mês ou semana. Os passos ficam em fila: o próximo só abre quando o atual é concluído, e aí o app oferece reservar um horário para ele. Ao trocar o objetivo maior, o anterior fica no histórico.
7. **Detalhe do bloco:** tocar em qualquer bloco abre título, descrição, horário e links. No celular, sobe uma folha de baixo; no PC, abre um painel à direita, sem sair da tela Hoje. Fecha no X ou clicando fora.
8. **Links:** todo endereço no link ou na descrição fica clicável e abre em nova aba. Link de videochamada (Google Meet, por exemplo) vira o botão "Entrar", no detalhe e também direto no bloco.
9. **Encerrar bloco:** primeiro só o resultado, com um toque. "Feito" e "Realizado" já terminam ali. "Parcial", "Não feito" e "Faltei" pedem motivo, uma frase e a ação preventiva, e "Salvar" só libera com os três preenchidos. A confirmação mostra a data em que o app vai perguntar se a ação funcionou (7 dias depois).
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

Os **lembretes** no celular também fazem parte da versão 1: sem eles, o app não substitui o Google Calendar.

## Base técnica

- Next.js, Drizzle e PostgreSQL, como no Ignitab.
- Funciona no PC e no celular. PWA com notificações (no iPhone, só com o app instalado na tela de início).
- Hospedagem na VPS, com HTTPS e **login desde o primeiro dia**.
- Todo dado pertence a um usuário, para permitir o produto no futuro.
- Fuso do usuário: America/Maceio.

## Como rodar

Precisa só do Docker. Na primeira vez, crie o `.env`: `cp .env.example .env && chmod 600 .env`, e troque a senha.

```bash
docker compose up -d                          # app em http://localhost:3200
docker compose logs -f app                    # acompanhar o app
docker compose down                           # parar (os dados ficam em data/)

docker compose exec app npm run lint
docker compose exec app npm run typecheck
docker compose exec app npm run db:generate   # gera a migração a partir de src/db/schema.ts
docker compose exec app npm run db:migrate    # aplica no banco
```

- **Banco:** PostgreSQL 18 em `127.0.0.1:5434`, para usar com DBeaver ou `psql`.
- **Teste rápido:** http://localhost:3200/api/saude diz se o app fala com o banco.
- **Só no PC:** ainda não há login, então as portas ficam em `127.0.0.1`.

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

- `src/app/`: páginas e rotas do Next.js.
- `src/db/`: conexão e tabelas (Drizzle). As migrações ficam em `drizzle/`.
- `data/`: dados do PostgreSQL. Não vai para o Git.
- `video/`: apresentação do conceito. `apresentacao.html` é a fonte e `exportar.py` gera o MP4 (precisa de `playwright`, `numpy` e `ffmpeg`). As telas do vídeo são ilustrativas, não o protótipo.

## Design system

Fica na página **Design system** do arquivo do Penpot, criada em 21/12/2026.

- **Tokens** (conjunto `firekeeper`): `cor.*`, `texto.*` (13 estilos), `canto.*`, `espaco.*`, `borda.*` e `tamanho.*`. No código, eles viram variáveis CSS com os mesmos nomes.
- **Componentes:** Botão, Botão de ícone, Campo, Opção, Estado, Chave, Aviso, Bloco da semana, Navegação celular, Menu PC e Marca (logo, nas versões clara e escura).
- **Regra:** tela nova usa só tokens e componentes. Se faltar algo, ele é criado primeiro no design system.
- **Ainda sem componente** (usam só os tokens): botão com ícone e texto, alternador, seletor de dias, linhas de lista e folhas.
