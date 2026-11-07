# Lojas externas de presentes

No painel, abra **Presentes → Adicionar presente → Forma de recebimento: Lista em loja externa**.

As lojas disponíveis são Magazine Luiza, Havan, Camicado, Mercado Livre, Shopee, Amazon e Outra. O campo **URL do produto ou da lista externa** aceita o endereço HTTPS de um produto individual ou da lista na loja. O botão do catálogo abre esse endereço em outra aba.

**Modo escolhido:** todos os presentes de loja externa exibem **Consultar preço na loja**, inclusive os que já tinham um valor cadastrado. O preço efetivo é o mostrado pela loja no momento da compra. No painel, o valor é uma referência opcional e não aparece no catálogo. Presentes pagos pelo site continuam exibindo seu valor e exigindo preço positivo.

## Publicação

Publicar primeiro o backend com **V29__additional_partner_stores.sql**, **V30__optional_external_gift_price.sql** e **PartnerStore.java**, depois o frontend. A V29 amplia as lojas aceitas. A V30 permite preço nulo apenas para loja externa, mantendo valor obrigatório e positivo para PIX. Os registros anteriores são preservados.

Contrato de API: `GiftRequest.price` e `GiftResponse.price` podem ser `null` para `LOJA_EXTERNA`. Para `PIX`, o valor continua obrigatório. Valores de cobranças já criadas permanecem nos registros financeiros originais.

## Arquivos

- Backend: `domain/PartnerStore.java`, `domain/Gift.java`, `api/dto/ApiDtos.java`, `service/GiftService.java`, migrations V29 e V30 e `SecurityIntegrityIntegrationTest.java`.
- Frontend: `lib/types.ts`, `lib/partner-stores.ts`, `app/admin/(protected)/presentes/page.tsx`, `components/site/GiftCard.tsx`, `components/site/CheckoutExperience.tsx` e `scripts/check-invitation-ui.mjs`.

## Consulta e atualização de preço: avaliação

O cadastro das três lojas está implementado. **Importação de dados pelo link e sincronização de preços ainda não estão implementadas.** Após o teste do link, foi escolhida a consulta do preço diretamente na loja. Não há sincronização nem leitura automática das páginas de produto neste modo.

Há dois caminhos:

1. **Importação com revisão:** consultar dados públicos que a página disponibilizar, preencher os campos encontrados e permitir conferência antes de salvar. Não é possível prometer suporte a qualquer link, pois cada loja pode exigir uma consulta autenticada ou não entregar todos os dados na página pública. A foto precisará seguir a política de imagens do projeto.
2. **Sincronização por API:** usar a integração oficial adequada para cada loja, com credenciais e permissões, atualização periódica e indicação do momento da última consulta. Falhas na consulta não devem apagar os dados já cadastrados. A escolha do preço à vista/Pix, parcelado ou de outra oferta deve ser definida antes da implementação.

Referências primárias consultadas:

- [Magalu Empresas: API de catálogo, preços e disponibilidade](https://institucional.magaluempresas.com.br/api-gateway-externo). O acesso descrito exige onboarding e credenciais de uma campanha; o preço desse catálogo pode variar conforme a campanha e não equivale necessariamente a qualquer oferta da página varejista.
- [Amazon Creators API: introdução e pré-requisitos](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/introduction). Requer participação no programa de associados e habilitação/credenciais para a API.
- [Mercado Livre: API de preços](https://developers.mercadolivre.com.br/devcenter/api-de-precos). A documentação apresenta consultas autenticadas por token.
- [Google: dados estruturados de produtos](https://developers.google.com/search/docs/appearance/structured-data/product-snippet?hl=pt-br), formato que páginas de produto podem expor para nome, imagem e oferta.

Nenhuma API de loja foi conectada e nenhum dado foi gravado em produção durante este trabalho.

## Validação

- 84 testes Java, sem falhas nem testes ignorados, com PostgreSQL descartável e build Maven.
- 28 testes frontend e build Vinext; build Next/Vercel e TypeScript aprovados.
- 15 cenários no navegador, incluindo cadastro sem preço, conferência dos links públicos, preço antigo oculto, preço PIX preservado e acesso direto a um item externo sem formulário de pagamento.
- Lint direcionado sem erros e verificação de espaços do Git aprovada.

## Teste do link enviado — 06/11/2026

Produto Magalu `bg9685f53a`, com `seller_id=lojascolombooficial`.

- A consulta da página pelo navegador de pesquisa identificou nome, imagens e a oferta da Lojas Colombo Oficial.
- Nessa consulta apareceram R$ 5.061,60 no Pix e R$ 5.328,00 no cartão (10 parcelas de R$ 532,80 sem juros). São condições distintas; o modo de preço a exibir deve ser escolhido antes da sincronização.
- O título e a ficha técnica apresentam divergência de capacidade/modelo. Um preenchimento automático precisa permitir revisão, em vez de escolher silenciosamente entre esses dados.
- Um GET HTTPS direto, executado no ambiente do projeto, retornou **HTTP 403** e uma página de bloqueio do Magalu. Portanto, não foi demonstrada uma consulta utilizável regularmente pelo backend. A leitura pelo navegador de pesquisa não representa acesso à API do site de casamento.
- Não houve contorno do bloqueio, gravação de presente, upload de imagem ou alteração em produção.

Fonte: [página do produto e vendedor enviados pelo usuário](https://www.magazineluiza.com.br/geladeira-side-by-side-lg-519-litros-frost-free-inverter-2-portas-prata-gc-b187pqam/p/bg9685f53a/ed/grsb/?seller_id=lojascolombooficial).

## Entrega de presentes comprados por fora

Em **Site do casamento → Entrega de presentes comprados por fora**, os noivos podem editar o título, a mensagem, o destinatário e o endereço, além de mostrar ou ocultar o bloco. Ele aparece em `/presentes`, abaixo do catálogo, sem modificar os pagamentos ou os links externos existentes.

A nova migration **V31__gift_delivery_settings.sql** cadastra inicialmente Annelise Hoffmann Goslar, Rua Treze de Maio, 629, Lapa – PR. O CEP não foi informado e não foi inventado. Publicar o backend com a V31 antes do frontend.

O campo opcional `giftDelivery` é um objeto com `enabled`, `title`, `message`, `recipient` e `address`. Omissão ou `null` em uma atualização preserva o conteúdo salvo para compatibilidade com clientes anteriores. As atualizações continuam exigindo autenticação e a versão atual de `site_settings`; conflitos retornam 409. Quando desativado, o bloco e seus dados deixam de ser enviados em `GET /api/v1/public/site`, mas são preservados no painel autenticado para reativação.

Não há confirmação automática, controle de entrega ou baixa de estoque para compras em outra loja. O endereço serve como orientação para o convidado preencher o checkout externo.

Arquivos desta alteração:

- Backend: `domain/GiftDelivery.java`, `domain/SiteSettings.java`, `api/dto/ApiDtos.java`, `api/PublicSiteController.java`, `service/SiteSettingsService.java`, migration V31 e `SecurityIntegrityIntegrationTest.java`.
- Frontend: `lib/types.ts`, `app/admin/(protected)/site/page.tsx`, `components/site/GiftCatalog.tsx`, `app/globals.css`, `tests/rendered-html.test.mjs` e `scripts/check-invitation-ui.mjs`.

Validação do endereço: dois testes de integração novos cobrem o cadastro inicial, a edição autenticada, a publicação, a desativação, a preservação para clientes antigos, o conflito de versão e a rejeição de conteúdo inválido. Três testes novos de HTML verificam os dados e as quebras de linha, a ocultação e o escape de conteúdo. O navegador verifica o bloco público em 1440, 390 e 320 px e a edição/ocultação em 1440 e 390 px, incluindo contraste no tema escuro.

Limite observado na revisão: o editor de regras do convite já existente ultrapassa a largura em 320 px; ele não foi alterado neste ajuste de endereço. O novo bloco público não apresenta esse problema.
