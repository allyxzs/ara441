// varredura.ts — coleta local de arquivos-fonte do ARA 441 Teia.
// Recursiva, sem seguir links simbólicos, com tetos honestos.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { EXTENSOES, extensaoDe } from "./teia.ts";
import type { ArquivoFonte } from "./teia.ts";

export const PASTAS_IGNORADAS = new Set([
  "node_modules", ".git", "dist", "build", "coverage", ".next",
  "out", "vendor", "__pycache__", ".venv", "venv", ".turbo", ".cache",
]);

export const MAX_ARQUIVOS = 5000;
export const MAX_BYTES_ARQUIVO = 512 * 1024;

export type Coleta = {
  arquivos: ArquivoFonte[];
  avisos: string[];
};

export function coletarFontes(raiz: string): Coleta {
  const info = statSync(raiz); // lança se não existir — quem chama trata
  if (!info.isDirectory()) {
    throw new Error(`não é uma pasta: ${raiz}`);
  }
  const arquivos: ArquivoFonte[] = [];
  const avisos: string[] = [];
  let truncou = false;

  function andar(pasta: string): void {
    if (truncou) return;
    let entradas;
    try {
      entradas = readdirSync(pasta, { withFileTypes: true });
    } catch {
      avisos.push(`pasta ilegível, pulada: ${relative(raiz, pasta) || "."}`);
      return;
    }
    entradas.sort((a, b) => a.name.localeCompare(b.name));
    for (const entrada of entradas) {
      if (truncou) return;
      if (entrada.isSymbolicLink()) continue;
      const caminho = join(pasta, entrada.name);
      if (entrada.isDirectory()) {
        if (!PASTAS_IGNORADAS.has(entrada.name)) andar(caminho);
      } else if (entrada.isFile() && EXTENSOES.includes(extensaoDe(entrada.name))) {
        if (arquivos.length >= MAX_ARQUIVOS) {
          truncou = true;
          avisos.push(`teto de ${MAX_ARQUIVOS} arquivos atingido; o resto ficou fora da teia`);
          return;
        }
        let tamanho = 0;
        try {
          tamanho = statSync(caminho).size;
        } catch {
          avisos.push(`arquivo ilegível, pulado: ${relative(raiz, caminho)}`);
          continue;
        }
        if (tamanho > MAX_BYTES_ARQUIVO) {
          avisos.push(
            `arquivo grande demais (${tamanho} bytes), pulado: ${relative(raiz, caminho)}`,
          );
          continue;
        }
        try {
          arquivos.push({
            caminho: relative(raiz, caminho).split(sep).join("/"),
            conteudo: readFileSync(caminho, "utf8"),
          });
        } catch {
          avisos.push(`arquivo ilegível, pulado: ${relative(raiz, caminho)}`);
        }
      }
    }
  }

  andar(raiz);
  arquivos.sort((a, b) => a.caminho.localeCompare(b.caminho));
  return { arquivos, avisos };
}
