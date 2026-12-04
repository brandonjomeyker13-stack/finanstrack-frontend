import type { Gasto } from './api';
export const categorias: Record<string, string> = { obligatorio: 'Cuentas', deuda_extra: 'Deudas', variable: 'Necesario', gustos: 'Gustos', colchon: 'Colchón' };
export function resumenMes(gastos: Gasto[], mes: string) {
  const lista = gastos.filter(g => g.fecha.slice(0, 7) === mes);
  const porCategoria = Object.entries(categorias).map(([id, nombre]) => ({ id, nombre, monto: lista.filter(g => g.categoria === id).reduce((s, g) => s + g.monto, 0) }));
  const [a, m] = mes.split('-').map(Number);
  const dias = a && m ? new Date(a, m, 0).getDate() : 31;
  const porDia = Array.from({ length: dias }, (_, i) => ({ dia: i + 1, monto: lista.filter(g => Number(g.fecha.slice(8, 10)) === i + 1).reduce((s, g) => s + g.monto, 0) }));
  return { porCategoria, porDia, total: lista.reduce((s, g) => s + g.monto, 0), mayorDia: porDia.reduce((max, d) => d.monto > max.monto ? d : max, { dia: 0, monto: 0 }) };
}
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export function resumenPorMes(gastos: Gasto[], anio: string) {
  const porMes = MESES_CORTOS.map((nombre, i) => {
    const clave = `${anio}-${String(i + 1).padStart(2, '0')}`;
    return { mes: i + 1, nombre, monto: gastos.filter(g => g.fecha.slice(0, 7) === clave).reduce((s, g) => s + g.monto, 0) };
  });
  const total = porMes.reduce((s, m) => s + m.monto, 0);
  const pico = porMes.reduce((max, m) => (m.monto > max.monto ? m : max), porMes[0]);
  return { porMes, total, mayor: pico.monto > 0 ? pico : null };
}
export function resumenPorAnio(gastos: Gasto[]) {
  const marcas = gastos.map(g => Number(g.fecha.slice(0, 4))).filter(n => n > 0);
  const desde = marcas.length ? Math.min(...marcas) : new Date().getFullYear();
  const hasta = marcas.length ? Math.max(...marcas) : desde;
  const porAnio = Array.from({ length: hasta - desde + 1 }, (_, i) => {
    const anio = String(desde + i);
    return { anio, monto: gastos.filter(g => g.fecha.startsWith(anio)).reduce((s, g) => s + g.monto, 0) };
  });
  const total = porAnio.reduce((s, a) => s + a.monto, 0);
  const pico = porAnio.reduce((max, a) => (a.monto > max.monto ? a : max), porAnio[0]);
  return { porAnio, total, mayor: pico.monto > 0 ? pico : null };
}
export type Cartera = { id: string; nombre: string; saldo_inicial: number; saldo: number };
export type MovimientoCartera = { id: string; cartera_id: string; destino_id: string | null; tipo: 'entrada' | 'salida' | 'transferencia'; monto: number; descripcion: string; fecha: string };
export function saldoCartera(cartera: Cartera, movimientos: MovimientoCartera[]) {
  return movimientos.reduce((saldo, mov) => saldo + (mov.destino_id === cartera.id && mov.tipo === 'transferencia' ? mov.monto : 0) + (mov.cartera_id === cartera.id ? (mov.tipo === 'entrada' ? mov.monto : -mov.monto) : 0), cartera.saldo_inicial);
}
