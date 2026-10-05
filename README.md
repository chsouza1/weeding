# Annelise & Carlos — frontend

Site de casamento em Next.js/React com:

- página pública responsiva e conteúdo carregado pela API;
- catálogo de presentes simbólicos;
- presentes por PIX ou redirecionamento para Magalu, Havan, Camicado e outras lojas;
- convite virtual com envelope, Save the Date, RSVP, traje, manual e mapas;
- tema claro/escuro com padrão do sistema e preferência persistida;
- checkout por Pix e cartão de crédito integrado ao Spring Boot/Asaas;
- Cloudflare Turnstile no pagamento e no login administrativo;
- painel administrativo protegido por JWT;
- CRUD de presentes e envio de imagens direto ao Cloudflare R2;
- gestão de convidados e envio individual do convite pelo WhatsApp;
- edição dos textos e detalhes do evento;
- dashboard de pagamentos e mensagens dos convidados.

## Requisitos

- Node.js `>=22.13.0`
- backend Spring Boot em execução

## Ambiente local

Copie `.env.example` para `.env.local`:

```env
BACKEND_API_URL=http://localhost:8080
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA
```

A chave acima é a chave pública de teste oficial do Turnstile. Em produção,
troque pela chave pública do widget que autoriza os domínios do casamento.

O navegador acessa apenas o proxy same-origin em `/api/backend`. A URL do
backend permanece no servidor.

## Comandos

```bash
npm install
npm run dev
npm run lint
npm run build
npm run build:vercel
npm test
```

Abra `http://localhost:3000`. O painel fica em `/admin/login` e usa as
credenciais de administrador configuradas no backend.

## Integração

- conteúdo público: `/api/v1/public/**`
- autenticação e painel: `/api/v1/admin/**`
- Pix: `POST /api/v1/checkout/pix`
- cartão: `POST /api/v1/checkout/card`
- retorno do cartão: `/checkout/retorno`
- imagens e vídeos: o navegador envia direto ao Cloudflare R2 com URL temporária
- convidados e RSVP: `/api/v1/admin/convidados` e `/api/v1/rsvp/**`
- pagamentos: criados e confirmados exclusivamente pelo backend/Asaas

O cartão abre o Checkout hospedado do Asaas; o site não recebe nem armazena
dados do cartão. O retorno do navegador consulta o status, mas a confirmação
real continua dependendo do webhook reconciliado no backend.

Os presentes de demonstração aparecem somente quando a API está offline e não
geram cobrança.

## Deploy na Vercel

Configure estas variáveis no projeto:

```env
BACKEND_API_URL=https://api.anneliseecarlos.site
NEXT_PUBLIC_SITE_URL=https://www.anneliseecarlos.site
NEXT_PUBLIC_TURNSTILE_SITE_KEY=sua-chave-publica-de-producao
```

Como `NEXT_PUBLIC_TURNSTILE_SITE_KEY` é incorporada no bundle do navegador,
faça um novo deploy depois de cadastrá-la ou alterá-la.

O `vercel.json` mantém o build da Vercel separado do build Vinext/Sites. Na
Vercel, use `npm run build:vercel` e deixe o diretório de saída no padrão do
Next.js, sem configurar manualmente `dist` ou `.next`.
