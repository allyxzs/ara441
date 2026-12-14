import { validarToken } from "./token.ts";
import { buscarUsuario } from "../dados/usuario.ts";

export function sessaoAtual(): string {
  validarToken("abc");
  return buscarUsuario(1);
}
