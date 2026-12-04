import { useRef, useState } from "react";
import { useNavigate } from "@/app/router-compat";
import { Microphone, Stop } from "@phosphor-icons/react";
import { ApiError, api } from "@/app/api";
import { Boton, Campo, CampoDinero, Screen } from "@/app/ui";

type Propuesta = {
  intencion: "gasto" | "ingreso" | "cartera" | "respuesta";
  frase: string;
  se_puede_guardar: boolean;
  nivel: string | null;
  gasto: { monto: number; descripcion: string; categoria: string; fecha: string | null } | null;
  ingreso: { monto: number; descripcion: string; fecha: string | null; confirmado: boolean } | null;
  movimiento: {
    tipo: "entrada" | "salida" | "transferencia";
    monto: number;
    fecha: string;
    descripcion: string;
    cartera_id: string;
    destino_id: string | null;
  } | null;
};

export function Nomi() {
  const navegar = useNavigate();
  const grabadora = useRef<MediaRecorder | null>(null);
  const [texto, setTexto] = useState("");
  const [propuesta, setPropuesta] = useState<Propuesta | null>(null);
  const [monto, setMonto] = useState(0);
  const [descripcion, setDescripcion] = useState("");
  const [explicacion, setExplicacion] = useState("");
  const [grabando, setGrabando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  function tomar(data: Propuesta) {
    setPropuesta(data);
    const base = data.gasto || data.ingreso || data.movimiento;
    setMonto(base?.monto ?? 0);
    setDescripcion(base?.descripcion ?? "");
    setExplicacion("");
    setError("");
  }

  async function entender() {
    setOcupado(true);
    setError("");
    try {
      tomar(await api<Propuesta>("/api/v1/ia/texto", { method: "POST", body: JSON.stringify({ texto }) }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No pude entenderlo.");
    } finally {
      setOcupado(false);
    }
  }

  async function hablar() {
    if (grabadora.current && grabadora.current.state === "recording") {
      grabadora.current.stop();
      return;
    }
    setError("");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("No pude usar el micrófono. Revisa el permiso del navegador.");
      return;
    }
    const mime = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4";
    const rec = new MediaRecorder(stream, { mimeType: mime });
    const trozos: Blob[] = [];
    rec.ondataavailable = (evento) => {
      if (evento.data.size > 0) trozos.push(evento.data);
    };
    rec.onstop = () => {
      stream.getTracks().forEach((pista) => pista.stop());
      setGrabando(false);
      const archivo = new Blob(trozos, { type: mime });
      const form = new FormData();
      form.append("archivo", archivo, mime === "audio/mp4" ? "frase.m4a" : "frase.webm");
      setOcupado(true);
      api<Propuesta>("/api/v1/ia/audio", { method: "POST", body: form })
        .then(tomar)
        .catch((err: unknown) => setError(err instanceof ApiError ? err.message : "No pude oír eso."))
        .finally(() => setOcupado(false));
    };
    grabadora.current = rec;
    rec.start();
    setGrabando(true);
    window.setTimeout(() => {
      if (rec.state === "recording") rec.stop();
    }, 20000);
  }

  async function guardar() {
    if (!propuesta) return;
    setOcupado(true);
    setError("");
    try {
      if (propuesta.gasto) {
        await api("/api/v1/gastos", {
          method: "POST",
          body: JSON.stringify({
            ...propuesta.gasto,
            monto,
            descripcion,
            explicacion: propuesta.nivel === "rompe_total" ? explicacion.trim() : null,
            origen: propuesta.nivel === "rompe_total" ? "desconocido" : null,
          }),
        });
      } else if (propuesta.ingreso) {
        await api("/api/v1/ingresos", {
          method: "POST",
          body: JSON.stringify({ ...propuesta.ingreso, monto, descripcion, confirmado: true }),
        });
      } else if (propuesta.movimiento) {
        await api("/api/v1/carteras/movimientos", {
          method: "POST",
          body: JSON.stringify({ ...propuesta.movimiento, monto, descripcion }),
        });
      }
      navegar("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No pude guardarlo.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Screen conNav clase="ft-gastar">
      <p className="kicker">Nada se guarda solo</p>
      <h1>Nomi</h1>
      <p className="detalle">Un gasto, un ingreso, un movimiento de cartera, o una pregunta del mes.</p>
      <label className="campo">
        <span>La frase</span>
        <textarea
          value={texto}
          maxLength={500}
          placeholder="Almuerzo 18 mil. Me consignaron 200 mil en Nequi. ¿Me alcanza el viaje?"
          onChange={(e) => setTexto(e.target.value)}
        />
      </label>
      <div className="chips" style={{ marginTop: 12 }}>
        <Boton onClick={() => void entender()} disabled={ocupado || grabando || texto.trim().length < 2}>
          {ocupado && !grabando ? "Entendiendo…" : "Entender"}
        </Boton>
        <Boton variante="suave" onClick={() => void hablar()} disabled={ocupado && !grabando} titulo={grabando ? "Parar" : "Hablar"}>
          {grabando ? <Stop size={20} aria-hidden="true" /> : <Microphone size={20} aria-hidden="true" />}
          {grabando ? "Parar" : "Hablar"}
        </Boton>
      </div>

      {propuesta && (
        <section className="aviso" style={{ marginTop: 16 }}>
          <p style={{ marginTop: 0 }}>{propuesta.frase}</p>
          {propuesta.se_puede_guardar && (
            <>
              <CampoDinero etiqueta="Monto" value={monto} onChange={setMonto} />
              <Campo etiqueta="Cómo queda anotado" value={descripcion} onChange={setDescripcion} />
              {propuesta.nivel === "rompe_total" && (
                <label className="campo">
                  <span>No cabe en lo que queda. Cuéntalo en una frase</span>
                  <textarea value={explicacion} maxLength={280} onChange={(e) => setExplicacion(e.target.value)} />
                </label>
              )}
              <Boton onClick={() => void guardar()} disabled={ocupado || monto <= 0 || !descripcion.trim()}>
                Confirmar y anotar
              </Boton>
            </>
          )}
        </section>
      )}
      {error && <p className="error">{error}</p>}
    </Screen>
  );
}
