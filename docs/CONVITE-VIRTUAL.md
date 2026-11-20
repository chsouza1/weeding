# Convite virtual e organização dos convidados — 01/11/2026

## Resultado

| Item | Status | Entrega |
| --- | --- | --- |
| Recepção e mapa | Atualizado | Bostelmann Eventos – Unnamed Road, Mandirituba - PR, 83800-000. Home e convite usam a mesma configuração; Google Maps, mapa interno e Waze apontam para o novo endereço. |
| Tipos de convite | Implementado | Convite Físico, Convite Virtual e Não definido; criação, edição individual, filtro, exportação e importação CSV. |
| Papel do envelope | Implementado | Textura adamascada pérola champanhe, imagem local otimizada em WebP. |
| Interior | Implementado | Texto e hierarquia do arquivo enviado pelo Drive, com quebras responsivas; nomes, data, horário e locais vêm da configuração do evento. |
| Renda | Implementado | Contorno vetorial vazado por fora dos quatro lados da folha, com largura responsiva de 12–18 px e 50% de opacidade. |
| Selo | Implementado | Arte original da Sagrada Família em relevo dourado, apenas no envelope. |
| Abertura | Implementado | Aba em perspectiva, saída da folha, conteúdo gradual e brilho discreto; suporte a teclado e movimento reduzido. |
| Modo escuro | Corrigido | Campos de integrantes, selects, autofill, estados, filtros e ações do álbum administrativo e avisos do login. |

## Administração e publicação

### Nova recepção — 20/11/2026

Publicar o backend com **V36__reception_bostelmann_eventos.sql** e depois o frontend.
A nova migration substitui somente a recepção antiga e o link do mapa, com
incremento de versão para proteger edições concorrentes no painel. Preserva a
igreja, data, horário, fotos, regras e demais configurações; não altera migrations
existentes nem sobrescreve um local diferente que já tenha sido editado no admin.
Reabra o painel após o deploy para carregar a versão atualizada.

O endereço é o informado pelo casal. O link Google Maps busca **Bostelmann Eventos,
Unnamed Road, Mandirituba - PR, 83800-000**; mapa interno e Waze usam o nome e o
endereço atualizados, sem as coordenadas antigas. O link continua editável em
**Conteúdo do site → Link da recepção** para receber um pin exato posteriormente.
O convite usa a preposição neutra “em” antes do local para acompanhar essa edição.

Validação da atualização: **137 testes Java, 43 testes frontend e 33 cenários
no navegador** aprovados, com APIs simuladas. Home, convite, mapa interno e Waze
foram conferidos em 320, 390 e 1440 px; data, horário e endereço da igreja foram
preservados. A configuração pública em produção foi consultada somente para
leitura; a troca efetiva ocorrerá ao publicar o backend com a V36.

### Publicação original do convite

1. Publicar o backend com a nova migration **V26__invitation_types_and_reception_route.sql**, junto com **InvitationType.java** e os demais arquivos alterados.
2. Publicar o frontend, incluindo os três novos arquivos em public/images.
3. Reabrir o painel após a atualização; a migration incrementa a versão de site_settings.

A V26 acrescenta os campos e corrige os locais e o mapa. Não modifica imagens, nomes, data, horário, textos livres ou migrations anteriores. O endereço da igreja segue o arquivo enviado: Paróquia São Pedro em Rua Nicola Pellanda, nº 5000, Bairro Umbará, Curitiba-PR.

Os convites existentes ficam **Não definido** até classificação manual; nenhum tipo foi inferido. Essa classificação não restringe o código de RSVP nem muda permissões do álbum. O CSV exportado contém a coluna **Tipo de convite** com FISICO, VIRTUAL ou NAO_DEFINIDO; importações antigas sem a coluna continuam aceitas. A exportação e o PDF seguem os filtros exibidos. A importação continua criando novos convites/códigos, sem importar respostas RSVP.

O horário em produção foi consultado somente para leitura e está cadastrado como **16:00:00**. Foi reproduzido e corrigido um deslocamento local de três horas na leitura de TIME pelo Hibernate. O campo agora usa [LOCAL_TIME no JDBC](https://docs.hibernate.org/orm/7.1/javadocs/org/hibernate/type/SqlTypes.html#LOCAL_TIME); os demais campos de data/hora permanecem com seu mapeamento atual.

Nenhuma gravação foi feita em produção, nenhum convite foi enviado e nenhum deploy foi executado.

## Referências e texto

A [referência do convite físico](https://drive.google.com/file/d/1M8uG8rVnrUIHES4pEKNP-MLCiLXDEVz2/view) foi recebida como imagem PNG, apesar do nome originalmente informado como PDF. Ela foi aberta e lida integralmente.

Foram preservados o versículo de Isaías 41:20, a frase “Com a benção de Deus e de seus pais, convidam para a celebração de seu casamento.”, os nomes e as informações dos locais. O espaço tipográfico do horário foi normalizado para “16:00”. A arte digital adapta as quebras de linha para leitura em celulares; não é uma imagem fixa do impresso.

O brasão já existente continua no interior. Logo, favicon, fotos, fluxo de RSVP, pagamentos e regras de autorização do álbum não foram substituídos.

## Arquivos — frontend

| Arquivo | Alteração |
| --- | --- |
| components/site/WeddingHome.tsx | Link exato da recepção. |
| components/site/InvitationDetails.tsx | Rotas Google Maps, mapa interno e Waze. |
| components/site/InvitationCard.tsx | Composição responsiva e texto do convite físico. |
| components/site/InteractiveEnvelope.tsx | Novo selo local, carregado com prioridade. |
| app/globals.css | Papel, renda, abertura, movimento reduzido e correções de modo escuro administrativo. |
| app/admin/(protected)/convidados/page.tsx | Campo e filtro de tipo, coluna na tabela e exportação filtrada. |
| app/admin/(protected)/site/page.tsx | Campo validado para o link da recepção. |
| lib/types.ts | Campos adicionais compatíveis com respostas antigas. |
| lib/event-settings.ts | Validação do link e extração das coordenadas do local. |
| lib/guest-csv.ts | Preservação do tipo no CSV e validação de valores. |
| public/images/convite-damasco.webp | Textura local do papel, 800px, aproximadamente 134 KB. |
| public/images/selo-sagrada-familia.webp | Selo com transparência, 384px, aproximadamente 43 KB. |
| public/images/convite-renda.svg | Renda vetorial. |
| tests/behavior.test.mjs | Testes de tipo no CSV e segurança/destino das rotas. |
| tests/rendered-html.test.mjs | Teste da recepção e do link no HTML da home. |
| scripts/check-invitation-ui.mjs | Regressão de navegador com APIs locais simuladas, capturas e auditoria de contraste. |
| package.json e package-lock.json | Playwright/axe-core de desenvolvimento e comando test:ui; PostCSS continua fixado em 8.5.23. |
| docs/CONVITE-VIRTUAL.md | Este relatório. |

## Arquivos — backend

Caminhos Java relativos a src/main/java/br/com/anneliseecarlos/wedding:

| Arquivo | Alteração |
| --- | --- |
| domain/InvitationType.java | Enum de classificação. |
| domain/Guest.java | Persistência do tipo. |
| api/dto/GuestDtos.java | Tipo nos pedidos/respostas administrativos. |
| service/GuestService.java | Criação, edição e filtro, preservando o tipo em clientes antigos. |
| repository/GuestRepository.java | Consulta por tipo. |
| api/GuestController.java | Parâmetro opcional invitationType no GET administrativo. |
| domain/SiteSettings.java | URL da recepção e leitura de horário sem conversão de fuso. |
| api/dto/ApiDtos.java | Campo de mapa, com validação de domínio HTTPS. |
| service/SiteSettingsService.java | Persistência e preservação do link ao receber cliente antigo. |
| src/main/resources/db/migration/V26__invitation_types_and_reception_route.sql | Novos campos, classificação inicial, endereço e mapa. |
| src/test/java/br/com/anneliseecarlos/wedding/service/SecurityIntegrityIntegrationTest.java | Quatro testes novos com PostgreSQL/HTTP; atualização dos construtores de DTOs nos testes existentes. |

## Artes geradas

Foi usada a ferramenta integrada **imagegen**, por meio da habilidade [imagegen](/home/carlos/.codex/skills/.system/imagegen/SKILL.md), sem CLI/API externa. As versões finais estão nos caminhos public/images acima; os originais permanecem em /home/carlos/.codex/generated_images. As imagens foram dimensionadas e codificadas em WebP para entrega no site, sem alterar sua composição.

Prompt do selo:

> undefined

Prompt do papel:

> undefined

A renda foi desenhada como SVG. As fotos comerciais de referência não são carregadas pelo navegador dos convidados.


## Validação

- Backend: **72 testes passaram**, sem falhas ou testes ignorados, com PostgreSQL descartável e build Maven. O teste do horário também passou em uma JVM com TZ=UTC, além de America/Sao_Paulo.
- Frontend: **21 testes passaram**, build Vinext, build de produção Next/Vercel e TypeScript sem erros.
- Navegador Chromium: nove cenários concluídos; convite em 320/390/1440px, painel em 390/1440px, temas claro e escuro, teclado, movimento reduzido, RSVP e destino exato do mapa.
- Auditoria axe-core: **zero violações de contraste** nos estados administrativos verificados, incluindo visão geral, formulário de convidados, conteúdo do site, presentes, mensagens, álbum e login.
- Nenhuma rolagem horizontal foi encontrada nas larguras verificadas. Nenhuma violação de CSP foi registrada no fluxo do convite.
- O lint direcionado identificou somente um erro já existente em convidados/page.tsx, no useEffect que chama load() (react-hooks/set-state-in-effect). Essa linha já existia no HEAD e não foi alterada neste trabalho. O novo script de navegador passa no lint.

Os testes de navegador usam fixtures, inclusive para sessão administrativa e RSVP; não são gravações no servidor real. As capturas estão em outputs/invitation-ui, pasta já ignorada pelo Git:

- envelope-1440.png e envelope-390.png;
- convite-1440.png, convite-390.png e convite-320.png;
- admin-convite-1440.png, admin-convite-390.png, admin-site-1440.png e admin-site-390.png;
- result.json com resultados e server.log.

Para repetir:

```sh
npm ci
npx playwright install chromium
npm test
npm run test:ui
```

O teste de UI usa apenas as portas locais 3018 e 18182 e encerra os processos que cria. Os assets finais do papel e selo e seus prompts estão documentados acima.
