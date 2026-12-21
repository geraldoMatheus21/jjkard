# Jujutsu Cards

Jogo de cartas estratégico inspirado em Jujutsu Kaisen, desenvolvido com React, TypeScript e Vite. Inclui criação de perfil, convites temporários, salas, decks, partidas PvP/PvE e painel administrativo SaaS.

## Requisitos

- Node.js 20 ou superior
- npm
- Opcional: projeto Supabase para autenticação e dados remotos

## Instalação

```bash
npm install
npm run dev
```

Para gerar a versão de produção:

```bash
npm run build
```

## Configuração do Supabase

Configure as variáveis usadas pelo projeto (consulte `src/lib/supabase.ts`) e execute `supabase/schema.sql` no projeto Supabase. A Edge Function de envio de convites deve estar publicada quando o envio automático por e-mail estiver ativo.

## Perfis de acesso na tela de login

A tela de login oferece os modos:

- **Jogador:** credenciais exibidas e aplicadas ao selecionar o modo Jogador.
- **ADM:** credenciais exibidas e aplicadas ao selecionar o modo ADM.

As credenciais locais de demonstração são apenas para ambientes sem Supabase configurado. Em produção, cadastre contas reais no provedor de autenticação e restrinja funções administrativas no backend.

## Painel administrativo

O painel **Painel ADM** é exibido apenas para perfis administradores. Ele possui:

- **Visão geral**
- **Aprovação de contas**: solicitações pendentes, aprovadas e recusadas
- **Convites**: geração em lote e reenvio de códigos de 24 horas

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
