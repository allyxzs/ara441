import { pagina } from "./ui/pagina.ts";
import { menu } from "./ui/menu.ts";

export function rota(): string {
  return menu() + pagina();
}
