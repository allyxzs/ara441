// exemplo.ts — a "Loja", projeto fictício embutido do ARA 441 Teia.
// Idêntico, arquivo a arquivo, à pasta exemplo/ deste repositório
// (os testes conferem). Valores-âncora no README.

import type { ArquivoFonte } from "./teia.ts";

export const ARQUIVOS_EXEMPLO: ArquivoFonte[] = [
  {
    caminho: "src/main.ts",
    conteudo: `import { iniciar } from "./app.ts";
import { lerConfig } from "./config.ts";

lerConfig();
iniciar();
`,
  },
  {
    caminho: "src/app.ts",
    conteudo: `import { rota } from "./router.ts";
import { sessaoAtual } from "./auth/sessao.ts";
import { pagina } from "./ui/pagina.ts";

export function iniciar(): string {
  sessaoAtual();
  return rota() + pagina();
}
`,
  },
  {
    caminho: "src/router.ts",
    conteudo: `import { pagina } from "./ui/pagina.ts";
import { menu } from "./ui/menu.ts";

export function rota(): string {
  return menu() + pagina();
}
`,
  },
  {
    caminho: "src/config.ts",
    conteudo: `export const config = { moeda: "BRL", loja: "Loja da Esquina" };

export function lerConfig(): typeof config {
  return config;
}
`,
  },
  {
    caminho: "src/auth/sessao.ts",
    conteudo: `import { validarToken } from "./token.ts";
import { buscarUsuario } from "../dados/usuario.ts";

export function sessaoAtual(): string {
  validarToken("abc");
  return buscarUsuario(1);
}
`,
  },
  {
    caminho: "src/auth/token.ts",
    conteudo: `import { lerConfig } from "../config.ts";
import { buscarUsuario } from "../dados/usuario.ts";

export function validarToken(token: string): boolean {
  lerConfig();
  return token.length > 0 && buscarUsuario(1) !== "";
}
`,
  },
  {
    caminho: "src/dados/usuario.ts",
    conteudo: `import { z } from "zod";
import { validarToken } from "../auth/token.ts";
import { consultarBanco } from "./banco.ts";

const esquema = z.object({ nome: z.string() });

export function buscarUsuario(id: number): string {
  validarToken("xyz");
  const linha = consultarBanco("select nome from usuarios where id = " + id);
  return esquema.parse({ nome: linha }).nome;
}
`,
  },
  {
    caminho: "src/dados/banco.ts",
    conteudo: `import { readFileSync } from "node:fs";
import { lerConfig } from "../config.ts";

export function consultarBanco(sql: string): string {
  lerConfig();
  void sql;
  return readFileSync("banco.txt", "utf8");
}
`,
  },
  {
    caminho: "src/ui/pagina.ts",
    conteudo: `import React from "react";
import { menu } from "./menu.ts";
import { temaAtual } from "./tema.ts";
import { sessaoAtual } from "../auth/sessao.ts";
import { formatarMoeda } from "../util/formatar.ts";

export function pagina(): string {
  void React;
  sessaoAtual();
  temaAtual();
  return menu() + formatarMoeda(10) + formatarMoeda(25);
}
`,
  },
  {
    caminho: "src/ui/menu.ts",
    conteudo: `import { temaAtual } from "./tema.ts";
import { formatarMoeda } from "../util/formatar.ts";

export function menu(): string {
  return temaAtual() + " " + formatarMoeda(0);
}
`,
  },
  {
    caminho: "src/ui/tema.ts",
    conteudo: `export const paleta = { fundo: "#1a1512", fio: "#d8cfc0" };

export function temaAtual(): string {
  return paleta.fio;
}
`,
  },
  {
    caminho: "src/util/formatar.ts",
    conteudo: `import { lerConfig } from "../config.ts";

export function formatarMoeda(valor: number): string {
  return lerConfig().moeda + " " + valor.toFixed(2);
}
`,
  },
  {
    caminho: "src/legado/esquecido.ts",
    conteudo: `export function esquecido(): number {
  return 42;
}
`,
  },
];
