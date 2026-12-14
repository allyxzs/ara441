// servidor.ts — interface web do ARA 441 Teia em 127.0.0.1:4410.
// Um canto de porão: parede de tijolos, a teia tecida em SVG com
// fios radiais e concêntricos, módulos como gotas de orvalho, o
// ciclo tremendo no fio âmbar e a aranha pendurada no canto.
// Fontes do sistema, sem CDN, sem rede externa.

import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { analisar } from "./teia.ts";
import type { ArquivoFonte } from "./teia.ts";
import { ARQUIVOS_EXEMPLO } from "./exemplo.ts";
import { coletarFontes } from "./varredura.ts";

export const PORTA_PADRAO = 4410;
const MAX_CORPO = 2 * 1024 * 1024;

const PAGINA = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ARA 441 · Teia — grafo de imports local</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100vh; color: #e8dcc4;
    font-family: Georgia, "Times New Roman", serif;
    background:
      radial-gradient(ellipse 90% 70% at 62% 42%, rgba(232,220,196,.10), rgba(0,0,0,0) 55%),
      repeating-linear-gradient(0deg, #241c16 0 58px, #171210 58px 61px),
      repeating-linear-gradient(90deg, rgba(0,0,0,.25) 0 2px, rgba(0,0,0,0) 2px 138px),
      #1d1611;
  }
  body::after {
    content: ""; position: fixed; inset: 0; pointer-events: none;
    background: radial-gradient(ellipse at center, transparent 52%, rgba(0,0,0,.62) 100%);
  }
  .canto {
    position: relative; z-index: 1; display: grid;
    grid-template-columns: 300px 1fr 290px; gap: 8px;
    align-items: start; padding: 18px 22px 30px; max-width: 1460px; margin: 0 auto;
  }
  /* Etiqueta de papel pendurada num fio */
  .etiqueta {
    position: relative; margin-top: 54px; transform: rotate(-2.2deg);
    background: linear-gradient(168deg, #e9dcbc, #d9c69c 78%, #cbb586);
    color: #3a2d1c; padding: 20px 20px 16px; border-radius: 3px 14px 4px 10px;
    box-shadow: 0 14px 28px rgba(0,0,0,.55);
  }
  .etiqueta::before {
    content: ""; position: absolute; left: 50%; top: -58px; width: 1px; height: 58px;
    background: repeating-linear-gradient(0deg, #b9a888 0 5px, transparent 5px 8px);
  }
  .etiqueta::after {
    content: ""; position: absolute; left: calc(50% - 6px); top: 8px;
    width: 12px; height: 12px; border-radius: 50%;
    background: #171210; box-shadow: inset 0 0 0 2px #8a7a63;
  }
  .etiqueta h1 { margin: 14px 0 2px; font-size: 30px; letter-spacing: .01em; }
  .etiqueta h1 .num { color: #8a4d1d; }
  .slogan { margin: 0 0 12px; font-style: italic; color: #6b543a; font-size: 15px; }
  .etiqueta p { font-size: 14px; line-height: 1.45; margin: 8px 0; }
  .etiqueta label { display: block; font-size: 13px; margin: 14px 0 5px; color: #57432c; }
  .etiqueta input[type="text"] {
    width: 100%; padding: 8px 10px; font-family: "Courier New", monospace; font-size: 14px;
    color: #2e2118; background: rgba(255,252,240,.65);
    border: 1px solid #a68d5f; border-radius: 3px;
  }
  .botoes { display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap; }
  button {
    font-family: Georgia, serif; font-size: 15px; cursor: pointer;
    padding: 8px 16px; border-radius: 3px; border: 1px solid #57432c;
    background: #3a2d1c; color: #e9dcbc;
  }
  button:hover { background: #57432c; }
  button.claro { background: transparent; color: #3a2d1c; }
  button.claro:hover { background: rgba(87,67,44,.15); }
  .interruptor { display: flex; align-items: center; gap: 8px; margin-top: 14px; font-size: 14px; }
  .erro { color: #8a2d1d; font-weight: bold; min-height: 1.2em; }
  /* A teia */
  .teia-caixa { position: relative; }
  svg.teia { width: 100%; height: auto; display: block; }
  .fio-fundo { stroke: #55483a; stroke-width: 1; opacity: .55; fill: none; }
  .fio { stroke: #b9a888; stroke-width: 1.4; opacity: .8; transition: opacity .18s; }
  .fio.ciclo { stroke: #e0a458; stroke-width: 2.8; stroke-dasharray: 6 4; }
  .tremendo .fio.ciclo { animation: tremer .55s linear infinite; }
  @keyframes tremer {
    0% { stroke-dashoffset: 0; opacity: 1; }
    50% { stroke-dashoffset: 5; opacity: .55; }
    100% { stroke-dashoffset: 10; opacity: 1; }
  }
  .apagado { opacity: .12 !important; }
  .gota { cursor: pointer; }
  .gota circle.corpo { fill-opacity: .26; stroke-width: 2; }
  .gota text {
    font-family: Georgia, serif; font-size: 15px; fill: #e8dcc4;
    paint-order: stroke; stroke: #171210; stroke-width: 3px;
  }
  .gota:hover circle.corpo, .gota.escolhida circle.corpo { fill-opacity: .55; }
  .aranha { transform-origin: 118px 0; animation: balancar 7s ease-in-out infinite; }
  @keyframes balancar {
    0%, 100% { transform: rotate(1.6deg); }
    50% { transform: rotate(-1.6deg); }
  }
  .resumo-giz {
    text-align: center; font-style: italic; color: #cbbfa5;
    font-size: 16px; margin: 2px 0 0; text-shadow: 0 1px 2px #000;
  }
  /* Etiqueta da presa: detalhe do módulo escolhido */
  .presa {
    position: relative; margin-top: 84px; transform: rotate(1.8deg);
    background: linear-gradient(172deg, #e2d3ae, #cdb586);
    color: #3a2d1c; padding: 18px 18px 14px; border-radius: 12px 3px 10px 4px;
    box-shadow: 0 14px 28px rgba(0,0,0,.55); font-size: 14px; line-height: 1.5;
  }
  .presa::before {
    content: ""; position: absolute; left: 26px; top: -86px; width: 1px; height: 86px;
    background: repeating-linear-gradient(0deg, #b9a888 0 5px, transparent 5px 8px);
  }
  .presa h2 { margin: 0 0 2px; font-size: 21px; word-break: break-all; }
  .presa .caminho { font-family: "Courier New", monospace; font-size: 12.5px; color: #6b543a; word-break: break-all; }
  .presa ul { margin: 4px 0 10px; padding-left: 18px; }
  .presa .rotulo { font-variant: small-caps; letter-spacing: .06em; color: #6b543a; margin-top: 10px; }
  .selo-ciclo {
    display: inline-block; margin-top: 8px; padding: 2px 10px; border: 1.5px solid #8a4d1d;
    color: #8a4d1d; border-radius: 3px; transform: rotate(-2deg); font-weight: bold; font-size: 13px;
  }
  .rodape {
    position: relative; z-index: 1; text-align: center; padding: 0 20px 26px;
    color: #8a7a63; font-style: italic; font-size: 14px;
  }
  @media (max-width: 1020px) {
    .canto { grid-template-columns: 1fr; }
    .etiqueta, .presa { max-width: 460px; margin-left: auto; margin-right: auto; width: 100%; }
    .presa { margin-top: 44px; }
  }
</style>
</head>
<body>
<main class="canto">
  <section class="etiqueta">
    <h1>ARA <span class="num">441</span> · Teia</h1>
    <p class="slogan">Quem puxa um fio, sente a teia inteira.</p>
    <p>Cada módulo é uma gota de orvalho; cada import, um fio tenso.
    O fio âmbar que treme é um <strong>ciclo</strong>: módulos que se
    importam em roda e não soltam um ao outro.</p>
    <label for="caminho">Pasta do projeto (nesta máquina)</label>
    <input type="text" id="caminho" placeholder="/home/voce/projeto" autocomplete="off">
    <div class="botoes">
      <button id="tecer">Tecer a teia</button>
      <button id="exemplo" class="claro">Ver o exemplo</button>
    </div>
    <label class="interruptor">
      <input type="checkbox" id="destacar" checked>
      destacar os ciclos (fio tremendo)
    </label>
    <p class="erro" id="erro" role="alert"></p>
    <p>Análise textual e 100% local: nenhum arquivo sai daqui.
    Clique numa gota para ver quem ela prende e quem a prende.</p>
  </section>

  <section class="teia-caixa">
    <svg class="teia tremendo" id="teia" viewBox="0 0 760 640" role="img"
         aria-label="Teia de imports: módulos como gotas ligadas por fios"></svg>
    <p class="resumo-giz" id="resumo"></p>
  </section>

  <aside class="presa" id="presa">
    <h2>Nenhuma presa ainda</h2>
    <p>Clique numa gota da teia e a etiqueta conta o que ela
    importa, quem a importa e o quanto ela está acoplada.</p>
  </aside>
</main>
<p class="rodape">ARA 441 Teia · família 4xx, ferramentas de dev locais e privadas ·
heurística textual sobre imports — não é um AST completo (ver README)</p>

<script>
"use strict";
var relatorio = null;
var escolhido = null;
var svg = document.getElementById("teia");
var NS = "http://www.w3.org/2000/svg";
var CX = 380, CY = 320, RAIO = 272;

function el(nome, attrs, pai) {
  var e = document.createElementNS(NS, nome);
  for (var k in attrs) e.setAttribute(k, attrs[k]);
  if (pai) pai.appendChild(e);
  return e;
}
function px(x) { return CX + (x - 0.5) * 2 * RAIO; }
function py(y) { return CY + (y - 0.5) * 2 * RAIO; }
function esc(t) {
  return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function desenharFundo() {
  var i, ang;
  for (i = 0; i < 14; i++) {
    ang = (i / 14) * Math.PI * 2 + 0.22;
    el("line", { x1: CX, y1: CY,
      x2: CX + Math.cos(ang) * (RAIO + 34), y2: CY + Math.sin(ang) * (RAIO + 34),
      "class": "fio-fundo" }, svg);
  }
  [0.28, 0.5, 0.72, 0.94, 1.1].forEach(function (fracao) {
    var d = "";
    for (var j = 0; j <= 14; j++) {
      var a = (j / 14) * Math.PI * 2 + 0.22;
      var barriga = j % 2 === 0 ? 1 : 0.92;
      d += (j === 0 ? "M" : "L") + (CX + Math.cos(a) * RAIO * fracao * barriga).toFixed(1) +
           " " + (CY + Math.sin(a) * RAIO * fracao * barriga).toFixed(1) + " ";
    }
    el("path", { d: d + "Z", "class": "fio-fundo" }, svg);
  });
}

function desenharAranha() {
  // Aranha desenhada à mão, pendurada no canto superior esquerdo.
  var g = el("g", { "class": "aranha" }, svg);
  var cx = 118, cy = 96, s = 15;
  el("line", { x1: cx, y1: 0, x2: cx, y2: cy - s * 1.1,
    stroke: "#8a7a63", "stroke-width": 1, opacity: .6 }, g);
  var patas = [
    [-1.5,-1.1,-2.6,-0.4],[-1.7,-0.4,-2.9,0.5],[-1.6,0.4,-2.7,1.4],[-1.2,1.0,-2.0,2.2],
    [1.5,-1.2,2.7,-0.5],[1.8,-0.4,3.0,0.4],[1.6,0.4,2.8,1.3],[1.2,1.0,2.1,2.1]
  ];
  patas.forEach(function (p) {
    el("path", {
      d: "M " + cx + " " + cy + " L " + (cx + p[0] * s) + " " + (cy + p[1] * s) +
         " L " + (cx + p[2] * s) + " " + (cy + p[3] * s),
      fill: "none", stroke: "#8a7a63", "stroke-width": 2.4, "stroke-linecap": "round"
    }, g);
  });
  el("ellipse", { cx: cx, cy: cy + s * 0.75, rx: s * 0.85, ry: s * 1.05,
    fill: "#241b14", stroke: "#8a7a63", "stroke-width": 1.6 }, g);
  el("path", { d: "M " + (cx - s * 0.5) + " " + (cy + s * 0.55) +
      " Q " + cx + " " + (cy + s * 0.95) + " " + (cx + s * 0.5) + " " + (cy + s * 0.55),
    fill: "none", stroke: "#c98a3d", "stroke-width": 1.8 }, g);
  el("circle", { cx: cx, cy: cy - s * 0.45, r: s * 0.52,
    fill: "#2e2118", stroke: "#8a7a63", "stroke-width": 1.6 }, g);
  el("circle", { cx: cx - s * 0.18, cy: cy - s * 0.55, r: 2, fill: "#e8dcc4" }, g);
  el("circle", { cx: cx + s * 0.18, cy: cy - s * 0.55, r: 2, fill: "#e8dcc4" }, g);
}

function desenhar() {
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  desenharFundo();
  var porCaminho = {};
  relatorio.modulos.forEach(function (m) { porCaminho[m.caminho] = m; });

  relatorio.fios.forEach(function (fio) {
    var de = porCaminho[fio.de], para = porCaminho[fio.para];
    if (!de || !para) return;
    var linha;
    if (fio.de === fio.para) {
      linha = el("circle", { cx: px(de.x) + 16, cy: py(de.y) - 16, r: 11,
        fill: "none", "class": "fio ciclo" }, svg);
    } else {
      linha = el("line", { x1: px(de.x), y1: py(de.y), x2: px(para.x), y2: py(para.y),
        "class": "fio" + (fio.noCiclo ? " ciclo" : "") }, svg);
    }
    linha.dataset.de = fio.de;
    linha.dataset.para = fio.para;
    var titulo = el("title", {}, linha);
    titulo.textContent = fio.de + " → " + fio.para + " (" + fio.importacoes +
      " import(s), " + fio.chamadas + " chamada(s))";
  });

  relatorio.modulos.forEach(function (m) {
    var x = px(m.x), y = py(m.y);
    var r = 8 + m.acoplamento * 1.9;
    var cor = m.noCiclo ? "#e0a458" : m.orfao ? "#6e6255" : "#cfe3e0";
    var g = el("g", { "class": "gota" + (escolhido === m.caminho ? " escolhida" : "") }, svg);
    g.dataset.caminho = m.caminho;
    el("circle", { cx: x, cy: y, r: r, fill: cor, stroke: cor, "class": "corpo" }, g);
    el("circle", { cx: x - r * 0.32, cy: y - r * 0.36, r: Math.max(2, r * 0.2),
      fill: "#f4efe2", opacity: .85 }, g);
    var dist = Math.hypot(x - CX, y - CY);
    var ux = dist === 0 ? 0 : (x - CX) / dist;
    var uy = dist === 0 ? -1 : (y - CY) / dist;
    var ancora = ux < -0.3 ? "end" : ux > 0.3 ? "start" : "middle";
    var dx = ux * (r + 7);
    var dy = uy * (r + 7) + 5;
    var texto = el("text", { x: x + dx, y: y + dy, "text-anchor": ancora }, g);
    texto.textContent = m.nome;
    var titulo = el("title", {}, g);
    titulo.textContent = m.caminho + " — " + m.dependentes + " dependente(s), " +
      m.dependencias + " dependência(s)";
    g.addEventListener("click", function () { escolher(m.caminho); });
    g.addEventListener("mouseenter", function () { realcar(m.caminho); });
    g.addEventListener("mouseleave", function () { realcar(escolhido); });
  });

  desenharAranha();
  var r = relatorio.resumo;
  document.getElementById("resumo").textContent =
    r.modulos + " módulos · " + r.fios + " fios · " + r.chamadas + " chamadas · " +
    r.ciclos + " ciclo(s) · " + r.orfaos + " órfão(s) · centro: " +
    (r.centro || "—") + " · profundidade " + r.profundidadeMaxima;
}

function realcar(caminho) {
  var fios = svg.querySelectorAll(".fio");
  fios.forEach(function (fio) {
    if (!caminho || fio.dataset.de === caminho || fio.dataset.para === caminho) {
      fio.classList.remove("apagado");
    } else {
      fio.classList.add("apagado");
    }
  });
}

function lista(titulo, itens) {
  if (!itens.length) return "<div class=\\"rotulo\\">" + titulo + "</div><p>ninguém</p>";
  return "<div class=\\"rotulo\\">" + titulo + "</div><ul>" +
    itens.map(function (i) { return "<li>" + esc(i) + "</li>"; }).join("") + "</ul>";
}

function escolher(caminho) {
  escolhido = caminho;
  var m = null;
  relatorio.modulos.forEach(function (mod) { if (mod.caminho === caminho) m = mod; });
  if (!m) return;
  var importa = relatorio.fios.filter(function (f) { return f.de === caminho; })
    .map(function (f) { return f.para + " (" + f.chamadas + " chamada(s))"; });
  var importadoPor = relatorio.fios.filter(function (f) { return f.para === caminho; })
    .map(function (f) { return f.de; });
  var html = "<h2>" + esc(m.nome) + "</h2>" +
    "<div class=\\"caminho\\">" + esc(m.caminho) + " · " + esc(m.linguagem) + "</div>" +
    "<p><strong>" + m.dependentes + "</strong> dependente(s) · <strong>" +
    m.dependencias + "</strong> dependência(s)<br>acoplamento <strong>" +
    m.acoplamento + "</strong> · instabilidade <strong>" +
    String(m.instabilidade).replace(".", ",") + "</strong><br>" +
    "profundidade até a folha: <strong>" + m.profundidade + "</strong> · anel " +
    m.anel + " da teia</p>";
  if (m.noCiclo) html += "<span class=\\"selo-ciclo\\">preso num ciclo</span>";
  if (m.orfao) html += "<span class=\\"selo-ciclo\\">órfão: nenhum fio</span>";
  if (m.folha) html += "<span class=\\"selo-ciclo\\">folha: não importa ninguém</span>";
  if (m.entrada) html += "<span class=\\"selo-ciclo\\">entrada: ninguém o importa</span>";
  html += lista("prende (importa)", importa);
  html += lista("é preso por (importado por)", importadoPor);
  if (m.externos.length) html += lista("externos", m.externos);
  document.getElementById("presa").innerHTML = html;
  desenhar();
  realcar(caminho);
}

function mostrarErro(mensagem) {
  document.getElementById("erro").textContent = mensagem || "";
}

function carregar(promessa) {
  mostrarErro("");
  promessa.then(function (resposta) {
    return resposta.json().then(function (dados) {
      if (!resposta.ok) throw new Error(dados.erro || ("HTTP " + resposta.status));
      relatorio = dados;
      escolhido = null;
      desenhar();
      if (relatorio.resumo.centro) escolher(relatorio.resumo.centro);
    });
  }).catch(function (e) { mostrarErro(e.message); });
}

document.getElementById("exemplo").addEventListener("click", function () {
  carregar(fetch("/api/demo"));
});
document.getElementById("tecer").addEventListener("click", function () {
  var caminho = document.getElementById("caminho").value.trim();
  if (!caminho) { mostrarErro("Escreva a pasta do projeto primeiro."); return; }
  carregar(fetch("/api/scan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ caminho: caminho })
  }));
});
document.getElementById("caminho").addEventListener("keydown", function (e) {
  if (e.key === "Enter") document.getElementById("tecer").click();
});
document.getElementById("destacar").addEventListener("change", function (e) {
  svg.classList.toggle("tremendo", e.target.checked);
});

carregar(fetch("/api/demo"));
</script>
</body>
</html>
`;

function responderJson(res: ServerResponse, status: number, dados: unknown): void {
  const corpo = JSON.stringify(dados);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(corpo),
  });
  res.end(corpo);
}

function lerCorpo(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const partes: Buffer[] = [];
    let tamanho = 0;
    req.on("data", (trecho: Buffer) => {
      tamanho += trecho.length;
      if (tamanho > MAX_CORPO) {
        reject(new Error("corpo grande demais"));
        req.destroy();
        return;
      }
      partes.push(trecho);
    });
    req.on("end", () => resolve(Buffer.concat(partes).toString("utf8")));
    req.on("error", reject);
  });
}

async function tratarScan(req: IncomingMessage, res: ServerResponse): Promise<void> {
  let corpo: string;
  try {
    corpo = await lerCorpo(req);
  } catch {
    responderJson(res, 400, { erro: "corpo da requisição grande demais ou ilegível" });
    return;
  }
  let dados: unknown;
  try {
    dados = JSON.parse(corpo);
  } catch {
    responderJson(res, 400, { erro: "JSON inválido" });
    return;
  }
  if (typeof dados !== "object" || dados === null) {
    responderJson(res, 400, { erro: "esperado um objeto JSON com caminho ou arquivos" });
    return;
  }
  const registro = dados as Record<string, unknown>;

  if (Array.isArray(registro.arquivos)) {
    if (registro.arquivos.length === 0 || registro.arquivos.length > 500) {
      responderJson(res, 400, { erro: "arquivos deve ter entre 1 e 500 itens" });
      return;
    }
    const arquivos: ArquivoFonte[] = [];
    for (const item of registro.arquivos) {
      if (
        typeof item !== "object" || item === null ||
        typeof (item as Record<string, unknown>).caminho !== "string" ||
        typeof (item as Record<string, unknown>).conteudo !== "string"
      ) {
        responderJson(res, 400, { erro: "cada arquivo precisa de caminho e conteudo (texto)" });
        return;
      }
      const arquivo = item as { caminho: string; conteudo: string };
      if (arquivo.conteudo.length > 512 * 1024) {
        responderJson(res, 400, { erro: `conteudo grande demais: ${arquivo.caminho}` });
        return;
      }
      arquivos.push(arquivo);
    }
    const relatorio = analisar(arquivos);
    if (relatorio.resumo.modulos === 0) {
      responderJson(res, 400, { erro: "nenhum arquivo-fonte reconhecido (.ts/.js/.py e afins)" });
      return;
    }
    responderJson(res, 200, relatorio);
    return;
  }

  if (typeof registro.caminho === "string" && registro.caminho.trim() !== "") {
    try {
      const coleta = coletarFontes(registro.caminho.trim());
      if (coleta.arquivos.length === 0) {
        responderJson(res, 400, {
          erro: "nenhum arquivo-fonte (.ts/.js/.py e afins) encontrado nessa pasta",
        });
        return;
      }
      responderJson(res, 200, analisar(coleta.arquivos, coleta.avisos));
    } catch (erro) {
      const mensagem = erro instanceof Error ? erro.message : String(erro);
      responderJson(res, 400, { erro: `não consegui ler a pasta: ${mensagem}` });
    }
    return;
  }

  responderJson(res, 400, { erro: "informe caminho (pasta local) ou arquivos (lista)" });
}

export function criarServidor(): Server {
  return createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const rota = url.pathname;
    const metodo = req.method ?? "GET";

    if (rota === "/") {
      if (metodo !== "GET") {
        responderJson(res, 405, { erro: "método não permitido: use GET" });
        return;
      }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(PAGINA);
      return;
    }
    if (rota === "/api/saude") {
      if (metodo !== "GET") {
        responderJson(res, 405, { erro: "método não permitido: use GET" });
        return;
      }
      responderJson(res, 200, { ok: true, servico: "ara441-teia", versao: "1.0.0" });
      return;
    }
    if (rota === "/api/demo") {
      if (metodo !== "GET") {
        responderJson(res, 405, { erro: "método não permitido: use GET" });
        return;
      }
      responderJson(res, 200, analisar(ARQUIVOS_EXEMPLO));
      return;
    }
    if (rota === "/api/scan") {
      if (metodo !== "POST") {
        responderJson(res, 405, { erro: "método não permitido: use POST" });
        return;
      }
      void tratarScan(req, res);
      return;
    }
    responderJson(res, 404, { erro: `rota não encontrada: ${rota}` });
  });
}

export function servir(porta: number = PORTA_PADRAO): Server {
  const servidor = criarServidor();
  servidor.listen(porta, "127.0.0.1", () => {
    console.log(`ARA 441 Teia tecendo em http://127.0.0.1:${porta} (só nesta máquina)`);
  });
  return servidor;
}
