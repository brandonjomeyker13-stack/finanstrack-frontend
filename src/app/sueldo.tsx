import { useState } from "react";
import { CalendarCheck } from "@phosphor-icons/react";
import { ApiError, api, type Presupuesto } from "@/app/api";
import { AccionesRegistro, AvisoMontoBajo, Editor, montoMuyBajo } from "@/app/crud";
import { fechaCorta, pesos } from "@/app/format";
import { Boton, Campo, CampoDinero } from "@/app/ui";

type Modo = "recibir" | "editar" | "deshacer" | null;

/**
 * El botón «Recibí sueldo» siempre se ve, pero solo se puede pulsar desde el día del pago.
 * Recibir confirma el pago fijo del periodo; también se puede corregir o deshacer.
 */
export function TarjetaSueldo({ foto, alCambiar }: { foto: Presupuesto; alCambiar: () => Promise<void> | void }) {
  const pago = foto.pago_fijo;
  const [modo, setModo] = useState<Modo>(null);
  const [monto, setMonto] = useState(0);
  const [fecha, setFecha] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [preguntar, setPreguntar] = useState(false);

  if (foto.ciclo.frecuencia === "por_dias") return null;

  const nombre = pago?.nombre || foto.nombre_pago || "sueldo";
  const recibido = Boolean(pago?.confirmado);
  const puede = Boolean(pago && !pago.confirmado && pago.es_el_dia);
  const cuando = recibido || !pago ? foto.ciclo.proximo_pago : pago.fecha;

  function abrir(siguiente: Modo) {
    setModo(siguiente);
    setMonto(pago?.monto || foto.monto_pago);
    setFecha(pago?.fecha.slice(0, 10) || "");
    setError("");
    setPreguntar(false);
  }

  async function enviar(forzar = false) {
    if (!pago || !modo) return;
    if (modo !== "deshacer" && !forzar && montoMuyBajo(monto)) {
      setPreguntar(true);
      return;
    }
    setOcupado(true);
    setError("");
    try {
      if (modo === "recibir") {
        await api(`/api/v1/ingresos/${pago.id}/confirmar`, { method: "POST", body: JSON.stringify({ monto }) });
      } else if (modo === "editar") {
        await api(`/api/v1/ingresos/${pago.id}`, {
          method: "PATCH",
          body: JSON.stringify({ monto, ...(fecha ? { fecha } : {}) }),
        });
      } else {
        await api(`/api/v1/ingresos/${pago.id}`, { method: "DELETE" });
      }
      setModo(null);
      await alCambiar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No pude guardar el sueldo.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="aviso ft-sueldo">
      <div className="row" style={{ display: "flex", alignItems: "center", gap: 12, justifyContent: "space-between" }}>
        <div>
          <strong>{recibido ? `${nombre} recibido` : `${nombre} por recibir`}</strong>
          <p style={{ margin: "4px 0 0" }}>
            {recibido && pago
              ? `${pesos(pago.monto)} · ${fechaCorta(pago.fecha)}`
              : `${pesos(pago?.monto || foto.monto_pago)} · llega el ${fechaCorta(cuando)}`}
          </p>
          {recibido && <p className="detalle">Próximo: {fechaCorta(foto.ciclo.proximo_pago)}</p>}
        </div>
        {recibido && pago && (
          <AccionesRegistro nombre={nombre} editar={() => abrir("editar")} eliminar={() => abrir("deshacer")} ocupado={ocupado} />
        )}
      </div>
      <Boton onClick={() => abrir("recibir")} disabled={!puede || ocupado} titulo={puede ? `Recibí ${nombre.toLowerCase()}` : `Se activa el ${fechaCorta(cuando)}`}>
        <CalendarCheck size={18} aria-hidden="true" />
        {recibido ? "Ya recibido" : puede ? `Recibí ${nombre.toLowerCase()}` : `Disponible el ${fechaCorta(cuando)}`}
      </Boton>

      {modo && pago && (
        <Editor
          titulo={modo === "recibir" ? `Recibí ${nombre.toLowerCase()}` : modo === "editar" ? `Corregir ${nombre.toLowerCase()}` : `Deshacer ${nombre.toLowerCase()}`}
          cerrar={() => {
            if (!ocupado) setModo(null);
          }}
        >
          {modo === "deshacer" ? (
            <p>
              ¿Deshacer que recibiste {pesos(pago.monto)}? Vuelve a quedar «por recibir» y lo puedes anotar de nuevo.
            </p>
          ) : (
            <>
              <CampoDinero etiqueta="Monto que llegó" value={monto} onChange={setMonto} />
              {modo === "editar" && <Campo etiqueta="Fecha" type="date" value={fecha} onChange={setFecha} />}
            </>
          )}
          {preguntar && (
            <AvisoMontoBajo monto={monto} ocupado={ocupado} cancelar={() => setPreguntar(false)} confirmar={() => void enviar(true)} />
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="ft-form-actions">
            <Boton variante="suave" onClick={() => setModo(null)} disabled={ocupado}>
              Cancelar
            </Boton>
            <Boton
              clase={modo === "deshacer" ? "ft-danger" : ""}
              onClick={() => void enviar()}
              disabled={ocupado || (modo !== "deshacer" && monto <= 0)}
            >
              {ocupado ? "Guardando…" : modo === "deshacer" ? "Deshacer" : modo === "recibir" ? "Confirmar" : "Guardar cambios"}
            </Boton>
          </div>
        </Editor>
      )}
    </section>
  );
}
