import type { ReactNode } from 'react';
import { PencilSimple, Trash, X } from '@phosphor-icons/react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { pesos } from './format';
import { Boton } from './ui';
export function montoMuyBajo(monto: number) {
  return monto > 0 && monto < 100;
}
export function AvisoMontoBajo({ monto, ocupado = false, cancelar, confirmar }: { monto: number; ocupado?: boolean; cancelar: () => void; confirmar: () => void }) {
  return <div className="aviso" role="alert"><strong>Menos de $100</strong><p>{pesos(monto)} es muy poco para anotarlo. ¿De verdad quieres dejarlo?</p><div className="ft-form-actions"><Boton variante="suave" onClick={cancelar} disabled={ocupado}>No, lo corrijo</Boton><Boton onClick={confirmar} disabled={ocupado}>Sí, anotar</Boton></div></div>;
}
export function AccionesRegistro({ nombre, editar, eliminar, ocupado = false }: { nombre: string; editar: () => void; eliminar: () => void; ocupado?: boolean }) {
  return <div className="ft-registro-acciones"><Boton variante="texto" clase="ft-icon-button" titulo={`Editar ${nombre}`} onClick={editar} disabled={ocupado}><PencilSimple size={19} /></Boton><Boton variante="texto" clase="ft-icon-button ft-borrar" titulo={`Eliminar ${nombre}`} onClick={eliminar} disabled={ocupado}><Trash size={19} /></Boton></div>;
}
export function Editor({ titulo, cerrar, children }: { titulo: string; cerrar: () => void; children: ReactNode }) {
  return <Dialog open onOpenChange={open => { if (!open) cerrar(); }}><DialogContent showCloseButton={false} className="ft-editor"><div className="ft-editor-head"><DialogTitle>{titulo}</DialogTitle><Boton variante="texto" clase="ft-icon-button" titulo="Cerrar" onClick={cerrar}><X size={20} /></Boton></div><DialogDescription className="sr-only">Corrige los datos del registro.</DialogDescription>{children}</DialogContent></Dialog>;
}
export function ConfirmarEliminar({ nombre, ocupado, error, cancelar, confirmar }: { nombre: string; ocupado: boolean; error: string; cancelar: () => void; confirmar: () => void }) {
  return <Editor titulo="Eliminar registro" cerrar={() => { if (!ocupado) cancelar(); }}><p>¿Eliminar «{nombre}»? Esta acción no se puede deshacer.</p>{error && <p className="error" role="alert">{error}</p>}<div className="ft-form-actions"><Boton variante="suave" onClick={cancelar} disabled={ocupado}>Cancelar</Boton><Boton clase="ft-danger" onClick={confirmar} disabled={ocupado}>{ocupado ? 'Eliminando…' : 'Eliminar'}</Boton></div></Editor>;
}
