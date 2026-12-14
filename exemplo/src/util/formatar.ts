import { lerConfig } from "../config.ts";

export function formatarMoeda(valor: number): string {
  return lerConfig().moeda + " " + valor.toFixed(2);
}
