export const config = { moeda: "BRL", loja: "Loja da Esquina" };

export function lerConfig(): typeof config {
  return config;
}
