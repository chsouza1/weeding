# Informações e regras editáveis do casamento

No painel, abra **Conteúdo do site → Informações e regras do casamento**.

É possível editar:

- Todos os textos da área de informações: saudação, título, mensagem de horário, legenda da foto, textos dos locais e mapas, chamadas de traje, introdução das orientações, resumo da confirmação e assinatura;
- Os nomes exibidos no menu do convite e nos links Google Maps/Waze;
- Tipo de traje, descrição e observação sobre roupas/cores;
- Até 20 orientações, com título, texto, link HTTPS e texto do link;
- A ordem e visibilidade de cada orientação, sem precisar apagá-la;
- A ordem e visibilidade dos blocos de apresentação, foto, mapas, informações/regras, resumo da resposta e assinatura;
- Se o traje aparece antes das orientações e se a primeira orientação abre automaticamente.

Abra **Editar todos os textos, títulos e nomes do menu** para acessar os textos de apresentação. Os campos de data, horário e locais do evento continuam na mesma página e alimentam o convite automaticamente.

Os textos de apresentação aceitam `{convidado}`, `{casal}`, `{horario}` e `{acompanhantes}`. São marcadores de texto simples, sem HTML. Por exemplo: `Olá, {convidado}!` será exibido com o nome do convite.

Clique em **Salvar alterações**. O convite virtual passa a usar o conteúdo salvo. Os campos aceitam texto simples e preservam quebras de linha nas descrições.

Para ocultar Traje, deixe **Tipo de traje** vazio. Para ocultar Orientações, remova todos os itens. Os respectivos links do menu do convite também são ocultados. Os avisos exibidos na home continuam editáveis pelo campo **Avisos aos convidados**.

## Publicação

Publique primeiro o backend com as novas migrations **V27__editable_invitation_guide.sql** e **V28__complete_invitation_guide_editor.sql**, além do arquivo **domain/InvitationGuide.java**. Se a V27 já foi aplicada, o Flyway executará apenas a V28. Depois publique o frontend. Nenhuma migration anterior foi modificada.

A V27 adiciona `invitation_guide` em `site_settings`, com os textos anteriores como conteúdo inicial. Os demais dados do evento são preservados; a versão do registro é incrementada para proteger edições antigas. Reabra o painel depois da publicação.

A V28 acrescenta textos e controles de apresentação preservando o traje e as regras já cadastrados.

O novo campo `invitationGuide` é adicional nas respostas e nos pedidos de configurações. Clientes antigos que omitem esse campo continuam salvando os outros dados sem apagar as regras. Edições concorrentes mantêm a proteção 409 já existente.

## Arquivos alterados

Frontend:

| Arquivo | Alteração |
| --- | --- |
| app/admin/(protected)/site/page.tsx | Campos de traje e orientações, inclusão/remoção de itens e gravação. |
| components/site/InvitationDetails.tsx | Exibição dos textos configurados e ocultação de seções vazias. |
| components/site/InviteExperience.tsx | Menu acompanha as seções habilitadas. |
| lib/types.ts | Tipo do conteúdo editável. |
| lib/invitation-guide.ts | Compatibilidade com respostas anteriores ao novo campo. |
| app/globals.css | Formulário responsivo e descrições com quebras de linha. |
| tests/behavior.test.mjs | Compatibilidade e preservação de uma lista de regras apagada. |
| scripts/check-invitation-ui.mjs | Teste de edição, inclusão, remoção, recarga e exibição no convite. |

Backend — caminhos Java em `src/main/java/br/com/anneliseecarlos/wedding`:

| Arquivo | Alteração |
| --- | --- |
| domain/InvitationGuide.java | Conteúdo estruturado e validação de tamanho, texto e itens. |
| domain/SiteSettings.java | Persistência do conteúdo em JSONB. |
| api/dto/ApiDtos.java | Campo adicional nos pedidos e respostas. |
| service/SiteSettingsService.java | Normalização e atualização, preservando clientes antigos. |
| src/main/resources/db/migration/V27__editable_invitation_guide.sql | Novo campo e conteúdo inicial. |
| src/main/resources/db/migration/V28__complete_invitation_guide_editor.sql | Textos, ordem e visibilidade, preservando as regras existentes. |
| src/test/java/br/com/anneliseecarlos/wedding/service/SecurityIntegrityIntegrationTest.java | Seis testes novos de gravação/leitura, concorrência, validação, autorização e personalização completa. |

Os testes usam PostgreSQL descartável e fixtures locais de navegador. Nenhuma alteração é gravada em produção por esses testes.

## Verificação realizada

- 78 testes Java passaram, sem falhas ou testes ignorados, com PostgreSQL descartável; build Maven concluído.
- 25 testes frontend passaram; builds Vinext e Next/Vercel concluídos.
- TypeScript passou; o lint do editor, componente de detalhes, auxiliar de conteúdo e script de navegador também passou.
- 11 cenários de navegador passaram, incluindo editar, adicionar, remover, salvar e recarregar as orientações, além de ocultar as seções e seus links.
- Sem violações de contraste nos estados administrativos verificados e sem rolagem horizontal em 320, 390 e 1440 px.

A captura do convite personalizado está em `outputs/invitation-ui/convite-regras-personalizadas-390.png`. A captura do editor está em `outputs/invitation-ui/admin-regras-390.png`, e o resultado detalhado em `outputs/invitation-ui/result.json`.
