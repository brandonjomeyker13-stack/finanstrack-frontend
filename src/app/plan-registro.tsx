import { useState } from 'react';
import { ApiError, api, type Cuenta, type Deuda, type Meta } from './api';
import { AccionesRegistro, ConfirmarEliminar, Editor } from './crud';
import { Boton, Campo, CampoDinero } from './ui';
type Props = { tipo: 'deudas'; dato: Deuda; alCambiar: () => Promise<void> } | { tipo: 'cuentas-fijas'; dato: Cuenta; alCambiar: () => Promise<void> } | { tipo: 'metas'; dato: Meta; alCambiar: () => Promise<void> };
export function PlanRegistro(props: Props) {
  const [modo, setModo] = useState<'editar'|'eliminar'|null>(null);
  const [valores, setValores] = useState<Record<string,string|number>>({});
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const campos: {clave:string; nombre:string; tipo:'dinero'|'text'|'date'|'number'}[] = [{clave:'nombre',nombre:'Nombre',tipo:'text'}];
  if(props.tipo==='deudas') campos.push({clave:'monto_total',nombre:'Monto total',tipo:'dinero'},{clave:'saldo_pendiente',nombre:'Saldo pendiente',tipo:'dinero'}, ...(props.dato.tipo==='cuotas' ? [{clave:'cuota_minima',nombre:'Cuota mínima',tipo:'dinero' as const},{clave:'dia_de_pago',nombre:'Día de pago (1–31)',tipo:'number' as const}] : [{clave:'fecha_limite',nombre:'Fecha límite',tipo:'date' as const}]), {clave:'tasa_interes_anual',nombre:'Interés anual (%)',tipo:'number'});
  if(props.tipo==='cuentas-fijas') campos.push({clave:'monto',nombre:'Monto',tipo:'dinero'},{clave:'dia_del_mes',nombre:'Día del mes (1–31)',tipo:'number'});
  if(props.tipo==='metas') campos.push({clave:'monto_objetivo',nombre:'Monto objetivo',tipo:'dinero'},{clave:'monto_ahorrado',nombre:'Ya ahorrado',tipo:'dinero'},{clave:'aporte_por_ciclo',nombre:'Aporte por pago',tipo:'dinero'},{clave:'fecha_deseada',nombre:'Fecha deseada (opcional)',tipo:'date'});
  function abrir(m:'editar'|'eliminar') { const dato=props.dato as unknown as Record<string,unknown>; setValores(Object.fromEntries(campos.map(c=>[c.clave,typeof dato[c.clave]==='number' ? dato[c.clave] : String(dato[c.clave] || '')])) as Record<string,string|number>); setError(''); setModo(m); }
  const invalidos = campos.some(c=> {
    const v=valores[c.clave];
    if(c.clave==='nombre') return !String(v || '').trim() || String(v).trim().length>80;
    if(['monto_total','monto','monto_objetivo','cuota_minima'].includes(c.clave)) return Number(v)<=0;
    if(['dia_del_mes','dia_de_pago'].includes(c.clave)) return Number(v)<1 || Number(v)>31 || !Number.isInteger(Number(v));
    if(c.clave==='tasa_interes_anual') return Number(v)<0 || Number(v)>500;
    if(c.tipo==='dinero') return Number(v)<0;
    return c.clave==='fecha_limite' && !v;
  });
  async function enviar() { if(!modo) return; setOcupado(true);setError('');try { const body: Record<string,unknown>=Object.fromEntries(campos.map(c=>[c.clave,c.tipo==='dinero'||c.tipo==='number' ? (valores[c.clave]==='' ? null : Number(valores[c.clave])) : String(valores[c.clave] || '').trim() || null])); if(props.tipo==='metas' && !valores['fecha_deseada']) body['quitar_fecha']=true; await api(`/api/v1/${props.tipo}/${props.dato.id}`,modo==='eliminar'?{method:'DELETE'}:{method:'PATCH',body:JSON.stringify(body)});setModo(null);await props.alCambiar(); }catch(e){setError(e instanceof ApiError?e.message:'No pude guardar el cambio.');}finally{setOcupado(false);} }
  return <><AccionesRegistro nombre={props.dato.nombre} editar={()=>abrir('editar')} eliminar={()=>abrir('eliminar')} ocupado={ocupado} />{modo==='eliminar' && <ConfirmarEliminar nombre={props.dato.nombre} ocupado={ocupado} error={error} cancelar={()=>setModo(null)} confirmar={()=>void enviar()} />}{modo==='editar' && <Editor titulo={`Editar ${props.dato.nombre}`} cerrar={()=>{if(!ocupado)setModo(null);}}>{campos.map(c=>c.tipo==='dinero'?<CampoDinero key={c.clave} etiqueta={c.nombre} value={Number(valores[c.clave] || 0)} onChange={v=>setValores({...valores,[c.clave]:v})} />:<Campo key={c.clave} etiqueta={c.nombre} type={c.tipo} value={String(valores[c.clave] ?? '')} onChange={v=>setValores({...valores,[c.clave]:v})} />)}{error && <p className="error" role="alert">{error}</p>}<div className="ft-form-actions"><Boton variante="suave" onClick={()=>setModo(null)} disabled={ocupado}>Cancelar</Boton><Boton onClick={()=>void enviar()} disabled={ocupado||invalidos}>{ocupado?'Guardando…':'Guardar cambios'}</Boton></div></Editor>}</>;
}
