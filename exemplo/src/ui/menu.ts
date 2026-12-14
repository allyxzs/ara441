import { temaAtual } from "./tema.ts";
import { formatarMoeda } from "../util/formatar.ts";

export function menu(): string {
  return temaAtual() + " " + formatarMoeda(0);
}
