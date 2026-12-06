# DB Barbearia — guia do projeto

Plataforma da DB Barbearia (Santos-SP): site público, agendamento online e painel do proprietário.

## Stack
- Next.js 16 (App Router, `src/`), React 19, TypeScript, Tailwind CSS v4, lucide-react, Zod.
  Antes de escrever código Next, ler `node_modules/next/dist/docs/` (há mudanças: `middleware` virou `proxy.ts`).
- Supabase (Postgres 17, Auth, Storage) — projeto `db-barbearia`, ref `pijzeapyunqicibjxxjj`, região sa-east-1.
- Hospedagem: Vercel (o plano Hobby é só para uso não comercial; usar Pro antes do lançamento público).
- O banco Neon antigo (`barbearia-db`) NÃO é usado por este projeto e não deve ser alterado.

## Banco
- Migrations versionadas em `supabase/migrations/` (nomes iguais ao histórico remoto). Toda mudança de schema
  entra como nova migration; nunca editar uma já aplicada.
- Testes SQL em `supabase/tests/` — rodam numa transação e desfazem tudo.
- Regras críticas ficam NO BANCO (valem para site e painel): conflito de horário (restrição de exclusão +
  advisory lock), bloqueios, receita automática sem duplicidade, caixa fechado, estoque sem saldo negativo,
  auditoria sem dados pessoais, trava do agendamento online (`set_booking_enabled` valida a prontidão).
- Dinheiro em centavos (integer). Fuso: America/Sao_Paulo.
- Após cada migration: regenerar `src/lib/database.types.ts`.

## Segurança
- RLS em todas as tabelas. Visitante lê só conteúdo ativo/publicado e agenda via RPC.
- Somente o proprietário (profiles.role = 'owner') acessa o painel. Sem cadastro público de administradores.
- Primeiro acesso: o e-mail autorizado em `private.bootstrap` recebe o papel ao confirmar o código enviado por e-mail.
- Nunca commitar segredos. O front usa apenas a chave publishable. Chave service_role não é usada.

## Conteúdo
- Nunca inventar serviços, preços, horários, depoimentos ou dados financeiros: as listas começam vazias.
- Identidade: preto e dourado (#08090B, #17191D, #C6A15B, #E5C989, #F4F4F2, #A1A1AA); Space Grotesk + Inter.

## Fluxo de trabalho
- `main` = produção. Trabalhar em branch e só publicar em produção com aprovação do proprietário.
