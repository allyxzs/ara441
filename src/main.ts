// main.ts — CLI do ARA 441 Teia.
//
//   bin/ara441 demo            tece a teia do exemplo embutido
//   bin/ara441 scan <pasta>    tece a teia de um projeto local
//   bin/ara441 serve [porta]   interface web em 127.0.0.1:4410
//   bin/ara441 grafico         imprime o SVG determinístico
//   bin/ara441 help            esta ajuda
//
// Tudo local: nenhum arquivo sai da máquina.

import { analisar } from "./teia.ts";
import type { Relatorio } from "./teia.ts";
import { ARQUIVOS_EXEMPLO } from "./exemplo.ts";
import { coletarFontes } from "./varredura.ts";
import { gerarGrafico } from "./grafico.ts";
import { servir, PORTA_PADRAO } from "./servidor.ts";

const VERSAO = "1.0.0";

const AJUDA = `ARA 441 · Teia ${VERSAO}
Quem puxa um fio, sente a teia inteira.

Grafo de imports/chamadas entre módulos, 100% local, em TypeScript
(Node 22+, zero dependências): lê o texto dos arquivos (.ts/.tsx/
.js/.jsx/.mjs/.cjs/.py e afins), resolve os imports relativos e
aponta ciclos, acoplamento (fan-in/fan-out), módulos centrais,
órfãos, folhas, entradas, profundidade e externos.
Nada é enviado a serviço nenhum — a análise roda só nesta máquina.

Uso:
  bin/ara441 demo              teia do projeto de exemplo embutido
  bin/ara441 demo --json       o mesmo, em JSON
  bin/ara441 scan <pasta>      teia do projeto na pasta (recursivo)
  bin/ara441 scan <pasta> --json
                               o mesmo, em JSON
  bin/ara441 serve [porta]     interface web em http://127.0.0.1:${PORTA_PADRAO}
  bin/ara441 grafico           imprime assets/grafico.svg (determinístico)
  bin/ara441 help              esta ajuda
  bin/ara441 --version         versão

Códigos de saída do scan: 0 sem ciclos, 1 com ciclos,
2 uso incorreto ou pasta ilegível/sem fontes.
`;

function numero(valor: number): string {
  return String(valor).replace(".", ",");
}

export function formatarRelatorio(relatorio: Relatorio, titulo: string): string {
  const linhas: string[] = [];
  linhas.push(titulo);
  linhas.push("=".repeat(titulo.length));
  const r = relatorio.resumo;
  linhas.push(
    `Módulos: ${r.modulos} · fios de import: ${r.fios} · ` +
      `importações: ${r.importacoes} · chamadas: ${r.chamadas}`,
  );
  linhas.push(
    `Externos: ${r.externosDistintos} distinto(s) em ${r.externosOcorrencias} importação(ões)` +
      (relatorio.externos.length
        ? ` (${relatorio.externos.map((e) => e.nome).join(", ")})`
        : ""),
  );
  linhas.push(
    `Densidade: ${numero(r.densidade)} · acoplamento médio: ${numero(r.acoplamentoMedio)} · ` +
      `profundidade máxima: ${r.profundidadeMaxima}`,
  );
  linhas.push("");
  if (r.centro) {
    const central = relatorio.centrais[0];
    linhas.push(
      `Centro da teia: ${r.centro} (${central?.dependentes ?? 0} dependente(s), ` +
        `acoplamento ${central?.acoplamento ?? 0})`,
    );
  }
  linhas.push("Módulos centrais (mais dependentes):");
  for (const central of relatorio.centrais) {
    linhas.push(
      `  ${central.caminho} — ${central.dependentes} dependente(s), acoplamento ${central.acoplamento}`,
    );
  }
  linhas.push("");
  linhas.push("Mais acoplados:");
  for (const acoplado of relatorio.maisAcoplados) {
    linhas.push(
      `  ${acoplado.caminho} — acoplamento ${acoplado.acoplamento}, ` +
        `instabilidade ${numero(acoplado.instabilidade)}`,
    );
  }
  linhas.push("");
  if (relatorio.fios.length > 0) {
    linhas.push("Fios (quem importa quem):");
    for (const fio of relatorio.fios) {
      const marca = fio.noCiclo ? " [ciclo]" : "";
      linhas.push(
        `  ${fio.de} → ${fio.para} (${fio.importacoes} import(s), ${fio.chamadas} chamada(s))${marca}`,
      );
    }
    linhas.push("");
  }
  linhas.push("O que treme na teia:");
  let tremores = 0;
  for (const ciclo of relatorio.ciclos) {
    linhas.push(`  [ciclo] ${ciclo.join(" ⇄ ")}`);
    tremores++;
  }
  for (const modulo of relatorio.modulos) {
    if (modulo.orfao) {
      linhas.push(`  [órfão] ${modulo.caminho} — nenhum fio de entrada nem de saída`);
      tremores++;
    }
  }
  for (const naoResolvido of relatorio.naoResolvidos) {
    linhas.push(
      `  [não resolvido] ${naoResolvido.de} importa "${naoResolvido.especificador}", que não aponta para arquivo conhecido`,
    );
    tremores++;
  }
  for (const aviso of relatorio.avisos) {
    linhas.push(`  [aviso] ${aviso}`);
    tremores++;
  }
  if (tremores === 0) linhas.push("  A teia está quieta: nenhum ciclo, órfão ou fio solto.");
  const folhas = relatorio.modulos.filter((m) => m.folha).map((m) => m.caminho);
  const entradas = relatorio.modulos.filter((m) => m.entrada).map((m) => m.caminho);
  linhas.push("");
  linhas.push(`Folhas (não importam ninguém da teia): ${folhas.join(", ") || "nenhuma"}`);
  linhas.push(`Entradas (ninguém as importa): ${entradas.join(", ") || "nenhuma"}`);
  return linhas.join("\n") + "\n";
}

function principal(argv: string[]): number {
  const [comando, ...resto] = argv;
  if (
    comando === undefined ||
    comando === "help" ||
    comando === "--help" ||
    comando === "-h"
  ) {
    process.stdout.write(AJUDA);
    return 0;
  }
  if (comando === "--version" || comando === "-V" || comando === "version") {
    console.log(VERSAO);
    return 0;
  }
  if (comando === "demo") {
    const relatorio = analisar(ARQUIVOS_EXEMPLO);
    if (resto.includes("--json")) {
      console.log(JSON.stringify(relatorio, null, 2));
    } else {
      process.stdout.write(
        formatarRelatorio(relatorio, "ARA 441 · Teia — exemplo embutido (a Loja)"),
      );
    }
    return 0;
  }
  if (comando === "scan") {
    const pasta = resto.find((arg) => !arg.startsWith("--"));
    if (!pasta) {
      console.error("uso: bin/ara441 scan <pasta> [--json]");
      return 2;
    }
    let coleta;
    try {
      coleta = coletarFontes(pasta);
    } catch (erro) {
      const mensagem = erro instanceof Error ? erro.message : String(erro);
      console.error(`não consegui ler a pasta: ${mensagem}`);
      return 2;
    }
    if (coleta.arquivos.length === 0) {
      console.error("nenhum arquivo-fonte (.ts/.js/.py e afins) encontrado nessa pasta");
      return 2;
    }
    const relatorio = analisar(coleta.arquivos, coleta.avisos);
    if (resto.includes("--json")) {
      console.log(JSON.stringify(relatorio, null, 2));
    } else {
      process.stdout.write(formatarRelatorio(relatorio, `ARA 441 · Teia — ${pasta}`));
    }
    return relatorio.resumo.ciclos > 0 ? 1 : 0;
  }
  if (comando === "serve") {
    const porta = resto[0] ? Number(resto[0]) : PORTA_PADRAO;
    if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
      console.error(`porta inválida: ${resto[0]}`);
      return 2;
    }
    servir(porta);
    return 0;
  }
  if (comando === "grafico") {
    process.stdout.write(gerarGrafico());
    return 0;
  }
  console.error(`comando desconhecido: ${comando}\n`);
  process.stderr.write(AJUDA);
  return 2;
}

const executadoDireto =
  process.argv[1] !== undefined &&
  import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (executadoDireto) {
  process.exitCode = principal(process.argv.slice(2));
}
