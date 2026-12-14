# ARA 441 · Teia

![Demonstração do ARA 441 Teia: num canto de porão de tijolos, a teia do projeto de exemplo é tecida fio a fio, os módulos viram gotas de orvalho, o fio âmbar do ciclo token ⇄ usuario treme e a aranha desce pelo seu fio](assets/demo.gif)

<p align="center">
  <img src="assets/logo.svg" alt="Logotipo do ARA 441: teia de aranha num canto escuro, com gotas de orvalho nos módulos, fio âmbar do ciclo e a aranha pendurada" width="150">
</p>

## Quem puxa um fio, sente a teia inteira

Grafo de **imports e chamadas entre módulos** que roda **só na sua
máquina**: nenhum arquivo é enviado a serviço nenhum, não há rede,
conta nem telemetria. Aponte para a pasta do seu projeto e veja a
teia inteira — cada módulo uma gota de orvalho, cada import um fio
tenso — com os avisos que importam: **ciclos** (o fio âmbar que
treme), **acoplamento** (fan-in/fan-out e instabilidade), **módulos
centrais** (quem todo mundo importa), **órfãos**, **folhas**,
**entradas**, **profundidade** da cadeia e **externos**. Em
TypeScript no Node 22+, com **zero dependências** e sem etapa de
build (tipos erasáveis, *type stripping* nativo).

Faz parte da família **4xx**: ferramentas de desenvolvimento locais e
privadas, uma especialidade por número.

![Print da interface: etiqueta de papel pendurada num fio à esquerda, teia com fios radiais e concêntricos sobre parede de tijolos, gotas de orvalho rotuladas de config a esquecido, ciclo token–usuario em âmbar tracejado e a aranha pendurada no canto](assets/print.png)

## O que ele lê

| Arquivo | O que aproveita |
|---|---|
| `.ts` `.tsx` `.mts` `.cts` `.js` `.jsx` `.mjs` `.cjs` | `import … from`, `import "x"` (efeito colateral), `export … from`, `require("x")` e `import("x")` dinâmico, com os nomes locais importados (padrão, nomeados com `as`, `* as ns`) |
| `.py` | `import pacote.modulo`, `from .irmao import nome`, `from ..tio import nome`, `from . import submodulo` |

A varredura é recursiva e pula `node_modules`, `.git`, `dist`,
`build`, `coverage`, `.next`, `out`, `vendor`, `__pycache__`,
`.venv` e afins, sem seguir links simbólicos, com tetos de 5.000
arquivos e 512 KB por arquivo (o que passar vira aviso, não erro
silencioso). Imports relativos resolvem sem extensão, com
`index.*`/`__init__.py` e no estilo ESM (`./foo.js` pode ser o
`foo.ts` do disco). Especificador sem `./` é externo (`react`,
`@escopo/pacote`, `node:fs`, `os`); relativo que não aponta para
arquivo conhecido entra na lista de **não resolvidos**.

## O que ele aponta

- **Fios** — cada par importador → importado, com o número de
  importações e de **chamadas** textuais aos nomes importados
  (`foo(`, `ns.bar(` fora das linhas de import e dos comentários).
- **Ciclos** — componentes fortemente conexos do grafo (Tarjan):
  cada grupo de módulos que se alcançam mutuamente, ou um módulo que
  importa a si mesmo, é um ciclo; os fios internos tremem em âmbar.
- **Acoplamento** — por módulo: dependentes (fan-in), dependências
  (fan-out), soma dos dois e **instabilidade** (fan-out ÷ soma; 0 =
  estável, todo mundo depende dele e ele de ninguém; 1 = instável,
  depende de todos e ninguém dele).
- **Módulos centrais** — ranking por dependentes: é o centro da
  teia, onde a aranha sente qualquer tremida. A posição de cada gota
  sai dos dados: o centro é o módulo mais dependido e cada anel é a
  distância (não dirigida) até ele; órfãos e ilhas ficam no anel mais
  externo.
- **Órfãos, folhas e entradas** — sem fio nenhum, sem importar
  ninguém da teia, e sem ser importado por ninguém, respectivamente.
- **Profundidade** — caminho mais longo até uma folha, calculado
  sobre o DAG dos componentes para o ciclo não inflar a conta.
- **Densidade e acoplamento médio** — fios ÷ pares possíveis e a
  média de acoplamento, para comparar teias entre projetos.

## O exemplo embutido (valores-âncora)

`bin/ara441 demo` tece a teia da “Loja”, um projeto fictício de
**13 módulos**, idêntico à pasta [`exemplo/`](exemplo/) deste
repositório (os testes conferem arquivo a arquivo):

- **21 fios** de import, **24 importações** e **22 chamadas** aos
  nomes importados;
- **1 ciclo**: `src/auth/token.ts ⇄ src/dados/usuario.ts` (2 módulos
  presos, 2 fios tremendo);
- **centro da teia**: `src/config.ts`, com **4 dependentes** e
  instabilidade **0**;
- **mais acoplado**: `src/ui/pagina.ts`, acoplamento **6**,
  instabilidade **0,6667**;
- **1 órfão**: `src/legado/esquecido.ts`; **2 folhas**:
  `src/config.ts` e `src/ui/tema.ts`; **1 entrada**: `src/main.ts`;
- **profundidade máxima 7**, densidade **0,1346**, acoplamento
  médio **3,2308**;
- **3 externos**: `node:fs`, `react` e `zod`, um import cada;
  **0 não resolvidos**.

![Gráfico gerado pelo código: a teia do exemplo com título, slogan, números-âncora, gotas rotuladas e o ciclo em âmbar](assets/grafico.svg)

O `assets/grafico.svg` acima é gerado pelo próprio código
(`bin/ara441 grafico`) e conferido byte a byte nos testes.

## Como rodar

Requer Node **22.18+** (type stripping nativo). Sem `npm install`:
não há dependência nenhuma.

```sh
bin/ara441 demo                 # teia do exemplo embutido
bin/ara441 demo --json          # o mesmo, em JSON
bin/ara441 scan ~/meu-projeto   # teia de um projeto local
bin/ara441 scan . --json        # idem, em JSON
bin/ara441 serve                # interface em http://127.0.0.1:4410
bin/ara441 grafico              # imprime assets/grafico.svg
bin/ara441 help                 # ajuda completa
make test                       # node --test tests/*.test.ts
```

Códigos de saída do `scan`: **0** sem ciclos, **1** com ciclos (dá
para usar como trava em CI local), **2** uso incorreto ou pasta
ilegível/sem fontes. O `demo` sempre sai com 0 — é demonstração.

Na interface, a etiqueta de papel pendurada à esquerda recebe a
pasta do projeto; clicar numa gota pendura a etiqueta da “presa” à
direita com quem ela importa, quem a importa, acoplamento,
instabilidade e profundidade. Passar o mouse numa gota apaga os
fios que não a tocam, e o interruptor liga/desliga o tremor dos
ciclos.

## API JSON (só em 127.0.0.1)

| Rota | Método | Resposta |
|---|---|---|
| `/` | GET | a interface (HTML, fontes do sistema, sem CDN) |
| `/api/saude` | GET | `{"ok":true,"servico":"ara441-teia","versao":"1.0.0"}` |
| `/api/demo` | GET | relatório completo do exemplo |
| `/api/scan` | POST | `{"caminho":"/pasta/local"}` ou `{"arquivos":[{"caminho":"a.ts","conteudo":"…"}]}` → relatório |

Erros em JSON com campo `erro`: **400** para JSON inválido, pasta
ilegível ou sem fontes, lista vazia/grande demais; **404** para rota
desconhecida; **405** para método errado numa rota conhecida. O
servidor escuta **somente em 127.0.0.1:4410** (porta configurável no
`serve [porta]`, sempre no loopback).

## Privacidade e limitações honestas

- **100% local.** A análise lê o texto dos arquivos na sua máquina;
  nada sai daqui. O servidor só escuta no loopback, e o `scan` da
  API lê apenas a pasta que você mesmo indicar na interface.
- **Heurística textual, não AST completo.** Imports são extraídos
  por padrões de texto depois de remover comentários. Consequências
  conhecidas: um `import` dentro de uma string pode ser contado;
  `//` dentro de uma string pode cortar o resto da linha; imports
  montados dinamicamente (`import(variavel)`) não aparecem; aliases
  de caminho (`@/components/...`, `paths` do tsconfig, pacotes de
  workspace) contam como externos, não como fios internos.
- **Chamadas são contagem textual** de `nome(` para os nomes
  importados: uma função local com o mesmo nome infla a conta, e
  uso sem chamada (JSX, passar a função como valor) não conta.
- **Python** resolve relativos e absolutos por caminho/sufixo;
  pacotes instalados e `sys.path` fora da pasta contam como
  externos.
- A teia mostra **estrutura**, não qualidade: ciclo nem sempre é
  defeito, e módulo central pode ser exatamente o desenho certo. O
  fio treme para você olhar — quem decide é você.

## Estrutura

```
bin/ara441            lançador (sh → node src/main.ts)
src/teia.ts           núcleo: extração, resolução, grafo, ciclos, layout
src/exemplo.ts        a Loja embutida (idêntica a exemplo/)
src/varredura.ts      coleta recursiva local com tetos
src/grafico.ts        assets/grafico.svg determinístico
src/servidor.ts       interface do canto de porão + API JSON
src/main.ts           CLI demo/scan/serve/grafico/help
exemplo/              os 13 módulos da Loja
tests/                núcleo, API (200/400/404/405) e gráfico byte a byte
tools/gerar_assets.py print.png/demo.gif a partir da saída real (Pillow)
assets/               logo.svg, grafico.svg, print.png, demo.gif
```

## Licença

MIT © 2026 allyxzs — ver [LICENSE](LICENSE).
