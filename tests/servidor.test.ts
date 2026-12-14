// Testes da API do ARA 441 Teia: 200/400/404/405 em porta efêmera.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { criarServidor } from "../src/servidor.ts";

let servidor: Server;
let base = "";

before(async () => {
  servidor = criarServidor();
  await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  const endereco = servidor.address() as AddressInfo;
  base = `http://127.0.0.1:${endereco.port}`;
});

after(async () => {
  await new Promise<void>((resolve) => servidor.close(() => resolve()));
});

test("GET / entrega a teia (HTML do canto de porão)", async () => {
  const resposta = await fetch(`${base}/`);
  assert.equal(resposta.status, 200);
  const html = await resposta.text();
  assert.match(html, /ARA <span class="num">441<\/span> · Teia/);
  assert.match(html, /Quem puxa um fio, sente a teia inteira/);
  assert.doesNotMatch(html, /https?:\/\/cdn|fonts\.googleapis/);
});

test("GET /api/saude e /api/demo com valores-âncora", async () => {
  const saude = await fetch(`${base}/api/saude`);
  assert.equal(saude.status, 200);
  assert.deepEqual(await saude.json(), {
    ok: true,
    servico: "ara441-teia",
    versao: "1.0.0",
  });

  const demo = await fetch(`${base}/api/demo`);
  assert.equal(demo.status, 200);
  const relatorio = (await demo.json()) as {
    resumo: { modulos: number; fios: number; ciclos: number; centro: string };
    ciclos: string[][];
  };
  assert.equal(relatorio.resumo.modulos, 13);
  assert.equal(relatorio.resumo.fios, 21);
  assert.equal(relatorio.resumo.ciclos, 1);
  assert.equal(relatorio.resumo.centro, "src/config.ts");
  assert.deepEqual(relatorio.ciclos, [["src/auth/token.ts", "src/dados/usuario.ts"]]);
});

test("POST /api/scan com arquivos detecta ciclo", async () => {
  const resposta = await fetch(`${base}/api/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      arquivos: [
        { caminho: "a.ts", conteudo: `import { b } from "./b.ts"; b();` },
        { caminho: "b.ts", conteudo: `import { a } from "./a.ts"; a();` },
      ],
    }),
  });
  assert.equal(resposta.status, 200);
  const relatorio = (await resposta.json()) as {
    resumo: { ciclos: number; chamadas: number };
  };
  assert.equal(relatorio.resumo.ciclos, 1);
  assert.equal(relatorio.resumo.chamadas, 2);
});

test("POST /api/scan com pasta do exemplo", async () => {
  const pasta = new URL("../exemplo/", import.meta.url).pathname;
  const resposta = await fetch(`${base}/api/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ caminho: pasta }),
  });
  assert.equal(resposta.status, 200);
  const relatorio = (await resposta.json()) as { resumo: { modulos: number } };
  assert.equal(relatorio.resumo.modulos, 13);
});

test("400: JSON inválido, corpo vazio, pasta inexistente, sem fontes", async () => {
  const invalido = await fetch(`${base}/api/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{não é json",
  });
  assert.equal(invalido.status, 400);

  const vazio = await fetch(`${base}/api/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(vazio.status, 400);
  assert.match(((await vazio.json()) as { erro: string }).erro, /caminho|arquivos/);

  const inexistente = await fetch(`${base}/api/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ caminho: "/pasta/que/nao/existe/ara441" }),
  });
  assert.equal(inexistente.status, 400);

  const semFontes = await fetch(`${base}/api/scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      arquivos: [{ caminho: "LEIA.md", conteudo: "# oi" }],
    }),
  });
  assert.equal(semFontes.status, 400);
});

test("404 rota desconhecida e 405 método errado", async () => {
  const naoAchou = await fetch(`${base}/api/teia`);
  assert.equal(naoAchou.status, 404);
  assert.match(((await naoAchou.json()) as { erro: string }).erro, /não encontrada/);

  const metodoErrado = await fetch(`${base}/api/scan`);
  assert.equal(metodoErrado.status, 405);

  const postDemo = await fetch(`${base}/api/demo`, { method: "POST" });
  assert.equal(postDemo.status, 405);

  const postRaiz = await fetch(`${base}/`, { method: "POST" });
  assert.equal(postRaiz.status, 405);
});
