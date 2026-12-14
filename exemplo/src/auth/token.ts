import { lerConfig } from "../config.ts";
import { buscarUsuario } from "../dados/usuario.ts";

export function validarToken(token: string): boolean {
  lerConfig();
  return token.length > 0 && buscarUsuario(1) !== "";
}
