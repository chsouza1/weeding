import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const event = {
  version: 0, brideName: "Annelise", groomName: "Carlos", eventDate: "2027-04-10", eventTime: "16:00:00",
  ceremonyLocation: "Paróquia São Pedro do Umbará", receptionLocation: "Bostelmann Eventos – Unnamed Road, Mandirituba - PR, 83800-000",
  welcomeMessage: "Venha celebrar conosco", coupleStory: null, notices: null, heroImageUrl: null, contactEmail: null,
};

async function render(t, pathname = "/", settings = event) {
  const fetchOriginal = globalThis.fetch;
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const url = typeof input === "string" || input instanceof URL ? String(input) : input.url;
    if (new URL(url).pathname === "/api/v1/public/site") {
      if (!settings) throw new Error("backend indisponível no teste");
      return Response.json(settings);
    }
    return fetchOriginal(input, init);
  });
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

test("renderiza a página do casamento no servidor", async (t) => {
  const response = await render(t);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<html lang="pt-BR">/i);
  assert.match(html, /<title>Annelise e Carlos — 10\.04\.27<\/title>/i);
  assert.match(html, /Annelise/i);
  assert.match(html, /Carlos/i);
  assert.match(html, /Lista de presentes/i);
  assert.match(html, /casorio-monogram\.png/i);
  assert.match(html, /class="home-hero home-hero--paper"/);
  assert.doesNotMatch(html, /class="host-letter-photo"|class="closing-photo"/);
  assert.doesNotMatch(html, /country-sunset-hero\.png/i);
  assert.match(html, /class="hero-copy"/i);
  assert.match(html, /Nós vamos nos casar/i);
  assert.match(html, /Confirmar presença/i);
  assert.match(html, /Paróquia São Pedro do Umbará/i);
  assert.doesNotMatch(html, /entre o céu e o campo/i);
  assert.doesNotMatch(html, /Your site is taking shape|codex-preview/i);
});

test("foto cadastrada aparece somente na capa e preserva a igreja e o horário configurado", async (t) => {
  const photo = "https://example.r2.cloudflarestorage.com/photos/capa-casal.jpg";
  const response = await render(t, "/", { ...event, heroImageUrl: photo, eventTime: "13:00:00" });
  const html = await response.text();
  assert.match(html, /<img[^>]*class="hero-photo"[^>]*src="https:\/\/example\.r2\.cloudflarestorage\.com\/photos\/capa-casal\.jpg"/);
  assert.match(html, /alt="Annelise e Carlos"/);
  assert.match(html, /class="hero-copy"/);
  assert.doesNotMatch(html, /class="home-hero home-hero--paper"/);
  assert.doesNotMatch(html, /class="hero-monogram"/);
  assert.match(html, /Cerimônia às <!-- -->13:00/);
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(css, /url\("\/images\/paroquia-sao-pedro-umbara-hd\.png"\)/);
});

test("fotos do recado e do final são independentes da capa e mantêm o conteúdo", async (t) => {
  const welcomeImageUrl = "https://example.r2.cloudflarestorage.com/photos/recado.jpg";
  const closingImageUrl = "https://example.r2.cloudflarestorage.com/photos/final.jpg";
  const response = await render(t, "/", { ...event, welcomeImageUrl, closingImageUrl });
  const html = await response.text();
  assert.match(html, /class="host-letter host-letter--photo"/);
  assert.match(html, /class="host-letter-photo"[^>]*src="https:\/\/example\.r2\.cloudflarestorage\.com\/photos\/recado\.jpg"/);
  assert.match(html, /class="closing-section closing-section--photo"/);
  assert.match(html, /class="closing-photo"[^>]*src="https:\/\/example\.r2\.cloudflarestorage\.com\/photos\/final\.jpg"/);
  assert.match(html, /class="home-hero home-hero--paper"/);
  assert.match(html, /Criamos esse site/);
  assert.match(html, /Esperamos <i>você\.<\/i>/);
  assert.match(html, /Confirmar presença/);
});

test("cada foto adicional pode ficar vazia sem ocultar a outra", async (t) => {
  for (const welcome of [true, false]) {
    const response = await render(t, "/", { ...event,
      welcomeImageUrl: welcome ? "https://example.r2.cloudflarestorage.com/recado.jpg" : null,
      closingImageUrl: welcome ? null : "https://example.r2.cloudflarestorage.com/final.jpg",
    });
    const html = await response.text();
    assert.equal(html.includes('class="host-letter-photo"'), welcome);
    assert.equal(html.includes('class="closing-photo"'), !welcome);
    assert.match(html, /Recado dos noivos/);
    assert.match(html, /Esperamos/);
  }
});

test("inclui metadados sociais e remove o preview inicial", async (t) => {
  const response = await render(t);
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


test("mudanças no evento aparecem no HTML e nos metadados sem datas fixas", async (t) => {
  const response = await render(t, "/", { ...event, brideName: "Luisa", groomName: "Miguel", eventDate: "2028-06-12", ceremonyLocation: "Novo local da cerimônia", receptionLocation: "Nova recepção" });
  const html = await response.text();
  assert.match(html, /<title>Luisa e Miguel — 12\.06\.28<\/title>/);
  assert.match(html, /Novo local da cerimônia/);
  assert.match(html, /Nova recepção/);
  assert.match(html, /12 · 06 · 2028/);
  assert.doesNotMatch(html, /10 de abril de 2027|10 · 04 · 2027/);
});

test("backend indisponível não faz o HTML anunciar uma data de outro evento", async (t) => {
  const response = await render(t, "/", null);
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /<title>Nosso casamento<\/title>/);
  assert.doesNotMatch(html, /10 de abril de 2027|10 · 04 · 2027/);
});


test("home mostra a recepção e mantém o link exato definido no painel", async (t) => {
  const receptionMapUrl = "https://www.google.com/maps/search/?api=1&query=Bostelmann%20Eventos%2C%20Unnamed%20Road%2C%20Mandirituba%20-%20PR%2C%2083800-000";
  const response = await render(t, "/", { ...event, receptionMapUrl });
  const html = await response.text();
  assert.match(html, /Bostelmann Eventos – Unnamed Road, Mandirituba - PR, 83800-000/);
  assert.ok(html.includes(`href="${receptionMapUrl.replaceAll("&", "&amp;")}"`));
  assert.doesNotMatch(html, /Armin|-25\.8640003|-49\.3168478/i);
  assert.match(html, /Cerimônia às <!-- -->16:00/);
  assert.match(html, /Paróquia São Pedro do Umbará/);
});


const delivery = {
  enabled: true,
  title: "Prefere escolher um presente por conta própria?",
  message: "Receberemos com carinho! Envie para nossa casa.",
  recipient: "Annelise Hoffmann Goslar",
  address: "Rua Treze de Maio, 629\nLapa – PR",
};

test("lista exibe entrega externa com os dados configurados e preserva as quebras de linha", async (t) => {
  const response = await render(t, "/presentes", { ...event, giftDelivery: delivery });
  const html = await response.text();
  assert.match(html, /class="gift-delivery" aria-labelledby="gift-delivery-title"/);
  assert.match(html, /<h2 id="gift-delivery-title">Prefere escolher um presente por conta própria\?<\/h2>/);
  assert.match(html, /<address><strong>Annelise Hoffmann Goslar<\/strong><span>Rua Treze de Maio, 629\nLapa – PR<\/span><\/address>/);
  assert.ok(html.indexOf('class="gift-delivery"') < html.indexOf('class="site-footer"'));
});

test("lista oculta bloco desativado ou ausente sem endereço padrão no frontend", async (t) => {
  for (const giftDelivery of [undefined, null, { ...delivery, enabled: false }]) {
    const html = await (await render(t, "/presentes", { ...event, giftDelivery })).text();
    assert.doesNotMatch(html, /class="gift-delivery"/);
    assert.match(html, /class="site-footer"/);
  }
});

test("lista usa textos atualizados e escapa conteúdo do endereço", async (t) => {
  const html = await (await render(t, "/presentes", { ...event, giftDelivery: {
    ...delivery, title: "Envio de presentes", recipient: "Outra pessoa", address: "Rua nova, 12 <img src=x onerror=alert(1)>",
  } })).text();
  assert.match(html, /<h2 id="gift-delivery-title">Envio de presentes<\/h2>/);
  assert.match(html, /<strong>Outra pessoa<\/strong>/);
  assert.match(html, /Rua nova, 12 &lt;img/);
  assert.doesNotMatch(html, /<img src=x onerror=alert\(1\)>/);
});


test("home e lista explicam os presentes simbólicos por Pix ou cartão e mantêm as listas externas como alternativa", async (t) => {
  for (const path of ["/", "/presentes"]) {
    const html = await (await render(t, path)).text();
    assert.match(html, /simbólico/);
    assert.match(html, /contribuição por Pix ou cartão|contribuições são recebidas por Pix ou cartão/);
    assert.doesNotMatch(html, /algum dos sites disponíveis aqui/);
  }
});
