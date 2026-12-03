import type { Gasto } from './api';
export const categorias: Record<string, string> = { obligatorio: 'Cuentas', deuda_extra: 'Deudas', variable: 'Día a día', gustos: 'Gustos', colchon: 'Colchón' };
export function resumenMes(gastos: Gasto[], mes: string) {
  const lista = gastos.filter(g => g.fecha.slice(0, 7) === mes);
  const porCategoria = Object.entries(categorias).map(([id, nombre]) => ({ id, nombre, monto: lista.filter(g => g.categoria === id).reduce((s, g) => s + g.monto, 0) }));
  const [a, m] = mes.split('-').map(Number);
  const dias = a && m ? new Date(a, m, 0).getDate() : 31;
  const porDia = Array.from({ length: dias }, (_, i) => ({ dia: i + 1, monto: lista.filter(g => Number(g.fecha.slice(8, 10)) === i + 1).reduce((s, g) => s + g.monto, 0) }));
  return { porCategoria, porDia, total: lista.reduce((s, g) => s + g.monto, 0), mayorDia: porDia.reduce((max, d) => d.monto > max.monto ? d : max, { dia: 0, monto: 0 }) };
}
export type Cartera = { id: string; nombre: string; saldo_inicial: number; saldo: number };
export type MovimientoCartera = { id: string; cartera_id: string; destino_id: string | null; tipo: 'entrada' | 'salida' | 'transferencia'; monto: number; descripcion: string; fecha: string };
export function saldoCartera(cartera: Cartera, movimientos: MovimientoCartera[]) {
  return movimientos.reduce((saldo, mov) => saldo + (mov.destino_id === cartera.id && mov.tipo === 'transferencia' ? mov.monto : 0) + (mov.cartera_id === cartera.id ? (mov.tipo === 'entrada' ? mov.monto : -mov.monto) : 0), cartera.saldo_inicial);
}
