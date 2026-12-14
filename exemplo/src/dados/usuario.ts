import { z } from "zod";
import { validarToken } from "../auth/token.ts";
import { consultarBanco } from "./banco.ts";

const esquema = z.object({ nome: z.string() });

export function buscarUsuario(id: number): string {
  validarToken("xyz");
  const linha = consultarBanco("select nome from usuarios where id = " + id);
  return esquema.parse({ nome: linha }).nome;
}
