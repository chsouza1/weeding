# Annelise e Carlos — frontend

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

Em **Admin → Conteúdo do site**, as fotos são cadastradas separadamente:
**Imagem principal**, **Foto do recado dos noivos** (abaixo da capa) e
**Foto do final do site** (bloco “Esperamos você”). Escolha JPG, PNG ou WEBP de
até 20 MB e clique em **Salvar alterações**. O navegador comprime a foto para
até 2400 px e envia ao R2 pelo fluxo existente. Fotos verticais são aceitas.
Sem foto nas duas novas posições, as seções mantêm o visual anterior; as imagens
não são publicadas no álbum. Para habilitar esses campos, publique primeiro o
backend com a migration V25 e depois o frontend atualizado.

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

Se a API estiver indisponível, o site aguarda a conexão. Nenhum presente fictício
é apresentado para cobrança.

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


## Convites, CSV e evento

O álbum usa um link/QR individual por convite, gerado em **Convidados → QR do
álbum**. O código RSVP não autoriza o álbum. Revogar o acesso bloqueia as sessões;
substituir o link invalida o anterior. A sessão dura até sete dias.

O CSV usa Papa Parse e preserva aspas, vírgulas, linhas dentro de campos,
integrantes (coluna **Integrantes JSON**), telefone, e-mail e mesa. A importação
cria novos convites com novos códigos e RSVP pendente; RSVP e acompanhantes
confirmados da exportação são informativos, não são restaurados. O formato
antigo de **Pessoas** é aceito quando separa integrantes por `; `.

Nomes, data, horário e locais vêm de **Conteúdo do site**. A mesma configuração
alimenta o cabeçalho, home, convite gráfico, mapas, metadados, WhatsApp, e-mail e
álbum. Sem conexão, metadados usam texto genérico; não exibem outra data fixa.
O e-mail público de contato é opcional e aparece no retorno do pagamento.

Imagens externas devem usar a própria origem, R2 ou o domínio Cloudinary legado,
conforme a CSP. O upload atual sempre usa R2. Cloudinary permanece permitido para
os registros históricos documentados no backend; sua remoção depende de migrar
esses registros, não apenas de remover credenciais.

O retorno do pagamento consulta até vinte vezes. Ao atingir o limite, oferece
**Verificar novamente** e o contato configurado. Sair da tela cancela timers e a
requisição em andamento.


As edições enviam a versão carregada do registro. Em conflito (409), os dados do
formulário são preservados e a mensagem pede recarregar antes de salvar novamente.
A versão deve acompanhar o backend; implante os dois projetos juntos.

Excluir uma mídia a retira do álbum e agenda a limpeza do objeto. A confirmação
na tela informa que a limpeza ocorre em segundo plano; erros no armazenamento
não são apresentados como arquivo já removido. Uploads não salvos entram na
limpeza de órfãos após 24 horas.


## Testes e inventário CSS

`npm test` faz o build e executa os testes de comportamento e de HTML renderizado.
A API de conteúdo é simulada nesses testes: eles verificam o evento alterado e a
indisponibilidade do backend, sem depender de dados de produção. A execução usa
`--experimental-test-isolation=none` para carregar o worker Vinext no mesmo
processo, com `--experimental-strip-types` para ler os auxiliares TypeScript;
as flags também existem no Node 22.13 aceito pelo projeto.

`npm run audit:css` regenera [o mapa de duplicações e o plano de módulos](docs/CSS-AUDIT.md).
A divisão em módulos foi apenas planejada; nenhuma duplicação foi removida em
massa. O relatório completo da revisão fica em
[../Site-Casamento-Beckend/docs/AUDITORIA.md](../Site-Casamento-Beckend/docs/AUDITORIA.md).

## Área da cerimonialista

A área privada está em **/cerimonial** e o login em **/cerimonial/login**.
O casal cria, desativa ou redefine os acessos em **Admin → Acesso da cerimonialista**.
Não existe conta ou senha padrão. As permissões também são verificadas pelo backend:
a cerimonialista administra convidados, mesas, RSVP, check-in, relatórios e organização,
com acesso negado a pagamentos, álbum administrativo e configurações do site.

Publicar o backend com as migrations novas **V37, V38 e V39**, e então este frontend.
A lista é a mesma do RSVP atual. Os integrantes possuem IDs estáveis; alterações
pelo cadastro antigo preservam seus cuidados especiais e os check-ins. O convite
envia a versão atual ao confirmar e oferece um campo opcional para o nome de quem
responde, protegendo respostas manuais contra requisições antigas.

No primeiro uso, escolha a regra de lugares e informe a capacidade real das mesas.
Mesas antigas sem capacidade ficam **a definir**, e entregas de convite sem registro
ficam **Não informado**. A planta simplificada permite escolher mesas e ajustar
suas posições e formatos. Check-in pode ser feito por pessoa ou pela família,
respeitando a quantidade confirmada. Não há envio automático de WhatsApp.

O painel atualiza por revisão a cada **10 segundos** em primeiro plano e após cada
ação. Formulários mantêm o rascunho se outra pessoa alterar o registro; um conflito
retorna 409. Relatórios são downloads **PDF e XLSX reais**, gerados pelo backend,
além da impressão da lista. Arquivos privados não são enviados a geradores externos.

`npm run test:cerimonial:ui` verifica os fluxos no navegador com o backend real e
PostgreSQL descartável. Requer o harness Java e as variáveis `CEREMONIAL_BROWSER=true`
e `CEREMONIAL_STOP_FILE`, descritos no README do backend. Os resultados e capturas
ficam em `outputs/cerimonial-ui`, ignorados pelo Git. O captcha é simulado somente
nesses testes; credenciais e convidados de teste não são criados em produção.
