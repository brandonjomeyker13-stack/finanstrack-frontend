import { useEffect, useState } from 'react';
import { ApiError, api, type Gasto, type Ingreso } from '@/app/api';
import { fechaCorta, pesos, soloDia } from '@/app/format';
import { Boton, Campo, CampoDinero, Cargando, Screen } from '@/app/ui';
import { IconoBolsa, ResumenMovimiento } from '@/app/dashboard';
import { ArrowDownLeft, Plus } from '@phosphor-icons/react';
import { AccionesRegistro, AvisoMontoBajo, ConfirmarEliminar, Editor, montoMuyBajo } from '@/app/crud';
import { categorias } from '@/app/finance';
import { Estadisticas } from '@/app/estadisticas';

type Registro = { tipo: 'gasto'; dato: Gasto } | { tipo: 'ingreso'; dato: Ingreso };
export function Movimientos() {
  const [gastos, setGastos] = useState<Gasto[] | null>(null);
  const [ingresos, setIngresos] = useState<Ingreso[]>([]);
  const [error, setError] = useState('');
  const [editor, setEditor] = useState<Registro | 'nuevo' | null>(null);
  const [borrar, setBorrar] = useState<Registro | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState('');
  const [monto, setMonto] = useState(0);
  const [descripcion, setDescripcion] = useState('');
  const [fecha, setFecha] = useState('');
  const [categoria, setCategoria] = useState('variable');
  const [confirmado, setConfirmado] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [preguntar, setPreguntar] = useState(false);
  const [esSueldo, setEsSueldo] = useState(false);
  const pendiente = ingresos.find((i) => i.es_pago_fijo && i.estado === 'esperado');
  useEffect(() => { setEsSueldo(false); }, [editor]);
  async function cargar() { try { const [g,i] = await Promise.all([api<Gasto[]>('/api/v1/gastos'), api<Ingreso[]>('/api/v1/ingresos')]); setGastos(g); setIngresos(i); setError(''); } catch(e) { setError(e instanceof ApiError ? e.message : 'No pude cargar los movimientos.'); } }
  useEffect(() => { void cargar(); }, []);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("anotar") === "ingreso") abrir("nuevo");
  }, []);
  function abrir(registro: Registro | 'nuevo') { setEditor(registro); setFallo(''); setPreguntar(false); setMonto(registro === 'nuevo' ? 0 : registro.dato.monto); setDescripcion(registro === 'nuevo' ? '' : registro.dato.descripcion); setFecha(registro === 'nuevo' ? '' : registro.dato.fecha.slice(0,10)); setCategoria(registro !== 'nuevo' && registro.tipo === 'gasto' ? registro.dato.categoria : 'variable'); setConfirmado(registro === 'nuevo' || registro.tipo === 'gasto' || registro.dato.estado === 'confirmado'); }
  async function guardar(forzar = false) {
    if (!editor || monto <= 0 || !descripcion.trim()) return;
    if (!forzar && montoMuyBajo(monto)) { setPreguntar(true); return; }
    setPreguntar(false);
    setOcupado(true); setFallo('');
    try {
      if (editor === 'nuevo' && esSueldo && pendiente) await api(`/api/v1/ingresos/${pendiente.id}/confirmar`, {method:'POST', body:JSON.stringify({monto})});
      else if (editor === 'nuevo') await api('/api/v1/ingresos', {method:'POST', body:JSON.stringify({monto,descripcion:descripcion.trim(),confirmado})});
      else if (editor.tipo === 'ingreso') await api(`/api/v1/ingresos/${editor.dato.id}`, {method:'PATCH',body:JSON.stringify({monto,descripcion:descripcion.trim(),confirmado,...(fecha?{fecha}:{})})});
      else await api(`/api/v1/gastos/${editor.dato.id}`, {method:'PUT',body:JSON.stringify({monto,descripcion:descripcion.trim(),fecha,categoria,deuda_id:editor.dato.deuda_id,cuenta_fija_id:editor.dato.cuenta_fija_id,explicacion:editor.dato.explicacion,origen:['ingreso_extra','ahorro','prestamo','desconocido'].includes(editor.dato.origen) ? editor.dato.origen : null})});
      setEditor(null); await cargar();
    
    } catch(e) { setFallo(e instanceof ApiError ? e.message : 'No pude guardar los cambios.'); } finally { setOcupado(false); }
  }
  async function eliminar() { if (!borrar) return; setOcupado(true); setFallo(''); try { await api(`/api/v1/${borrar.tipo === 'gasto' ? 'gastos' : 'ingresos'}/${borrar.dato.id}`, {method:'DELETE'}); setBorrar(null); await cargar(); } catch(e) { setFallo(e instanceof ApiError ? e.message : 'No pude eliminarlo.'); } finally { setOcupado(false); } }
  const visibles = (gastos || []).filter(g => g.descripcion.toLowerCase().includes(busqueda.toLowerCase()));
  const grupos = new Map<string,Gasto[]>(); for (const g of visibles) grupos.set(g.fecha, [...(grupos.get(g.fecha) || []),g]);
  const acciones = (r: Registro) => <AccionesRegistro nombre={r.dato.descripcion} editar={() => abrir(r)} eliminar={() => {setFallo('');setBorrar(r);}} />;
  return <Screen conNav clase="ft-movimientos"><div className="top"><div><p className="kicker">Este periodo</p><h1>Movimientos</h1></div><Boton onClick={() => abrir('nuevo')}><Plus size={18} />Ingreso</Boton></div><Estadisticas />{gastos && <ResumenMovimiento ingresado={ingresos.filter(i=>i.estado==='confirmado').reduce((s,i)=>s+i.monto,0)} gastado={gastos.reduce((s,g)=>s+g.monto,0)} />}{error && <div className="error" role="alert">{error}<Boton variante="suave" onClick={() => void cargar()}>Reintentar</Boton></div>}{gastos === null ? !error && <Cargando /> : <div className="ft-ledger-layout"><section className="ft-panel"><h2>Ingresos</h2>{ingresos.length === 0 && <p className="vacio">Todavía no hay ingresos.</p>}{ingresos.map(i=><div className="item ft-ledger-row" key={i.id}><span className="ft-icono ingreso"><ArrowDownLeft size={22} /></span><div><strong>{i.descripcion}</strong><p className="detalle">{soloDia(i.fecha)} · {i.estado==='confirmado'?'Ya llegó':'Lo esperas'}</p></div><span className="tabular strong">{pesos(i.monto)}</span>{acciones({tipo:'ingreso',dato:i})}</div>)}</section><section className="grupo"><div className="ft-section-head"><h2>Gastos</h2><span className="detalle">{visibles.length} registros</span></div><Campo etiqueta="Buscar gasto" value={busqueda} onChange={setBusqueda} placeholder="Nombre del gasto" />{visibles.length === 0 && <p className="vacio">No hay gastos para mostrar.</p>}{[...grupos.entries()].sort(([a],[b])=>b.localeCompare(a)).map(([f,lista])=><div key={f}><p className="kicker ft-fecha-grupo">{fechaCorta(f)}</p>{lista.map(g=><div className="item ft-ledger-row" key={g.id}><span className={`ft-icono ft-color-${g.categoria}`}><IconoBolsa id={g.categoria} /></span><div><strong>{g.descripcion}</strong><p className="detalle">{categorias[g.categoria]}{g.explicacion ? ` · ${g.explicacion}` : ''}</p></div><span className="tabular strong">{pesos(g.monto)}</span>{acciones({tipo:'gasto',dato:g})}</div>)}</div>)}</section></div>}{editor && <Editor titulo={editor==='nuevo'?'Nuevo ingreso':editor.tipo==='gasto'?'Editar gasto':'Editar ingreso'} cerrar={() => {if(!ocupado)setEditor(null);}}><Campo etiqueta="Descripción" value={descripcion} onChange={setDescripcion} /><CampoDinero etiqueta="Monto" value={monto} onChange={setMonto} />{editor!=='nuevo' && <Campo etiqueta="Fecha" type="date" value={fecha} onChange={setFecha} />}{editor!=='nuevo' && editor.tipo==='gasto' ? <label className="campo"><span>Categoría</span><select aria-label="Categoría" value={categoria} onChange={e=>setCategoria(e.target.value)}>{Object.entries(categorias).map(([id,n])=><option key={id} value={id}>{n}</option>)}</select></label> : <label className="ft-check"><input type="checkbox" checked={confirmado} onChange={e=>setConfirmado(e.target.checked)} />Ya recibí este dinero</label>}{editor === 'nuevo' && pendiente && (<label className="ft-check">
    <input
      type="checkbox"
      checked={esSueldo}
      onChange={(e) => {
        setEsSueldo(e.target.checked);
        if (e.target.checked) { setMonto(pendiente.monto); setDescripcion(pendiente.descripcion); }
      }}
    />
    Es mi {pendiente.descripcion} de este periodo
  </label>
)}{preguntar && <AvisoMontoBajo monto={monto} ocupado={ocupado} cancelar={() => setPreguntar(false)} confirmar={() => void guardar(true)} />}{fallo && <p className="error" role="alert">{fallo}</p>}<div className="ft-form-actions"><Boton variante="suave" onClick={()=>setEditor(null)} disabled={ocupado}>Cancelar</Boton><Boton onClick={()=>void guardar()} disabled={ocupado || monto<=0 || !descripcion.trim() || descripcion.trim().length>80 || (editor!=='nuevo' && editor.tipo==='gasto' && !fecha)}>{ocupado?'Guardando…':'Guardar cambios'}</Boton></div></Editor>}{borrar && borrar.tipo === 'ingreso' && borrar.dato.es_pago_fijo && <Editor titulo={`Deshacer ${borrar.dato.descripcion}`} cerrar={() => {if(!ocupado)setBorrar(null);}}><p>Tu {borrar.dato.descripcion} vuelve a quedar «por recibir». No se borra: lo puedes recibir de nuevo.</p>{fallo && <p className="error" role="alert">{fallo}</p>}<div className="ft-form-actions"><Boton variante="suave" onClick={()=>setBorrar(null)} disabled={ocupado}>Cancelar</Boton><Boton clase="ft-danger" onClick={()=>void eliminar()} disabled={ocupado}>{ocupado?'Deshaciendo…':'Deshacer'}</Boton></div></Editor>}{borrar && !(borrar.tipo === 'ingreso' && borrar.dato.es_pago_fijo) && <ConfirmarEliminar nombre={borrar.dato.descripcion} ocupado={ocupado} error={fallo} cancelar={()=>setBorrar(null)} confirmar={()=>void eliminar()} />}</Screen>;
}
