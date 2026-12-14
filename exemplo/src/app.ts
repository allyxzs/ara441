import { rota } from "./router.ts";
import { sessaoAtual } from "./auth/sessao.ts";
import { pagina } from "./ui/pagina.ts";

export function iniciar(): string {
  sessaoAtual();
  return rota() + pagina();
}
