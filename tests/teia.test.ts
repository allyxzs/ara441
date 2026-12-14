// Testes do núcleo do ARA 441 Teia (node --test, zero dependências).
import { test } from "node:test";
import assert from "node:assert/strict";
import { analisar, extrairImportacoes, resolver } from "../src/teia.ts";
import { ARQUIVOS_EXEMPLO } from "../src/exemplo.ts";
import { coletarFontes } from "../src/varredura.ts";

const rel = analisar(ARQUIVOS_EXEMPLO);

test("exemplo: valores-âncora do resumo", () => {
  assert.deepEqual(rel.resumo, {
    modulos: 13,
    fios: 21,
    importacoes: 24,
    chamadas: 22,
    externosDistintos: 3,
    externosOcorrencias: 3,
    naoResolvidos: 0,
    ciclos: 1,
    modulosEmCiclo: 2,
    orfaos: 1,
    folhas: 2,
    entradas: 1,
    densidade: 0.1346,
    acoplamentoMedio: 3.2308,
    profundidadeMaxima: 7,
    centro: "src/config.ts",
  });
});

test("exemplo: ciclo token ⇄ usuario, órfão, folhas e entrada", () => {
  assert.deepEqual(rel.ciclos, [["src/auth/token.ts", "src/dados/usuario.ts"]]);
  assert.deepEqual(
    rel.modulos.filter((m) => m.orfao).map((m) => m.caminho),
    ["src/legado/esquecido.ts"],
  );
  assert.deepEqual(
    rel.modulos.filter((m) => m.folha).map((m) => m.caminho),
    ["src/config.ts", "src/ui/tema.ts"],
  );
  assert.deepEqual(
    rel.modulos.filter((m) => m.entrada).map((m) => m.caminho),
    ["src/main.ts"],
  );
  const fiosCiclo = rel.fios.filter((f) => f.noCiclo);
  assert.equal(fiosCiclo.length, 2);
});

test("exemplo: centro, mais acoplado e instabilidade", () => {
  assert.deepEqual(rel.centrais[0], {
    caminho: "src/config.ts",
    dependentes: 4,
    acoplamento: 4,
  });
  assert.deepEqual(rel.maisAcoplados[0], {
    caminho: "src/ui/pagina.ts",
    acoplamento: 6,
    instabilidade: 0.6667,
  });
  const config = rel.modulos.find((m) => m.caminho === "src/config.ts");
  assert.equal(config?.instabilidade, 0);
  assert.equal(config?.anel, 0);
  assert.equal(config?.x, 0.5);
  assert.equal(config?.y, 0.5);
  const main = rel.modulos.find((m) => m.caminho === "src/main.ts");
  assert.equal(main?.profundidade, 7);
  assert.equal(main?.instabilidade, 1);
});

test("exemplo: externos e chamadas por fio", () => {
  assert.deepEqual(
    rel.externos.map((e) => e.nome),
    ["node:fs", "react", "zod"],
  );
  const fio = rel.fios.find(
    (f) => f.de === "src/ui/pagina.ts" && f.para === "src/util/formatar.ts",
  );
  assert.equal(fio?.importacoes, 1);
  assert.equal(fio?.chamadas, 2);
});

test("exemplo embutido é idêntico à pasta exemplo/", () => {
  const raiz = new URL("../exemplo/", import.meta.url).pathname;
  const coleta = coletarFontes(raiz);
  assert.equal(coleta.arquivos.length, ARQUIVOS_EXEMPLO.length);
  const esperado = [...ARQUIVOS_EXEMPLO].sort((a, b) =>
    a.caminho.localeCompare(b.caminho),
  );
  assert.deepEqual(coleta.arquivos, esperado);
  assert.deepEqual(analisar(coleta.arquivos).resumo, rel.resumo);
});

test("extrai import, export-from, require, dinâmico e efeito colateral", () => {
  const conteudo = [
    `import padrao, { a, b as c, type D } from "./mod.ts";`,
    `import * as ns from "./outro.ts";`,
    `import "./efeito.ts";`,
    `export { a } from "./reexporta.ts";`,
    `const x = require("./legado.cjs");`,
    `const y = await import("./preguicoso.ts");`,
    `// import { fantasma } from "./comentado.ts";`,
    `/* import { outro } from "./bloco.ts"; */`,
  ].join("\n");
  const imps = extrairImportacoes("src/a.ts", conteudo);
  assert.deepEqual(
    imps.map((i) => i.especificador).sort(),
    ["./efeito.ts", "./legado.cjs", "./mod.ts", "./outro.ts", "./preguicoso.ts", "./reexporta.ts"],
  );
  const doMod = imps.find((i) => i.especificador === "./mod.ts");
  assert.deepEqual([...(doMod?.nomesLocais ?? [])].sort(), ["a", "c", "padrao"]);
  const doNs = imps.find((i) => i.especificador === "./outro.ts");
  assert.deepEqual(doNs?.nomesLocais, ["ns"]);
});

test("extrai imports de Python: absoluto, relativo e submódulo", () => {
  const conteudo = [
    "import os",
    "import pacote.modulo as pm",
    "from .irmao import funcao, outra as apelido",
    "from ..tio import primo",
    "from . import sobrinho",
    "from collections import OrderedDict",
    "# from .fantasma import nada",
  ].join("\n");
  const imps = extrairImportacoes("pacote/a.py", conteudo);
  assert.deepEqual(
    imps.map((i) => i.especificador).sort(),
    ["..tio", ".irmao", ".sobrinho", "collections", "os", "pacote/modulo"],
  );
  const irmao = imps.find((i) => i.especificador === ".irmao");
  assert.deepEqual(irmao?.nomesLocais, ["funcao", "apelido"]);
});

test("resolve relativo sem extensão, index, .js→.ts e externo com escopo", () => {
  const conhecidos = new Set([
    "src/a.ts", "src/b.ts", "src/pasta/index.ts", "src/c.tsx",
  ]);
  assert.deepEqual(resolver("src/a.ts", "./b", conhecidos), { interno: "src/b.ts" });
  assert.deepEqual(resolver("src/a.ts", "./pasta", conhecidos), {
    interno: "src/pasta/index.ts",
  });
  assert.deepEqual(resolver("src/a.ts", "./c.js", conhecidos), { interno: "src/c.tsx" });
  assert.deepEqual(resolver("src/a.ts", "@escopo/pacote/sub", conhecidos), {
    externo: "@escopo/pacote",
  });
  assert.deepEqual(resolver("src/a.ts", "node:path", conhecidos), {
    externo: "node:path",
  });
  assert.equal(resolver("src/a.ts", "./sumiu.ts", conhecidos), null);
  assert.equal(resolver("src/a.ts", "../../fora.ts", conhecidos), null);
});

test("resolve Python relativo e absoluto por sufixo", () => {
  const conhecidos = new Set([
    "app/main.py", "app/util.py", "app/sub/__init__.py", "lib/coisa.py",
  ]);
  assert.deepEqual(resolver("app/main.py", ".util", conhecidos), {
    interno: "app/util.py",
  });
  assert.deepEqual(resolver("app/main.py", ".sub", conhecidos), {
    interno: "app/sub/__init__.py",
  });
  assert.deepEqual(resolver("app/main.py", "lib/coisa", conhecidos), {
    interno: "lib/coisa.py",
  });
  assert.deepEqual(resolver("app/main.py", "os", conhecidos), { externo: "os" });
  assert.equal(resolver("app/main.py", ".sumiu", conhecidos), null);
});

test("ciclo de três, autoimportação e não resolvido", () => {
  const relatorio = analisar([
    { caminho: "a.ts", conteudo: `import "./b.ts"; import "./sumiu.ts";` },
    { caminho: "b.ts", conteudo: `import "./c.ts";` },
    { caminho: "c.ts", conteudo: `import "./a.ts";` },
    { caminho: "d.ts", conteudo: `import "./d.ts";` },
  ]);
  assert.deepEqual(relatorio.ciclos, [["a.ts", "b.ts", "c.ts"], ["d.ts"]]);
  assert.equal(relatorio.resumo.modulosEmCiclo, 4);
  assert.deepEqual(relatorio.naoResolvidos, [
    { de: "a.ts", especificador: "./sumiu.ts" },
  ]);
  // Profundidade não infla com ciclo: o SCC inteiro é uma folha do DAG.
  assert.equal(relatorio.resumo.profundidadeMaxima, 0);
});

test("chamadas contam nome importado e namespace, não a linha do import", () => {
  const relatorio = analisar([
    {
      caminho: "a.ts",
      conteudo: [
        `import { foo } from "./b.ts";`,
        `import * as ns from "./c.ts";`,
        "foo(); foo(1); ns.bar();",
        "// foo(); comentário não conta",
      ].join("\n"),
    },
    { caminho: "b.ts", conteudo: "export function foo() {}" },
    { caminho: "c.ts", conteudo: "export function bar() {}" },
  ]);
  assert.equal(relatorio.resumo.chamadas, 3);
});

test("vazio e arquivos não-fonte são ignorados", () => {
  const vazio = analisar([]);
  assert.equal(vazio.resumo.modulos, 0);
  assert.equal(vazio.resumo.centro, null);
  const soTexto = analisar([{ caminho: "LEIA.md", conteudo: "# oi" }]);
  assert.equal(soTexto.resumo.modulos, 0);
});

test("posições dentro da teia e determinísticas", () => {
  for (const modulo of rel.modulos) {
    assert.ok(modulo.x >= 0 && modulo.x <= 1, modulo.caminho);
    assert.ok(modulo.y >= 0 && modulo.y <= 1, modulo.caminho);
  }
  assert.deepEqual(analisar(ARQUIVOS_EXEMPLO), rel);
});
