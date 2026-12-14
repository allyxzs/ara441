# Changelog — ARA 441 Teia

## 1.0.0 — 2026-12-14

Primeira versão.

- Grafo local de imports/chamadas entre módulos em TypeScript
  (Node 22+, type stripping nativo, zero dependências, sem build).
- Extração textual de imports JS/TS (`import`, `export … from`,
  `require`, dinâmico, efeito colateral) e Python (absoluto e
  relativo), com resolução de caminhos relativos, `index.*`,
  `__init__.py` e estilo ESM (`.js` → `.ts`).
- Ciclos por componentes fortemente conexos (Tarjan), acoplamento
  fan-in/fan-out, instabilidade, módulos centrais, órfãos, folhas,
  entradas, profundidade sobre o DAG dos componentes, densidade,
  externos e não resolvidos.
- Interface-objeto: canto de porão com teia SVG de fios radiais e
  concêntricos, módulos como gotas de orvalho, ciclo tremendo em
  âmbar, aranha desenhada à mão, etiquetas de papel penduradas.
  Fontes do sistema, sem CDN, só em 127.0.0.1:4410.
- CLI `bin/ara441 demo/scan/serve/grafico/help` (scan sai 1 com
  ciclos, 2 com uso incorreto) e API JSON com 200/400/404/405.
- Exemplo embutido “a Loja” (13 módulos, 21 fios, 22 chamadas,
  1 ciclo token ⇄ usuario), idêntico à pasta `exemplo/`.
- `assets/grafico.svg` determinístico gerado pelo código e
  conferido byte a byte; `print.png`/`demo.gif` 820×460 gerados da
  saída real por `tools/gerar_assets.py`.
