import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

async function render(pathname = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${pathname}`, {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("renderiza a página do casamento no servidor", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<html lang="pt-BR">/i);
  assert.match(html, /<title>Annelise &amp; Carlos — 10\.04\.27<\/title>/i);
  assert.match(html, /Annelise/i);
  assert.match(html, /Carlos/i);
  assert.match(html, /Lista de presentes/i);
  assert.match(html, /country-sunset-hero\.png/i);
  assert.match(html, /class="wedding-envelope-cover"/i);
  assert.match(html, /class="wax-seal-button"/i);
  assert.match(html, /class="invitation-card"/i);
  assert.match(html, /class="classic-monogram"/i);
  assert.match(html, /Nós vamos nos casar/i);
  assert.match(html, /Paróquia São Pedro do Umbará/i);
  assert.doesNotMatch(html, /entre o céu e o campo/i);
  assert.doesNotMatch(html, /Your site is taking shape|codex-preview/i);
});

test("inclui metadados sociais e remove o preview inicial", async () => {
  const response = await render();
  const html = await response.text();
  const layout = await readFile(
    new URL("../app/layout.tsx", import.meta.url),
    "utf8",
  );

  assert.match(html, /property="og:image" content="http:\/\/localhost:3000\/og-country\.png"/i);
  assert.match(html, /name="twitter:card" content="summary_large_image"/i);
  assert.match(layout, /NEXT_PUBLIC_SITE_URL/);
  await assert.doesNotReject(
    access(new URL("../public/og-country.png", import.meta.url)),
  );
  await assert.rejects(
    access(new URL("../app/_sites-preview", import.meta.url)),
  );
});
