const SERVICIO = ["luz", "energia", "electricidad", "acueducto", "agua", "internet", "wifi", "celular", "telefono", "gas"];
const NECESARIO = ["almuerzo", "desayuno", "cena", "comida", "mercado", "supermercado", "corrientazo", "transporte", "bus", "taxi", "gasolina", "uber", "farmacia", "drogueria", "medicina", "panaderia"];
const GUSTO = ["cine", "ropa", "bar", "cerveza", "rumba", "netflix", "juego", "helado", "concierto", "antojo"];
const DEUDA = ["prestamo", "deuda", "tarjeta"];
const CUENTA = ["arriendo", "arrendamiento", "administracion", "canon"];
const COLCHON = ["colchon"];

export type Bolsa = "obligatorio" | "deuda_extra" | "variable" | "gustos" | "colchon";

function plano(texto: string) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function tokens(texto: string) {
  return new Set(plano(texto).match(/[a-z0-9]+/g) ?? []);
}

function tiene(texto: string, palabras: string[]) {
  const lista = tokens(texto);
  return palabras.some((palabra) => lista.has(palabra));
}

export function esServicio(texto: string) {
  const lista = tokens(texto);
  if (lista.has("gasolina")) lista.delete("gas");
  return SERVICIO.some((palabra) => lista.has(palabra));
}

export function clasificarGasto(texto: string): Bolsa | null {
  if (tiene(texto, COLCHON)) return "colchon";
  if (esServicio(texto)) return "variable";
  if (tiene(texto, DEUDA)) return "deuda_extra";
  if (tiene(texto, CUENTA)) return "obligatorio";
  if (tiene(texto, NECESARIO)) return "variable";
  if (tiene(texto, GUSTO)) return "gustos";
  return null;
}
