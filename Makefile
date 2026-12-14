# Makefile do ARA 441 Teia — grafo de imports local em TypeScript.
# Node 22+ com type stripping nativo: sem build, sem dependências.

.PHONY: build test demo grafico serve clean

build:
	./bin/ara441 --version

test:
	node --test tests/*.test.ts

demo:
	./bin/ara441 demo

grafico:
	./bin/ara441 grafico > assets/grafico.svg

serve:
	./bin/ara441 serve

clean:
	rm -rf node_modules dist
