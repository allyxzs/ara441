// teia.ts — núcleo do ARA 441 Teia.
//
// Grafo de imports/chamadas entre módulos, 100% local e textual:
// lê o texto dos arquivos, extrai importações (JS/TS e Python),
// resolve os caminhos relativos, monta a teia e aponta ciclos
// (componentes fortemente conexos), acoplamento, módulos centrais,
// órfãos, folhas, entradas e profundidade. Sem rede, sem AST
// completo: é heurística textual honesta (ver README).

export type ArquivoFonte = {
  caminho: string;
  conteudo: string;
};

export type ImportacaoBruta = {
  especificador: string;
  nomesLocais: string[];
  tipo: "import" | "export" | "require" | "dinamico" | "python";
};

export type Modulo = {
  caminho: string;
  nome: string;
  pasta: string;
  linguagem: string;
  dependentes: number; // fan-in: quantos módulos importam este
  dependencias: number; // fan-out: quantos módulos este importa
  acoplamento: number; // dependentes + dependencias
  instabilidade: number; // dependencias / acoplamento (0 estável, 1 instável)
  profundidade: number; // caminho mais longo até uma folha (sobre o DAG dos SCCs)
  anel: number; // distância (não dirigida) até o módulo central
  x: number; // posição na teia, 0..1
  y: number;
  noCiclo: boolean;
  orfao: boolean;
  folha: boolean;
  entrada: boolean;
  externos: string[];
};

export type Fio = {
  de: string;
  para: string;
  importacoes: number; // ocorrências de import deste par
  chamadas: number; // chamadas textuais aos nomes importados
  noCiclo: boolean;
};

export type Relatorio = {
  resumo: {
    modulos: number;
    fios: number;
    importacoes: number;
    chamadas: number;
    externosDistintos: number;
    externosOcorrencias: number;
    naoResolvidos: number;
    ciclos: number;
    modulosEmCiclo: number;
    orfaos: number;
    folhas: number;
    entradas: number;
    densidade: number;
    acoplamentoMedio: number;
    profundidadeMaxima: number;
    centro: string | null;
  };
  modulos: Modulo[];
  fios: Fio[];
  ciclos: string[][];
  centrais: { caminho: string; dependentes: number; acoplamento: number }[];
  maisAcoplados: { caminho: string; acoplamento: number; instabilidade: number }[];
  externos: { nome: string; usadoPor: string[] }[];
  naoResolvidos: { de: string; especificador: string }[];
  avisos: string[];
};

export const EXTENSOES = [
  ".ts", ".tsx", ".mts", ".cts",
  ".js", ".jsx", ".mjs", ".cjs",
  ".py",
];

function arredondar(valor: number): number {
  return Math.round(valor * 10000) / 10000;
}

export function normalizarCaminho(caminho: string): string {
  let c = caminho.replace(/\\/g, "/");
  while (c.startsWith("./")) c = c.slice(2);
  return c.replace(/\/{2,}/g, "/");
}

export function extensaoDe(caminho: string): string {
  const base = caminho.split("/").pop() ?? "";
  const ponto = base.lastIndexOf(".");
  return ponto > 0 ? base.slice(ponto).toLowerCase() : "";
}

export function linguagemDe(caminho: string): string {
  const ext = extensaoDe(caminho);
  if (ext === ".py") return "Python";
  if (ext.startsWith(".ts") || ext === ".mts" || ext === ".cts" || ext === ".tsx") {
    return "TypeScript";
  }
  return "JavaScript";
}

function nomeCurto(caminho: string): string {
  const partes = caminho.split("/");
  const base = partes[partes.length - 1] ?? caminho;
  const semExt = base.slice(0, base.length - extensaoDe(base).length);
  if ((semExt === "index" || semExt === "__init__") && partes.length > 1) {
    return partes[partes.length - 2] ?? semExt;
  }
  return semExt;
}

// Remove comentários de bloco e de linha (heurística: não entende
// strings; um "//" dentro de string pode cortar o resto da linha —
// limitação documentada, rara em linhas de import).
function semComentarios(conteudo: string, python: boolean): string {
  let texto = conteudo;
  if (!python) {
    texto = texto.replace(/\/\*[\s\S]*?\*\//g, " ");
    texto = texto
      .split("\n")
      .map((linha) => {
        const idx = linha.indexOf("//");
        return idx >= 0 ? linha.slice(0, idx) : linha;
      })
      .join("\n");
  } else {
    texto = texto
      .split("\n")
      .map((linha) => {
        const idx = linha.indexOf("#");
        return idx >= 0 ? linha.slice(0, idx) : linha;
      })
      .join("\n");
  }
  return texto;
}

function nomesDaClausula(clausula: string): string[] {
  const nomes: string[] = [];
  let resto = clausula.trim();
  const chaves = resto.match(/\{([\s\S]*)\}/);
  if (chaves) {
    for (const parte of (chaves[1] ?? "").split(",")) {
      const limpo = parte.trim();
      if (!limpo) continue;
      // Import só de tipo ({ type D }) não gera chamada em runtime.
      if (/^type\s+(?!as\b)/.test(limpo)) continue;
      const alias = limpo.split(/\s+as\s+/);
      const local = (alias[alias.length - 1] ?? "").trim();
      if (/^[A-Za-z_$][\w$]*$/.test(local)) nomes.push(local);
    }
    resto = resto.replace(/\{[\s\S]*\}/, " ");
  }
  const estrela = resto.match(/\*\s+as\s+([A-Za-z_$][\w$]*)/);
  if (estrela?.[1]) nomes.push(estrela[1]);
  resto = resto.replace(/\*\s+as\s+[A-Za-z_$][\w$]*/, " ");
  const padrao = resto.match(/([A-Za-z_$][\w$]*)/);
  if (padrao?.[1] && padrao[1] !== "type") nomes.push(padrao[1]);
  return nomes;
}

export function extrairImportacoes(
  caminho: string,
  conteudo: string,
): ImportacaoBruta[] {
  const python = extensaoDe(caminho) === ".py";
  const texto = semComentarios(conteudo, python);
  const achadas: ImportacaoBruta[] = [];

  if (python) {
    // from .modulo import nome, outro as apelido / from pacote import nome
    const reFrom = /^[ \t]*from[ \t]+(\.*)([\w.]*)[ \t]+import[ \t]+(\([\s\S]*?\)|[^\n]+)/gm;
    for (const m of texto.matchAll(reFrom)) {
      const pontos = m[1] ?? "";
      const modulo = (m[2] ?? "").replace(/\./g, "/");
      const especificador = pontos + modulo;
      const lista = (m[3] ?? "").replace(/[()]/g, " ");
      const nomes: string[] = [];
      for (const parte of lista.split(",")) {
        const limpo = parte.trim();
        if (!limpo || limpo === "*") continue;
        const alias = limpo.split(/\s+as\s+/);
        const local = (alias[alias.length - 1] ?? "").trim();
        if (/^[A-Za-z_]\w*$/.test(local)) nomes.push(local);
      }
      // "from . import modulo" — cada nome é um submódulo relativo.
      if (pontos && !modulo) {
        for (const nome of nomes) {
          achadas.push({ especificador: pontos + nome, nomesLocais: [nome], tipo: "python" });
        }
      } else if (especificador) {
        achadas.push({ especificador, nomesLocais: nomes, tipo: "python" });
      }
    }
    // import pacote.modulo, outro as apelido
    const reImport = /^[ \t]*import[ \t]+([^\n;]+)/gm;
    for (const m of texto.matchAll(reImport)) {
      for (const parte of (m[1] ?? "").split(",")) {
        const limpo = parte.trim();
        const casamento = limpo.match(/^([\w.]+)(?:\s+as\s+([A-Za-z_]\w*))?/);
        if (!casamento?.[1]) continue;
        const local = casamento[2] ?? (casamento[1].split(".")[0] ?? "");
        achadas.push({
          especificador: casamento[1].replace(/\./g, "/"),
          nomesLocais: local ? [local] : [],
          tipo: "python",
        });
      }
    }
    return achadas;
  }

  // import clausula from "x" — a cláusula só tem nomes, chaves,
  // vírgulas e estrela; sem isso, um `import "./efeito.ts";` seguido
  // de `export … from` seria lido como um import-from fantasma.
  const reFrom = /\bimport\s+(?:type\s+)?([\w\s{},*]+?)\s+from\s*["']([^"']+)["']/g;
  for (const m of texto.matchAll(reFrom)) {
    achadas.push({
      especificador: m[2] ?? "",
      nomesLocais: nomesDaClausula(m[1] ?? ""),
      tipo: "import",
    });
  }
  // export ... from "x"
  const reExport = /\bexport\s+(?:type\s+)?(?:\*|\{[^}]*\})\s+from\s*["']([^"']+)["']/g;
  for (const m of texto.matchAll(reExport)) {
    achadas.push({ especificador: m[1] ?? "", nomesLocais: [], tipo: "export" });
  }
  // import "x" (efeito colateral)
  const reLado = /\bimport\s*["']([^"']+)["']/g;
  for (const m of texto.matchAll(reLado)) {
    achadas.push({ especificador: m[1] ?? "", nomesLocais: [], tipo: "import" });
  }
  // import("x") dinâmico
  const reDinamico = /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g;
  for (const m of texto.matchAll(reDinamico)) {
    achadas.push({ especificador: m[1] ?? "", nomesLocais: [], tipo: "dinamico" });
  }
  // require("x")
  const reRequire = /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g;
  for (const m of texto.matchAll(reRequire)) {
    achadas.push({ especificador: m[1] ?? "", nomesLocais: [], tipo: "require" });
  }
  return achadas;
}

// Conta chamadas textuais "nome(" fora das linhas de import/from.
function contarChamadas(conteudo: string, nomes: string[], python: boolean): number {
  if (nomes.length === 0) return 0;
  let texto = semComentarios(conteudo, python);
  if (python) {
    texto = texto
      .split("\n")
      .filter((linha) => !/^\s*(import|from)\b/.test(linha))
      .join("\n");
  } else {
    // Remove as declarações de import/export-from (não a linha
    // inteira: `import { b } from "./b.ts"; b();` chama de verdade).
    texto = texto
      .replace(/\bimport\s+[\w\s{},*]+?\s+from\s*["'][^"']+["'];?/g, " ")
      .replace(/\bexport\s+(?:type\s+)?(?:\*|\{[^}]*\})\s+from\s*["'][^"']+["'];?/g, " ")
      .replace(/\bimport\s*["'][^"']+["'];?/g, " ");
  }
  let total = 0;
  for (const nome of nomes) {
    const re = new RegExp(`\\b${nome.replace(/\$/g, "\\$")}\\s*(?:\\.[A-Za-z_$][\\w$]*)?\\s*\\(`, "g");
    total += [...texto.matchAll(re)].length;
  }
  return total;
}

function juntarRelativo(pasta: string, especificador: string): string | null {
  const partes = pasta ? pasta.split("/") : [];
  for (const trecho of especificador.split("/")) {
    if (trecho === "" || trecho === ".") continue;
    if (trecho === "..") {
      if (partes.length === 0) return null;
      partes.pop();
    } else {
      partes.push(trecho);
    }
  }
  return partes.join("/");
}

function candidatos(base: string): string[] {
  const lista = [base];
  // Estilo ESM/TS: "./foo.js" pode ser o foo.ts do disco.
  const trocas: [string, string[]][] = [
    [".js", [".ts", ".tsx"]],
    [".mjs", [".mts"]],
    [".cjs", [".cts"]],
    [".jsx", [".tsx"]],
  ];
  for (const [de, paras] of trocas) {
    if (base.endsWith(de)) {
      for (const para of paras) lista.push(base.slice(0, -de.length) + para);
    }
  }
  for (const ext of EXTENSOES) lista.push(base + ext);
  for (const ext of EXTENSOES) lista.push(`${base}/index${ext}`);
  lista.push(`${base}/__init__.py`);
  return lista;
}

function nomeExterno(especificador: string, python: boolean): string {
  if (especificador.startsWith("node:")) return especificador;
  const partes = especificador.split("/");
  if (partes[0]?.startsWith("@") && partes[1]) return `${partes[0]}/${partes[1]}`;
  return partes[0] ?? especificador;
  void python;
}

// Resolve um especificador: caminho interno, nome externo ou null
// (relativo que não aponta para arquivo conhecido).
export function resolver(
  de: string,
  especificador: string,
  conhecidos: Set<string>,
): { interno: string } | { externo: string } | null {
  const python = extensaoDe(de) === ".py";
  const pasta = de.includes("/") ? de.slice(0, de.lastIndexOf("/")) : "";

  if (python) {
    const pontos = especificador.match(/^\.+/)?.[0] ?? "";
    if (pontos) {
      // Um ponto = pasta atual; cada ponto extra sobe um nível.
      let base = pasta;
      for (let i = 1; i < pontos.length; i++) {
        base = base.includes("/") ? base.slice(0, base.lastIndexOf("/")) : "";
        if (i > 1 && base === "") return null;
      }
      const resto = especificador.slice(pontos.length);
      const alvo = resto ? (base ? `${base}/${resto}` : resto) : base;
      for (const candidato of candidatos(alvo)) {
        if (conhecidos.has(candidato)) return { interno: candidato };
      }
      return null;
    }
    // Absoluto: tenta da raiz e por sufixo de caminho.
    for (const candidato of candidatos(especificador)) {
      if (conhecidos.has(candidato)) return { interno: candidato };
    }
    const sufixos = [...conhecidos]
      .filter(
        (c) =>
          c.endsWith(`/${especificador}.py`) ||
          c.endsWith(`/${especificador}/__init__.py`),
      )
      .sort();
    if (sufixos[0]) return { interno: sufixos[0] };
    return { externo: nomeExterno(especificador, true) };
  }

  if (especificador.startsWith("./") || especificador.startsWith("../")) {
    const alvo = juntarRelativo(pasta, especificador);
    if (alvo === null || alvo === "") return null;
    for (const candidato of candidatos(alvo)) {
      if (conhecidos.has(candidato)) return { interno: candidato };
    }
    return null;
  }
  if (especificador.startsWith("/")) return null;
  return { externo: nomeExterno(especificador, false) };
}

// Componentes fortemente conexos (Tarjan recursivo; teias locais
// têm no máximo alguns milhares de módulos — ver teto na varredura).
function componentesFortes(
  nos: string[],
  saidas: Map<string, string[]>,
): string[][] {
  const indice = new Map<string, number>();
  const baixo = new Map<string, number>();
  const naPilha = new Set<string>();
  const pilha: string[] = [];
  const componentes: string[][] = [];
  let contador = 0;

  function visitar(v: string): void {
    indice.set(v, contador);
    baixo.set(v, contador);
    contador++;
    pilha.push(v);
    naPilha.add(v);
    for (const w of saidas.get(v) ?? []) {
      if (!indice.has(w)) {
        visitar(w);
        baixo.set(v, Math.min(baixo.get(v) ?? 0, baixo.get(w) ?? 0));
      } else if (naPilha.has(w)) {
        baixo.set(v, Math.min(baixo.get(v) ?? 0, indice.get(w) ?? 0));
      }
    }
    if (baixo.get(v) === indice.get(v)) {
      const componente: string[] = [];
      let w = "";
      do {
        w = pilha.pop() ?? "";
        naPilha.delete(w);
        componente.push(w);
      } while (w !== v && w !== "");
      componentes.push(componente.sort());
    }
  }

  for (const no of nos) {
    if (!indice.has(no)) visitar(no);
  }
  return componentes;
}

export function analisar(
  arquivosBrutos: ArquivoFonte[],
  avisos: string[] = [],
): Relatorio {
  const porCaminho = new Map<string, string>();
  for (const arquivo of arquivosBrutos) {
    const caminho = normalizarCaminho(arquivo.caminho);
    if (!EXTENSOES.includes(extensaoDe(caminho))) continue;
    porCaminho.set(caminho, arquivo.conteudo);
  }
  const caminhos = [...porCaminho.keys()].sort();
  const conhecidos = new Set(caminhos);

  type Acumulado = { importacoes: number; chamadas: number };
  const fiosMap = new Map<string, Acumulado>();
  const externosMap = new Map<string, Set<string>>();
  const externosPorModulo = new Map<string, Set<string>>();
  const naoResolvidos: { de: string; especificador: string }[] = [];
  let totalImportacoes = 0;
  let externosOcorrencias = 0;

  for (const caminho of caminhos) {
    const conteudo = porCaminho.get(caminho) ?? "";
    const python = extensaoDe(caminho) === ".py";
    for (const imp of extrairImportacoes(caminho, conteudo)) {
      if (!imp.especificador) continue;
      totalImportacoes++;
      const destino = resolver(caminho, imp.especificador, conhecidos);
      if (destino === null) {
        naoResolvidos.push({ de: caminho, especificador: imp.especificador });
      } else if ("externo" in destino) {
        externosOcorrencias++;
        if (!externosMap.has(destino.externo)) externosMap.set(destino.externo, new Set());
        externosMap.get(destino.externo)?.add(caminho);
        if (!externosPorModulo.has(caminho)) externosPorModulo.set(caminho, new Set());
        externosPorModulo.get(caminho)?.add(destino.externo);
      } else {
        const chave = `${caminho}\0${destino.interno}`;
        const atual = fiosMap.get(chave) ?? { importacoes: 0, chamadas: 0 };
        atual.importacoes++;
        atual.chamadas += contarChamadas(conteudo, imp.nomesLocais, python);
        fiosMap.set(chave, atual);
      }
    }
  }

  const saidas = new Map<string, string[]>();
  const entradas = new Map<string, string[]>();
  for (const caminho of caminhos) {
    saidas.set(caminho, []);
    entradas.set(caminho, []);
  }
  for (const chave of fiosMap.keys()) {
    const [de, para] = chave.split("\0") as [string, string];
    saidas.get(de)?.push(para);
    entradas.get(para)?.push(de);
  }
  for (const lista of saidas.values()) lista.sort();
  for (const lista of entradas.values()) lista.sort();

  const componentes = componentesFortes(caminhos, saidas);
  const componenteDe = new Map<string, number>();
  componentes.forEach((componente, i) => {
    for (const membro of componente) componenteDe.set(membro, i);
  });
  const autoLaco = new Set(
    caminhos.filter((c) => (saidas.get(c) ?? []).includes(c)),
  );
  const ciclos = componentes
    .filter((c) => c.length > 1 || (c[0] !== undefined && autoLaco.has(c[0])))
    .map((c) => [...c])
    .sort((a, b) => (a[0] ?? "").localeCompare(b[0] ?? ""));
  const emCiclo = new Set(ciclos.flat());

  // Profundidade: caminho mais longo até uma folha sobre o DAG dos
  // componentes (o ciclo conta como um nó só, sem inflar).
  const profundidadeComp = new Map<number, number>();
  function profundidadeDe(comp: number, visitando: Set<number>): number {
    const pronta = profundidadeComp.get(comp);
    if (pronta !== undefined) return pronta;
    if (visitando.has(comp)) return 0;
    visitando.add(comp);
    let maior = 0;
    for (const membro of componentes[comp] ?? []) {
      for (const destino of saidas.get(membro) ?? []) {
        const compDestino = componenteDe.get(destino) ?? comp;
        if (compDestino !== comp) {
          maior = Math.max(maior, 1 + profundidadeDe(compDestino, visitando));
        }
      }
    }
    visitando.delete(comp);
    profundidadeComp.set(comp, maior);
    return maior;
  }

  // Centro da teia: mais dependentes; desempate por acoplamento e nome.
  const ordenadosPorCentro = [...caminhos].sort((a, b) => {
    const difIn = (entradas.get(b)?.length ?? 0) - (entradas.get(a)?.length ?? 0);
    if (difIn !== 0) return difIn;
    const acopA = (entradas.get(a)?.length ?? 0) + (saidas.get(a)?.length ?? 0);
    const acopB = (entradas.get(b)?.length ?? 0) + (saidas.get(b)?.length ?? 0);
    if (acopB !== acopA) return acopB - acopA;
    return a.localeCompare(b);
  });
  const centro = ordenadosPorCentro[0] ?? null;

  // Anéis: distância não dirigida até o centro (BFS). Quem não é
  // alcançável (órfão/ilha) fica no anel mais externo.
  const anel = new Map<string, number>();
  if (centro) {
    anel.set(centro, 0);
    const fila = [centro];
    while (fila.length > 0) {
      const atual = fila.shift() as string;
      const vizinhos = [
        ...(saidas.get(atual) ?? []),
        ...(entradas.get(atual) ?? []),
      ].sort();
      for (const vizinho of vizinhos) {
        if (!anel.has(vizinho)) {
          anel.set(vizinho, (anel.get(atual) ?? 0) + 1);
          fila.push(vizinho);
        }
      }
    }
  }
  const maiorAnelAlcancado = Math.max(0, ...anel.values());
  for (const caminho of caminhos) {
    if (!anel.has(caminho)) anel.set(caminho, maiorAnelAlcancado + 1);
  }
  const maiorAnel = Math.max(0, ...anel.values());

  // Posições: centro no meio; cada anel distribui os módulos em
  // círculo (ordenados por caminho, com giro por anel para os fios
  // radiais não se sobreporem).
  const posicoes = new Map<string, { x: number; y: number }>();
  const porAnel = new Map<number, string[]>();
  for (const caminho of caminhos) {
    const a = anel.get(caminho) ?? 0;
    if (!porAnel.has(a)) porAnel.set(a, []);
    porAnel.get(a)?.push(caminho);
  }
  for (const [a, membros] of porAnel) {
    membros.sort();
    if (a === 0) {
      for (const membro of membros) posicoes.set(membro, { x: 0.5, y: 0.5 });
      continue;
    }
    // Raio com raiz quadrada: o primeiro anel já nasce longe do
    // centro, para as gotas não se amontoarem no meio da teia.
    const raio = Math.sqrt(a / (maiorAnel + 0.55)) * 0.455;
    membros.forEach((membro, i) => {
      const angulo = -Math.PI / 2 + a * 1.45 + (i / membros.length) * Math.PI * 2;
      posicoes.set(membro, {
        x: arredondar(0.5 + raio * Math.cos(angulo)),
        y: arredondar(0.5 + raio * Math.sin(angulo)),
      });
    });
  }

  const modulos: Modulo[] = caminhos.map((caminho) => {
    const dependentes = entradas.get(caminho)?.length ?? 0;
    const dependencias = saidas.get(caminho)?.length ?? 0;
    const acoplamento = dependentes + dependencias;
    const pos = posicoes.get(caminho) ?? { x: 0.5, y: 0.5 };
    return {
      caminho,
      nome: nomeCurto(caminho),
      pasta: caminho.includes("/") ? caminho.slice(0, caminho.lastIndexOf("/")) : ".",
      linguagem: linguagemDe(caminho),
      dependentes,
      dependencias,
      acoplamento,
      instabilidade: acoplamento === 0 ? 0 : arredondar(dependencias / acoplamento),
      profundidade: profundidadeDe(componenteDe.get(caminho) ?? 0, new Set()),
      anel: anel.get(caminho) ?? 0,
      x: pos.x,
      y: pos.y,
      noCiclo: emCiclo.has(caminho),
      orfao: dependentes === 0 && dependencias === 0,
      folha: dependencias === 0 && dependentes > 0,
      entrada: dependentes === 0 && dependencias > 0,
      externos: [...(externosPorModulo.get(caminho) ?? [])].sort(),
    };
  });

  const fios: Fio[] = [...fiosMap.entries()]
    .map(([chave, valor]) => {
      const [de, para] = chave.split("\0") as [string, string];
      return {
        de,
        para,
        importacoes: valor.importacoes,
        chamadas: valor.chamadas,
        noCiclo:
          de === para ||
          (componenteDe.get(de) === componenteDe.get(para) && emCiclo.has(de)),
      };
    })
    .sort((a, b) => a.de.localeCompare(b.de) || a.para.localeCompare(b.para));

  const totalModulos = caminhos.length;
  const somaAcoplamento = modulos.reduce((s, m) => s + m.acoplamento, 0);

  return {
    resumo: {
      modulos: totalModulos,
      fios: fios.length,
      importacoes: totalImportacoes,
      chamadas: fios.reduce((s, f) => s + f.chamadas, 0),
      externosDistintos: externosMap.size,
      externosOcorrencias,
      naoResolvidos: naoResolvidos.length,
      ciclos: ciclos.length,
      modulosEmCiclo: emCiclo.size,
      orfaos: modulos.filter((m) => m.orfao).length,
      folhas: modulos.filter((m) => m.folha).length,
      entradas: modulos.filter((m) => m.entrada).length,
      densidade:
        totalModulos < 2
          ? 0
          : arredondar(fios.length / (totalModulos * (totalModulos - 1))),
      acoplamentoMedio:
        totalModulos === 0 ? 0 : arredondar(somaAcoplamento / totalModulos),
      profundidadeMaxima: Math.max(0, ...modulos.map((m) => m.profundidade)),
      centro,
    },
    modulos,
    fios,
    ciclos,
    centrais: [...modulos]
      .sort(
        (a, b) =>
          b.dependentes - a.dependentes ||
          b.acoplamento - a.acoplamento ||
          a.caminho.localeCompare(b.caminho),
      )
      .slice(0, 5)
      .map((m) => ({
        caminho: m.caminho,
        dependentes: m.dependentes,
        acoplamento: m.acoplamento,
      })),
    maisAcoplados: [...modulos]
      .sort(
        (a, b) =>
          b.acoplamento - a.acoplamento || a.caminho.localeCompare(b.caminho),
      )
      .slice(0, 5)
      .map((m) => ({
        caminho: m.caminho,
        acoplamento: m.acoplamento,
        instabilidade: m.instabilidade,
      })),
    externos: [...externosMap.entries()]
      .map(([nome, usadoPor]) => ({ nome, usadoPor: [...usadoPor].sort() }))
      .sort((a, b) => a.nome.localeCompare(b.nome)),
    naoResolvidos: naoResolvidos.sort(
      (a, b) => a.de.localeCompare(b.de) || a.especificador.localeCompare(b.especificador),
    ),
    avisos: [...avisos],
  };
}
