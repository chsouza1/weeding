# Presentes por Pix ou cartão e listas externas

O site oferece **presentes simbólicos com contribuição por Pix ou cartão** e, como alternativa, **listas de casamento em lojas**, incluindo Havan e Magazine Luiza (Magalu). O endereço de entrega para compras por conta própria continua editável e disponível abaixo das listas.

## Cadastro no painel

Em **Presentes → Adicionar presente**, escolha a forma de recebimento:

- **Pagamento pelo site (Pix ou cartão)**: nome, descrição, fotografia, valor positivo e quantidade de contribuições. O checkout oferece Pix e cartão de crédito, mantendo anti-robô, idempotência e confirmação automática. Os dados de pagamento são preenchidos no checkout seguro da InfinitePay.
- **Lista em loja externa**: escolha Havan ou Magazine Luiza e cole o link de compartilhamento da lista de casamento de vocês em **Link da lista externa**. O valor de referência é opcional. As demais lojas previamente suportadas continuam compatíveis.

A página `/presentes` apresenta primeiro as contribuições pelo site, organizadas nas categorias existentes, e depois a seção **Nossas listas em lojas**. Os links externos abrem em outra aba com `noopener noreferrer`, sem exibir um preço numérico ou uma indicação de estoque local. O acesso direto ao detalhe de uma lista também oferece o link externo, sem formulário de pagamento do site. A home destaca os presentes pagos pelo site e informa que existem alternativas em lojas na página de presentes.

As compras externas não são confirmadas nem baixadas automaticamente neste site; o acompanhamento fica na própria loja. Não se presume que a modalidade escolhida na loja resulte em entrega do produto físico: as regras são as da lista contratada com a loja.

## API e histórico

`GET /api/v1/public/gifts` retorna presentes ativos pagos pelo site e listas externas. Por compatibilidade, o tipo interno `PIX` continua representando os presentes pagos pelo site, tanto com Pix quanto com cartão de crédito. O detalhe público retorna listas externas ativas e 404 para itens inativos. O resumo do painel conta somente unidades disponíveis de contribuições pagas pelo site, porque listas externas não têm estoque controlado aqui.

A API mantém compatibilidade com os tipos de lojas já cadastrados e com os pagamentos anteriores. Nenhum cadastro ou valor de cobrança foi convertido automaticamente ou removido. Pix e cartão estão disponíveis no checkout. A consulta e o histórico de pagamentos permanecem preservados.

## Publicação

Publicar backend e frontend. **Não há nova migration neste ajuste**; as migrations anteriores V29, V30 e V31 não foram alteradas.

Arquivos principais: `GiftRepository.java`, `SecurityIntegrityIntegrationTest.java`, `app/admin/(protected)/presentes/page.tsx`, `components/site/WeddingHome.tsx`, `components/site/GiftCatalog.tsx`, `components/site/GiftCard.tsx`, `components/site/CheckoutExperience.tsx`, `tests/rendered-html.test.mjs` e `scripts/check-invitation-ui.mjs`.

## Consulta e atualização de preço: avaliação

Avaliação histórica sobre importação e sincronização de preços; o formato atual usa os links de compartilhamento das listas. Os tipos de loja continuam disponíveis para os registros antigos na API. **Importação de dados pelo link e sincronização de preços ainda não estão implementadas.** Após o teste do link, foi escolhida a consulta do preço diretamente na loja. Não há sincronização nem leitura automática das páginas de produto neste modo.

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

- Suíte Java com PostgreSQL descartável: cadastro, leitura pública e edição de listas da Havan e do Magalu, preço opcional, proteção contra checkout Pix de item externo e contagem separada de contribuições.
- Testes frontend e builds Vinext e Next/Vercel.
- Navegador: cadastro das duas listas sem preço, links públicos em desktop e celular, ausência de preço e estoque local, acesso direto a uma lista e preservação do checkout Pix com anti-robô.
- Endereço de entrega: edição, persistência, visibilidade e contraste no painel.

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

## Digitação do valor dos presentes

O campo de valor aceita o padrão brasileiro: `5.000` significa R$ 5.000,00 e `5.000,90` significa R$ 5.000,90. Também aceita `5000`, `5000,90` e o formato decimal anterior `5000.90`. Ao editar, o valor aparece com separador de milhares e duas casas decimais, como `5.000,90`.

O envio para a API permanece numérico (`5000` ou `5000.9`), sem mudar o contrato ou o backend. Formatos incorretos, mais de duas casas decimais, zero, valores negativos e valores acima de R$ 9.999.999.999,99 são rejeitados antes do envio. O valor em branco continua permitido apenas para listas externas.

## Marcação manual de “Já presenteado”

No cadastro ou edição do presente, marque **Já presenteado** e salve. O item inteiro continua visível no site com esse aviso, sem permitir novas escolhas, independentemente da quantidade de contribuições cadastrada. Também vale para listas externas: a marcação manual desabilita o link daquele item. A marcação não registra recebimento de dinheiro, não incrementa a quantidade paga e não confirma, cancela ou estorna cobranças existentes.

Ao desmarcar, a disponibilidade volta a considerar apenas as unidades realmente pagas e reservadas. Pagamentos pendentes podem concluir normalmente; estornos repetidos continuam idempotentes e não removem a marcação manual.

Publicar o backend com a nova migration **V32__manual_gifted_status.sql** e depois o frontend. O campo adicional `manuallyGifted` é opcional nos pedidos: clientes anteriores que o omitem preservam a marcação existente. A edição segue autenticada e protegida por `version`, com 409 para conflito. Nenhuma migration existente foi modificada.

Validação desta opção: 90 testes Java (incluindo cinco novos testes de marcação, reservas, pagamentos, estorno e compatibilidade), 33 testes frontend, builds e 17 cenários no navegador aprovados.

## Excluir ou ocultar um presente

O botão **Excluir** remove definitivamente o cadastro, inclusive do painel, quando não há nenhuma cobrança vinculada. Cancelar a confirmação mantém o item. A opção **Exibir este presente no site**, no formulário de edição, continua servindo apenas para mostrar ou ocultar.

Se houver cobrança vinculada — mesmo estornada ou arquivada — a API retorna 409 com uma explicação e o item permanece intacto. A exclusão não cancela cobranças e não remove pagamentos ou histórico financeiro. O banco mantém a chave estrangeira e a exclusão usa o mesmo bloqueio de registro usado na criação do checkout, impedindo uma corrida entre comprar e excluir.

Imagens próprias do R2 são colocadas na fila de limpeza na mesma transação da exclusão. A rotina preserva arquivos ainda utilizados por outro cadastro e repete tentativas quando o armazenamento falha. Imagens externas não são excluídas pelo site.

Esta correção não cria migration adicional; publique backend e frontend atualizados. A V32 da opção manual de “Já presenteado” continua necessária se ainda não tiver sido aplicada.

Validação da exclusão: 94 testes Java, 33 testes frontend, builds e 18 cenários no navegador aprovados. Os quatro testes novos do backend cobrem exclusão real de itens ativos/ocultos, autorização, histórico pendente/pago/estornado/arquivado, fila de limpeza e imagem compartilhada, além da concorrência com checkout. O navegador verifica cancelar, excluir e bloquear a exclusão sem ocultar o item vinculado a pagamento.

## Cartão de crédito e títulos dos presentes

Na etapa anterior à InfinitePay principal, o cartão de crédito foi restaurado ao lado do Pix. Ao trocar a forma de pagamento, o checkout renova a verificação anti-robô e a chave da operação. Repetir uma tentativa do mesmo pagamento mantém a chave. A seleção fica bloqueada durante o envio. O pagamento por cartão usa o endpoint existente e redireciona ao checkout Asaas; o site não coleta número do cartão ou código de segurança.

Os títulos dos cartões foram reduzidos de 31 px para 21–25 px, com maior espaçamento entre linhas. Também foram reduzidos o texto de capa dos itens sem foto e os nomes no detalhe e no resumo do checkout. A fonte original e os títulos gerais das páginas foram preservados.

`npm run test:ui` usa uma chave pública local simulada somente no build de teste e intercepta o anti-robô e os pagamentos. Não cria cobranças reais. O build normal `npm run build:vercel` continua usando a configuração de ambiente de produção.

Esta restauração exige publicar somente o frontend, sem migration nova ou mudança no backend.

Validação da restauração e tipografia: 33 testes frontend, build e 22 cenários no navegador aprovados. Os testes simulam Pix com confirmação, cartão com redirecionamento e repetição após falha preservando a chave de idempotência, nas larguras de 390 e 1440 px. Também verificam a tipografia menor sem ultrapassar a largura da tela.

## InfinitePay principal e preço com taxas — V34/V35

Os presentes online já cadastrados usam InfinitePay sem recadastro. O formulário
administra o **valor base**; o backend calcula o preço público e o checkout.
Com a configuração inicial, R$ 420,00 vira **R$ 460,61 no cartão**, em até **6x sem
juros**, ou **R$ 420,00 no Pix**, mantendo o valor base. O acréscimo não é salvo de volta
no valor base e não se acumula ao editar.

Em **Conteúdo do site**, podem ser alterados taxa, parcelas sem juros e modo de
cálculo. O desconto Pix é calculado automaticamente para chegar ao valor base. A alternativa de compensação da taxa sobre o preço final gera
R$ 464,96 no cartão para uma base de R$ 420,00, antes de descontos adicionais.
As listas externas Havan/Magalu mantêm seu próprio checkout. Pedidos anteriores
não são recalculados. O valor efetivamente pago é usado no painel e no e-mail.

É necessário publicar primeiro o backend com as migrations V34/V35 e as credenciais
InfinitePay; depois o frontend. Veja [a configuração do backend](../../Site-Casamento-Beckend/docs/INFINITEPAY.md).
Validação: 36 testes frontend e 27 cenários de navegador com API local; 131 testes
Java e 3 testes do preflight. Nenhum pagamento real foi realizado.
