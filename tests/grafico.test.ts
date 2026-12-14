// Testes do gráfico determinístico do ARA 441 Teia.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gerarGrafico } from "../src/grafico.ts";

test("grafico.svg é byte a byte o que o código gera", () => {
  const caminho = new URL("../assets/grafico.svg", import.meta.url);
  const noDisco = readFileSync(caminho, "utf8");
  assert.equal(gerarGrafico(), noDisco);
  assert.equal(gerarGrafico(), gerarGrafico());
});

test("grafico traz título, slogan e valores-âncora", () => {
  const svg = gerarGrafico();
  assert.match(svg, /ARA 441 · Teia/);
  assert.match(svg, /Quem puxa um fio, sente a teia inteira/);
  assert.match(svg, /13 módulos · 21 fios de import/);
  assert.match(svg, /22 chamadas/);
  assert.match(svg, /1 ciclo: token ⇄ usuario/);
  assert.match(svg, /centro: config \(4 dependentes\)/);
  assert.match(svg, /width="820" height="460"/);
});
