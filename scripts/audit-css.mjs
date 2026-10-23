import { readFile, mkdir, writeFile } from "node:fs/promises";
import postcss from "postcss";

const source = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
const root = postcss.parse(source);
const selectors = new Map();
const declarations = new Map();
const keyframes = new Map();
let rules = 0;
let repeatedProperties = 0;

function context(node) {
  const ancestors = [];
  for (let parent = node.parent; parent && parent.type !== "root"; parent = parent.parent) {
    if (parent.type === "atrule") ancestors.unshift(`@${parent.name} ${parent.params}`);
  }
  return ancestors.join(" → ") || "global";
}

function collect(map, key, item) {
  const group = map.get(key) ?? [];
  group.push(item);
  map.set(key, group);
}

root.walkRules((rule) => {
  if (rule.parent.type === "atrule" && /keyframes$/.test(rule.parent.name)) return;
  rules++;
  const selector = rule.selector.replace(/\s+/g, " ").trim();
  const item = { selector, line: rule.source.start.line, context: context(rule) };
  collect(selectors, `${item.context}\n${selector}`, item);
  const props = rule.nodes.filter((node) => node.type === "decl");
  repeatedProperties += props.length - new Set(props.map((node) => node.prop)).size;
  if (props.length >= 3) {
    const signature = props.map((node) => `${node.prop}:${node.value}${node.important ? "!important" : ""}`).join(";");
    collect(declarations, `${item.context}\n${signature}`, item);
  }
});
root.walkAtRules((node) => {
  if (/keyframes$/.test(node.name)) collect(keyframes, `${node.name} ${node.params}`, { line: node.source.start.line });
});

const repeatedSelectors = [...selectors.values()].filter((group) => group.length > 1).sort((a, b) => b.length - a.length);
const identicalStyles = [...declarations.values()].filter((group) => new Set(group.map((row) => row.selector)).size > 1).sort((a, b) => b.length - a.length);
const repeatedKeyframes = [...keyframes.entries()].filter(([, group]) => group.length > 1);
const escape = (value) => String(value).replaceAll("|", "\\|").replaceAll("`", "\\`");
const lineLinks = (group) => group.map(({ line }) => `[${line}](../app/globals.css#L${line})`).join(", ");

const report = `# Mapa de CSS

Gerado por \`npm run audit:css\`. O script analisa o arquivo com PostCSS; não altera estilos.

- Linhas: ${source.split("\n").length}.
- Blocos de regras fora de keyframes: ${rules}.
- Seletores repetidos no mesmo contexto de media/supports/layer: ${repeatedSelectors.length} grupos.
- Conjuntos idênticos de três ou mais declarações, em seletores diferentes do mesmo contexto: ${identicalStyles.length} grupos.
- Propriedades repetidas dentro de um mesmo bloco: ${repeatedProperties} ocorrências (podem ser fallbacks intencionais).
- Keyframes com o mesmo nome: ${repeatedKeyframes.length} grupos.

## Seletores repetidos

Até 80 grupos, começando pelos mais repetidos. Repetições podem representar a cascata intencional de ajustes; não são uma autorização para apagar regras.

| Seletor | Contexto | Ocorrências | Linhas |
| --- | --- | ---: | --- |
${repeatedSelectors.slice(0, 80).map((group) => `| \`${escape(group[0].selector)}\` | ${escape(group[0].context)} | ${group.length} | ${lineLinks(group)} |`).join("\n")}

## Auxiliares e estilos idênticos

Até 40 grupos. Candidatos a classes compartilhadas ou componentes, após conferir o efeito da ordem e da especificidade.

| Seletores | Contexto | Linhas |
| --- | --- | --- |
${identicalStyles.slice(0, 40).map((group) => `| ${group.map((row) => `\`${escape(row.selector)}\``).join("; ")} | ${escape(group[0].context)} | ${lineLinks(group)} |`).join("\n")}

## Keyframes repetidos

${repeatedKeyframes.length ? repeatedKeyframes.map(([name, group]) => `- \`${name}\`: ${lineLinks(group)}.`).join("\n") : "Não foram encontrados nomes repetidos."}

## Plano de divisão, sem executar refatoração

1. Registrar capturas de referência em desktop/mobile, tema claro/escuro, RSVP aberto, álbum, painel e impressão antes de mover regras.
2. Extrair tokens de \`:root\`, tema e fontes para \`styles/tokens.css\`; resets e elementos básicos para \`styles/base.css\`.
3. Reunir botões, alertas, formulários, loading e animações em \`styles/shared.css\`. Consolidar apenas estilos realmente equivalentes, preservando fallbacks.
4. Separar estrutura pública (cabeçalho/rodapé) em \`styles/site.css\`; home, convite/RSVP e checkout em módulos dos componentes responsáveis.
5. Separar álbum público em \`styles/album.css\` e painel em \`styles/admin.css\`; convidados e moderação podem virar módulos locais em uma segunda etapa.
6. Manter media queries, impressão e regras de movimento reduzido junto do componente que afetam. Evitar um arquivo de overrides que recrie a dependência de ordem atual.
7. Migrar um domínio por vez, mantendo a ordem de importação original e verificando especificidade. Usar as tabelas acima para revisar cada duplicação, sem remoções automáticas.
8. Depois da paridade visual, reduzir o global a tokens/base/shared e adotar CSS Modules gradualmente para componentes isolados. Repetir o inventário e revisar o diff de capturas em cada etapa.

A regra de impressão do QR já foi restringida à presença de \`#album-qr-print\`; a lista de convidados usa seu próprio escopo de impressão.
`;

await mkdir(new URL("../docs/", import.meta.url), { recursive: true });
await writeFile(new URL("../docs/CSS-AUDIT.md", import.meta.url), report);
console.log(JSON.stringify({ lines: source.split("\n").length, rules, repeatedSelectors: repeatedSelectors.length, identicalStyles: identicalStyles.length, repeatedKeyframes: repeatedKeyframes.length }));
