# Jujutsu Cards

Jogo de cartas estratégico inspirado em Jujutsu Kaisen, desenvolvido com React, TypeScript e Vite. O projeto inclui perfis, convites temporários, salas, partidas, inspeção de personagens/habilidades e painel administrativo SaaS.

## Funcionalidades

- Sorteio aleatório de personagens/decks ao iniciar uma partida.
- Modos de batalha 1v1, 2v2 e 5v5.
- Partidas locais ou em salas com suporte a sincronização PvP.
- Arena com tabuleiro, técnicas, reservas, itens, histórico e resultado da batalha.
- Aba **Decks** com um cartão por personagem no estilo dos slots da arena.
- Popup de personagem com status base e uma carta visual para cada habilidade.
- Solicitações de convite, aprovação administrativa e convites com validade de 24 horas.
- Painel exclusivo para administradores.

## Requisitos

- Node.js 20 ou superior
- npm
- Opcional: projeto Supabase para autenticação, perfis e dados remotos

## Instalação

```bash
npm install
npm run dev
```

Build de produção:

```bash
npm run build
```

## Fluxo de partida

1. Entre com um perfil de jogador.
2. Abra o lobby e clique em um modo: 1v1, 2v2 ou 5v5.
3. O clique no modo inicia a partida e sorteia aleatoriamente cinco personagens para o jogador e cinco para o adversário.
4. Não há seleção manual de elenco; a composição da partida é definida pelo sorteio.

A quantidade do modo não limita a composição sorteada: o início da partida sempre recebe cinco decks/personagens. Os limites da arena continuam controlados pelo modo escolhido.

## Aba Decks

A aba **Decks** mostra todos os personagens cadastrados como cartões no estilo da arena.

- Clique em um personagem para abrir o detalhe em popup.
- O popup mostra HP, EA máximo, ataque, defesa, controle, defesa especial, grau e afiliação.
- Todas as habilidades do personagem são exibidas como cartas individuais.

O catálogo é apenas informativo e não altera os personagens sorteados para uma partida.

## Configuração do Supabase

Configure as variáveis usadas por `src/lib/supabase.ts` e execute `supabase/schema.sql` no projeto Supabase. A Edge Function de envio de convites deve estar publicada quando o envio automático por e-mail estiver ativo.

## Perfis e login

A tela de login permite selecionar:

- **Jogador:** perfil de partida.
- **ADM:** perfil administrativo, validado pelo papel armazenado no Supabase.

Em ambientes sem Supabase configurado podem existir credenciais locais de demonstração. Em produção, cadastre contas reais no provedor de autenticação e mantenha a autorização no backend.

## Cadastro do administrador no Supabase

1. Crie a conta em **Authentication > Users**, por exemplo `admin@jjkcards.com`.
2. Execute `supabase/schema.sql`.
3. Confirme a promoção pelo bloco SQL que procura o e-mail em `auth.users` e define `role = 'admin'`.
4. Para outro administrador, altere o e-mail no bloco SQL e execute novamente.

O papel vem de `public.player_profiles.role`. Selecionar **ADM** na tela de login não concede privilégio; o frontend valida o papel retornado pelo Supabase.

## Painel administrativo

O painel **Painel ADM** é exibido apenas para perfis administrativos e possui:

- **Visão geral**
- **Aprovação de contas:** solicitações pendentes, aprovadas e recusadas
- **Convites:** geração em lote e reenvio de códigos de 24 horas

### Cadastro do administrador no Supabase

1. Crie a conta em **Authentication > Users** (por exemplo, `admin@jjkcards.com`).
2. Execute `supabase/schema.sql`.
3. Confirme a promoção da conta pelo bloco SQL do arquivo, que procura esse e-mail em `auth.users` e define `role = 'admin'`.
4. Para outro e-mail administrativo, altere o e-mail no bloco SQL e execute novamente.

O papel administrativo vem de `public.player_profiles.role`. Selecionar **ADM** na tela de login não concede privilégio; o frontend valida o papel retornado pelo Supabase. Não envie senhas ou o papel administrativo pelo código do navegador.

## Scripts

- `npm run dev` — inicia o servidor de desenvolvimento
- `npm run build` — valida TypeScript e gera a build
- `npm run lint` — executa o ESLint
- `npm run preview` — inicia a build localmente

Consulte [MANUAL_DO_JOGO.md](./MANUAL_DO_JOGO.md) para instruções de uso.
