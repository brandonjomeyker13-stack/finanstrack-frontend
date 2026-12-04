import { describe, expect, it } from 'vitest';
import { resumenMes, resumenPorAnio, resumenPorMes, saldoCartera, type Cartera, type MovimientoCartera } from '@/app/finance';
import type { Gasto } from '@/app/api';
const gasto = (id:string, monto:number, fecha:string, categoria='variable'):Gasto => ({id,monto,fecha,categoria,descripcion:id,origen:'desconocido',nivel_alerta:'normal',explicacion:null,deuda_id:null,cuenta_fija_id:null,frase:null});
describe('Gastos mensuales',()=>{
  it('suma por categoría y encuentra el día de mayor gasto solo en el mes elegido',()=>{const r=resumenMes([gasto('a',20000,'2026-12-03'),gasto('b',30000,'2026-12-03','gustos'),gasto('c',40000,'2026-12-04'),gasto('d',900000,'2026-11-03')],'2026-12');expect(r.total).toBe(90000);expect(r.mayorDia).toEqual({dia:3,monto:50000});expect(r.porCategoria.find(c=>c.id==='variable')?.monto).toBe(60000);expect(r.porDia).toHaveLength(31);});
  it('no inventa un día de mayor gasto si no hay movimientos',()=>{expect(resumenMes([],'2026-02').mayorDia).toEqual({dia:0,monto:0});expect(resumenMes([],'2026-02').porDia).toHaveLength(28);});
});
describe('Gasto por mes y por año', () => {
  it('arma los doce meses del año elegido y señala el más alto', () => {
    const r = resumenPorMes([gasto('a', 1000, '2026-03-02'), gasto('b', 4000, '2026-11-01'), gasto('c', 9000, '2025-11-01')], '2026');
    expect(r.porMes).toHaveLength(12);
    expect(r.total).toBe(5000);
    expect(r.mayor).toEqual({ mes: 11, nombre: 'nov', monto: 4000 });
    expect(r.porMes[2].monto).toBe(1000);
  });
  it('suma cada año y rellena los años vacíos de en medio', () => {
    const r = resumenPorAnio([gasto('a', 1000, '2024-01-02'), gasto('b', 3000, '2026-06-01')]);
    expect(r.porAnio.map(a => a.anio)).toEqual(['2024', '2025', '2026']);
    expect(r.porAnio[1].monto).toBe(0);
    expect(r.total).toBe(4000);
    expect(r.mayor?.anio).toBe('2026');
  });
});
describe('Carteras administrativas',()=>{
  const nequi:Cartera={id:'nequi',nombre:'Nequi',saldo_inicial:100000,saldo:100000};
  const efectivo:Cartera={id:'efectivo',nombre:'Efectivo',saldo_inicial:0,saldo:0};
  const transfer:MovimientoCartera={id:'1',cartera_id:'nequi',destino_id:'efectivo',tipo:'transferencia',monto:30000,fecha:'2026-12-03',descripcion:'Retiro'};
  it('retirar de Nequi a efectivo conserva el total',()=>{expect(saldoCartera(nequi,[transfer])).toBe(70000);expect(saldoCartera(efectivo,[transfer])).toBe(30000);expect(saldoCartera(nequi,[transfer])+saldoCartera(efectivo,[transfer])).toBe(100000);});
  it('recibir y sacar dinero actualiza el saldo',()=>{expect(saldoCartera(nequi,[{...transfer,tipo:'entrada',destino_id:null,monto:50000},{...transfer,id:'2',tipo:'salida',destino_id:null,monto:20000}])).toBe(130000);});
  it('corregir o eliminar una transferencia revierte sus efectos anteriores',()=>{expect(saldoCartera(nequi,[{...transfer,monto:10000}])).toBe(90000);expect(saldoCartera(efectivo,[{...transfer,monto:10000}])).toBe(10000);expect(saldoCartera(nequi,[])).toBe(100000);expect(saldoCartera(efectivo,[])).toBe(0);});
});
