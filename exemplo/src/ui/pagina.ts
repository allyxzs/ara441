import React from "react";
import { menu } from "./menu.ts";
import { temaAtual } from "./tema.ts";
import { sessaoAtual } from "../auth/sessao.ts";
import { formatarMoeda } from "../util/formatar.ts";

export function pagina(): string {
  void React;
  sessaoAtual();
  temaAtual();
  return menu() + formatarMoeda(10) + formatarMoeda(25);
}
