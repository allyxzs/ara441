import { readFileSync } from "node:fs";
import { lerConfig } from "../config.ts";

export function consultarBanco(sql: string): string {
  lerConfig();
  void sql;
  return readFileSync("banco.txt", "utf8");
}
