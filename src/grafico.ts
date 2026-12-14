// grafico.ts — SVG determinístico do ARA 441 Teia (assets/grafico.svg).
// A teia do exemplo desenhada pelo próprio código: fios radiais e
// concêntricos de fundo, um fio por import, gotas de orvalho nos
// módulos e o ciclo tremendo em âmbar. Byte a byte reproduzível:
// `bin/ara441 grafico > assets/grafico.svg`.

import { analisar } from "./teia.ts";
import type { Relatorio } from "./teia.ts";
import { ARQUIVOS_EXEMPLO } from "./exemplo.ts";

function escapar(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function num(valor: number): string {
  return valor.toFixed(1);
}

// Aranha desenhada à mão (traços simples, sem simetria perfeita de
// propósito): abdômen, cefalotórax, oito patas dobradas e o fio de
// descida. cx/cy = centro do corpo; escala em px.
export function aranhaSvg(cx: number, cy: number, escala: number, cor: string): string {
  const patas: string[] = [];
  const dobras: [number, number, number, number][] = [
    // [dx junta, dy junta, dx pé, dy pé] em unidades de escala
    [-1.5, -1.1, -2.6, -0.4],
    [-1.7, -0.4, -2.9, 0.5],
    [-1.6, 0.4, -2.7, 1.4],
    [-1.2, 1.0, -2.0, 2.2],
    [1.5, -1.2, 2.7, -0.5],
    [1.8, -0.4, 3.0, 0.4],
    [1.6, 0.4, 2.8, 1.3],
    [1.2, 1.0, 2.1, 2.1],
  ];
  for (const [jx, jy, px, py] of dobras) {
    patas.push(
      `<path d="M ${num(cx)} ${num(cy)} L ${num(cx + jx * escala)} ${num(cy + jy * escala)} L ${num(cx + px * escala)} ${num(cy + py * escala)}" fill="none" stroke="${cor}" stroke-width="2.2" stroke-linecap="round"/>`,
    );
  }
  return [
    `<line x1="${num(cx)}" y1="0" x2="${num(cx)}" y2="${num(cy - escala * 1.1)}" stroke="${cor}" stroke-width="1" opacity="0.55"/>`,
    ...patas,
    `<ellipse cx="${num(cx)}" cy="${num(cy + escala * 0.75)}" rx="${num(escala * 0.85)}" ry="${num(escala * 1.05)}" fill="#241b14" stroke="${cor}" stroke-width="1.6"/>`,
    `<path d="M ${num(cx - escala * 0.5)} ${num(cy + escala * 0.55)} Q ${num(cx)} ${num(cy + escala * 0.95)} ${num(cx + escala * 0.5)} ${num(cy + escala * 0.55)}" fill="none" stroke="#c98a3d" stroke-width="1.6"/>`,
    `<circle cx="${num(cx)}" cy="${num(cy - escala * 0.45)}" r="${num(escala * 0.52)}" fill="#2e2118" stroke="${cor}" stroke-width="1.6"/>`,
    `<circle cx="${num(cx - escala * 0.18)}" cy="${num(cy - escala * 0.55)}" r="1.8" fill="#e8dcc4"/>`,
    `<circle cx="${num(cx + escala * 0.18)}" cy="${num(cy - escala * 0.55)}" r="1.8" fill="#e8dcc4"/>`,
  ].join("\n  ");
}

export function gerarGrafico(relatorio?: Relatorio): string {
  const rel = relatorio ?? analisar(ARQUIVOS_EXEMPLO);
  const L = 820;
  const A = 460;
  // Área da teia: centro deslocado para a direita, título à esquerda.
  const cx = 520;
  const cy = 238;
  const raioMax = 196;
  const px = (x: number): number => cx + (x - 0.5) * 2 * raioMax;
  const py = (y: number): number => cy + (y - 0.5) * 2 * raioMax;
  const porCaminho = new Map(rel.modulos.map((m) => [m.caminho, m]));

  const partes: string[] = [];
  partes.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}" role="img" aria-label="Teia de imports do exemplo do ARA 441">`,
  );
  partes.push(`<rect width="${L}" height="${A}" fill="#171210"/>`);
  // Parede do porão: tijolos apagados.
  for (let linha = 0; linha < 8; linha++) {
    const y = linha * 60;
    partes.push(`<line x1="0" y1="${y}" x2="${L}" y2="${y}" stroke="#211a15" stroke-width="2"/>`);
    const desloc = linha % 2 === 0 ? 0 : 70;
    for (let x = desloc; x < L; x += 140) {
      partes.push(`<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 60}" stroke="#211a15" stroke-width="2"/>`);
    }
  }
  // Fios de fundo da teia: radiais + concêntricos com leve barriga.
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + 0.26;
    partes.push(
      `<line x1="${cx}" y1="${cy}" x2="${num(cx + Math.cos(ang) * (raioMax + 26))}" y2="${num(cy + Math.sin(ang) * (raioMax + 26))}" stroke="#4a3f33" stroke-width="1" opacity="0.6"/>`,
    );
  }
  for (const fracao of [0.3, 0.55, 0.8, 1.05]) {
    const r = raioMax * fracao;
    const pontos: string[] = [];
    for (let i = 0; i <= 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + 0.26;
      const barriga = i % 2 === 0 ? 1 : 0.93;
      pontos.push(`${i === 0 ? "M" : "L"} ${num(cx + Math.cos(ang) * r * barriga)} ${num(cy + Math.sin(ang) * r * barriga)}`);
    }
    partes.push(`<path d="${pontos.join(" ")} Z" fill="none" stroke="#4a3f33" stroke-width="1" opacity="0.55"/>`);
  }
  // Fios de import.
  for (const fio of rel.fios) {
    const de = porCaminho.get(fio.de);
    const para = porCaminho.get(fio.para);
    if (!de || !para) continue;
    if (fio.de === fio.para) {
      partes.push(
        `<circle cx="${num(px(de.x) + 13)}" cy="${num(py(de.y) - 13)}" r="9" fill="none" stroke="#e0a458" stroke-width="2"/>`,
      );
      continue;
    }
    const cor = fio.noCiclo ? "#e0a458" : "#b9a888";
    const largura = fio.noCiclo ? 2.6 : 1.3;
    const traco = fio.noCiclo ? ` stroke-dasharray="5 3"` : "";
    partes.push(
      `<line x1="${num(px(de.x))}" y1="${num(py(de.y))}" x2="${num(px(para.x))}" y2="${num(py(para.y))}" stroke="${cor}" stroke-width="${largura}" opacity="0.85"${traco}/>`,
    );
  }
  // Gotas de orvalho (módulos): tamanho pelo acoplamento.
  for (const modulo of rel.modulos) {
    const x = px(modulo.x);
    const y = py(modulo.y);
    const r = 6 + modulo.acoplamento * 1.5;
    const cor = modulo.noCiclo ? "#e0a458" : modulo.orfao ? "#6e6255" : "#cfe3e0";
    partes.push(
      `<circle cx="${num(x)}" cy="${num(y)}" r="${num(r)}" fill="${cor}" fill-opacity="0.28" stroke="${cor}" stroke-width="1.8"/>`,
    );
    partes.push(
      `<circle cx="${num(x - r * 0.32)}" cy="${num(y - r * 0.36)}" r="${num(Math.max(1.6, r * 0.2))}" fill="#f4efe2" opacity="0.85"/>`,
    );
    const dist = Math.hypot(x - cx, y - cy);
    const ux = dist === 0 ? 0 : (x - cx) / dist;
    const uy = dist === 0 ? -1 : (y - cy) / dist;
    const ancora = ux < -0.3 ? "end" : ux > 0.3 ? "start" : "middle";
    const dx = ux * (r + 6);
    const dy = uy * (r + 6) + 4;
    partes.push(
      `<text x="${num(x + dx)}" y="${num(y + dy)}" text-anchor="${ancora}" font-family="Georgia, 'Times New Roman', serif" font-size="13" fill="#e8dcc4">${escapar(modulo.nome)}</text>`,
    );
  }
  // Aranha pendurada no canto superior esquerdo da teia.
  partes.push(`  ${aranhaSvg(300, 74, 13, "#8a7a63")}`);

  // Título e números (valores reais do relatório).
  const r = rel.resumo;
  partes.push(
    `<text x="36" y="66" font-family="Georgia, 'Times New Roman', serif" font-size="34" fill="#e8dcc4">ARA 441 · Teia</text>`,
  );
  partes.push(
    `<text x="36" y="94" font-family="Georgia, 'Times New Roman', serif" font-size="15" font-style="italic" fill="#b9a888">Quem puxa um fio, sente a teia inteira.</text>`,
  );
  const linhas = [
    `${r.modulos} módulos · ${r.fios} fios de import`,
    `${r.chamadas} chamadas aos nomes importados`,
    `${r.ciclos} ciclo: ${rel.ciclos.map((c) => c.map((m) => porCaminho.get(m)?.nome ?? m).join(" ⇄ ")).join("; ")}`,
    `centro: ${r.centro ? (porCaminho.get(r.centro)?.nome ?? r.centro) : "—"} (${rel.centrais[0]?.dependentes ?? 0} dependentes)`,
    `${r.orfaos} órfão · ${r.folhas} folhas · ${r.entradas} entrada`,
    `profundidade máxima ${r.profundidadeMaxima} · densidade ${String(r.densidade).replace(".", ",")}`,
    `${r.externosDistintos} externos: ${rel.externos.map((e) => e.nome).join(", ")}`,
  ];
  linhas.forEach((linha, i) => {
    partes.push(
      `<text x="36" y="${140 + i * 27}" font-family="'Courier New', monospace" font-size="14.5" fill="#d8cfc0">${escapar(linha)}</text>`,
    );
  });
  partes.push(
    `<text x="36" y="428" font-family="Georgia, 'Times New Roman', serif" font-size="13" font-style="italic" fill="#8a7a63">fio âmbar tracejado = ciclo · gota maior = mais acoplado · análise 100% local</text>`,
  );
  partes.push(`</svg>`);
  return partes.join("\n") + "\n";
}
