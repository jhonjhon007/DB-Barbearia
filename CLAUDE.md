# DB Barbearia — guia do projeto

Plataforma da DB Barbearia (Santos-SP): site público, agendamento online e painel do proprietário.

## Stack
- Next.js 16 (App Router, `src/`), React 19, TypeScript, Tailwind CSS v4, lucide-react, Zod.
  Antes de escrever código Next, ler `node_modules/next/dist/docs/` (há mudanças: `middleware` virou `proxy.ts`).
- Supabase (Postgres 17, Auth, Storage) — projeto `db-barbearia`, ref `pijzeapyunqicibjxxjj`, região sa-east-1.
- Hospedagem: Vercel, time `team_Fn3Ygi2exvHvWmpiTfQPacrm`, projeto `db-barbearia` (`prj_NII3BPOAg4BBt0qvUDDDrE5AK1Tu`),
  funções em `gru1` (mesma região do banco), endereço `https://db-barbearia-sepia.vercel.app`. Variáveis: só as três
  `NEXT_PUBLIC_*` (URL, chave publishable, SITE_URL). O plano Hobby é só para uso não comercial; usar Pro antes do lançamento público.
- Ambiente de DEMONSTRAÇÃO (apresentação comercial), isolado da produção: projeto Supabase `db-barbearia-demo`
  (ref `lqapeowrgpmgvjfqipbf`, sa-east-1, plano Free) com as mesmas migrations, o seed de demonstração, as 4 fotos e o
  agendamento ligado; usuário `demo@dbbarbearia.test` (papel owner só nesse projeto). Na Vercel, a branch `demo` usa
  variáveis de preview exclusivas da branch apontando para esse projeto. Nunca apontar a branch demo para a produção
  nem copiar dados de um projeto para o outro.
- O banco Neon antigo (`barbearia-db`) NÃO é usado por este projeto e não deve ser alterado.

## Banco
- Migrations versionadas em `supabase/migrations/` (nomes iguais ao histórico remoto). Toda mudança de schema
  entra como nova migration; nunca editar uma já aplicada.
- Testes SQL em `supabase/tests/` — rodam numa transação e desfazem tudo.
- Regras críticas ficam NO BANCO (valem para site e painel): conflito de horário (restrição de exclusão +
  advisory lock), bloqueios, receita automática sem duplicidade, caixa fechado, estoque sem saldo negativo,
  auditoria sem dados pessoais, trava do agendamento online (`set_booking_enabled` valida a prontidão).
- A API do Supabase usa a extensão `safeupdate`: todo `DELETE`/`UPDATE` precisa de `WHERE` (use `where true` se for
  intencionalmente total), inclusive dentro de funções chamadas via RPC.
- Dinheiro em centavos (integer). Fuso: America/Sao_Paulo.
- Após cada migration: regenerar `src/lib/database.types.ts`.
  Ajustes manuais a reaplicar depois de regenerar: `appointments.Insert` (campos preenchidos por gatilho opcionais),
  `products.Insert/Update` sem `quantity` e `financial_categories.Insert/Update` sem `system_key` (o banco recusa esses campos).

## Segurança
- RLS em todas as tabelas. Visitante lê só conteúdo ativo/publicado e agenda via RPC.
- Somente o proprietário (profiles.role = 'owner') acessa o painel. Sem cadastro público de administradores.
- Primeiro acesso: o e-mail autorizado em `private.bootstrap` recebe o papel ao confirmar o código enviado por e-mail.
- Hook de Auth `Before User Created` (`public.hook_before_user_created`): só o e-mail autorizado vira usuário, e só
  antes de existir proprietário. Configuração de Auth versionada em `supabase/config.jsonc`; modelos de e-mail pt-BR
  em `supabase/templates/` (token_hash → `/auth/callback`). Procedimento de produção: `docs/AUTH-PRODUCAO.md`.
- Nunca commitar segredos. O front usa apenas a chave publishable. Chave service_role não é usada.

## Conteúdo
- Nunca inventar serviços, preços, horários, depoimentos ou dados financeiros: as listas começam vazias.
  Única exceção: o MODO DEMONSTRAÇÃO (`supabase/demo/seed-demo.sql`), usado para apresentar o site antes dos dados
  reais. Cada linha de exemplo fica registrada em `private.demo_rows`; com `barbershop_settings.demo_mode = true` o site
  mostra um aviso fixo de "Versão de demonstração"; o proprietário remove tudo em Configurações > Conteúdo de
  demonstração (`public.clear_demo_content`). Depoimentos de exemplo nunca simulam clientes reais.
  Em modo demonstração as páginas do site saem com `noindex` (preços de exemplo não vão para buscadores).
- Capa da home: o logotipo é o protagonista (sem foto de fundo). Logo após a capa vem o Portfólio: a foto de menor
  `sort_order` da galeria fica em destaque. `hero_image_path` virou só a imagem de compartilhamento (vazio = imagem com o logotipo).
- Movimento: entrada da capa por CSS (`.db-intro*`) e revelação ao rolar com `data-reveal` + `RevealOnScroll`
  (sem JS tudo fica visível; "reduzir movimento" desliga). Sem bibliotecas de animação.
- Logotipo oficial: `public/brand/db-monograma.png` (arquivo original; só o fundo branco externo ao círculo ficou
  transparente). Favicon, ícones e imagem de compartilhamento em `src/app/` derivam dele. Nunca redesenhar, recolorir ou
  aplicar efeitos. O proprietário pode trocar a marca em Painel > Site (`barbershop_settings.logo_path`), sem código.
- Fotos de clientes/trabalhos: NÃO versionar no git (direitos de imagem). Ficam no bucket `public-media` (galeria e capa),
  geridas pelo painel. Carga em lote: `scripts/carregar-fotos.mjs` (produção só com autorização de uso das imagens).
- Agendamento: TODO botão de agendar do site leva a `/agendar` (capa, cabeçalho, menu do celular, portfólio, serviços,
  seção do proprietário, rodapé). Com o agendamento online desligado, `/agendar` mostra "reservas online ainda não
  disponíveis" + WhatsApp; ligar no painel (Configurações) ativa o fluxo sem mudar código. Botões de WhatsApp continuam WhatsApp.
- Depoimentos: a seção foi retirada do site e do painel (08/12/2026). A tabela `testimonials` e os dados foram mantidos.
- "Conheça o proprietário" (`public.owner_profile`, linha única): editada em Painel > Site e conteúdo > Sobre o proprietário.
  Rascunho nas colunas; "Publicar" (`publish_owner_profile`) valida e copia para `published`; o site lê só
  `public_owner_profile()`. Começa VAZIA e oculta: nunca preencher a biografia por conta própria. Fotos em `public-media/proprietario/`.
  Experiência calculada em `src/lib/owner.ts` respeitando a precisão informada (ano, mês/ano ou data).
- Acesso ao painel sem e-mail: link de uso único gerado por `scripts/link-de-acesso.mjs` (Admin API) → `/admin/acesso`.
  Procedimento em `docs/AUTH-PRODUCAO.md`.
- Identidade: preto e dourado (#08090B, #17191D, #C6A15B, #E5C989, #F4F4F2, #A1A1AA); Space Grotesk + Inter.

## Testes
- SQL: `supabase/tests/business_rules.test.sql` (transação com rollback).
- Ponta a ponta e responsividade: `tests/e2e/` contra a pilha Supabase LOCAL (`npx supabase start`); ver o README da pasta.
  Navegação do site (todos os links/botões e um agendamento completo): `tests/e2e/navigation.js`, com o seed de demonstração.
  Ajustes de 08/12 (capa sem sobreposição em 11 resoluções, botões → /agendar, seção do proprietário, link de acesso):
  `tests/e2e/ajustes.js`; SQL da seção do proprietário: `supabase/tests/owner_profile.test.sql` (requer proprietário existente).
  Nunca criar usuários de teste no projeto de produção: o gatilho de primeiro acesso só concede o papel se ainda
  não existir proprietário.
- Antes de commitar: `npx tsc --noEmit`, `npx eslint src --max-warnings=0`, `npm run build`.

## Convenções de UI
- Avisos de Server Actions: `useToastAction` (o toast não depende do componente seguir montado).
- Formulários com `action` devem usar `SubmitButton`: ele devolve os valores enviados aos campos (o React 19 limpa o
  formulário ao fim de toda action, inclusive em erro). Senha e arquivo não são devolvidos.
- Componentes que recebem ícones de páginas do servidor não podem estar em arquivo "use client" (ex.: `EmptyState` em `status.tsx`).
- Itens de grid/flex com texto truncado ou tabela: `min-w-0` / `minmax(0,1fr)` para não estourar no celular.

## Fluxo de trabalho
- `main` = produção. Trabalhar em branch e só publicar em produção com aprovação do proprietário.
