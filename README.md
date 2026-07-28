# Annelise & Carlos — frontend

Site de casamento em Next.js/React com:

- página pública responsiva e conteúdo carregado pela API;
- catálogo de presentes simbólicos;
- checkout Pix integrado ao backend Spring Boot/Asaas;
- painel administrativo protegido por JWT;
- CRUD de presentes e upload de imagens pelo backend/Cloudinary;
- edição dos textos e detalhes do evento;
- dashboard de pagamentos e mensagens dos convidados.

## Requisitos

- Node.js `>=22.13.0`
- backend Spring Boot em execução

## Ambiente local

Copie `.env.example` para `.env.local` e ajuste:

```env
BACKEND_API_URL=http://localhost:8080
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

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
- checkout Pix: `/api/v1/checkout/**`
- imagens: enviadas pelo painel ao backend, que integra com o Cloudinary
- pagamentos: criados e confirmados exclusivamente pelo backend/Asaas

Os presentes de demonstração aparecem somente quando a API está offline e não
geram cobrança.

## Deploy na Vercel

O `vercel.json` mantém o build da Vercel separado do build Vinext/Sites. Na
Vercel, deixe o diretório de saída no padrão do Next.js, sem configurar
manualmente `dist` ou `.next`.
