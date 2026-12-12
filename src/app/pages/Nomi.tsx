import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@/app/router-compat";
import { Microphone, PaperPlaneRight, Stop } from "@phosphor-icons/react";
import { ApiError, api } from "@/app/api";
import { clasificarGasto } from "@/app/clasificar";
import { AvisoMontoBajo, montoMuyBajo } from "@/app/crud";
import { categorias } from "@/app/finance";
import { Boton, Campo, CampoDinero, Screen } from "@/app/ui";

type Propuesta = {
  intencion: "gasto" | "ingreso" | "cartera" | "respuesta";
  frase: string;
  se_puede_guardar: boolean;
  nivel: string | null;
  confirmar_ingreso_id?: string | null;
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

const SILENCIO_MS = 5000;

function oirSilencio(stream: MediaStream, alCallar: () => void) {
  const Ctx = window.AudioContext;
  let huboVoz = false;
  if (!Ctx) return { cerrar: () => {}, dijoAlgo: () => true };
  const audio = new Ctx();
  const fuente = audio.createMediaStreamSource(stream);
  const analizador = audio.createAnalyser();
  analizador.fftSize = 2048;
  fuente.connect(analizador);
  const datos = new Uint8Array(analizador.fftSize);
  let ruido = 0.01;
  let calladoDesde = performance.now();
  let cerrado = false;
  void audio.resume();
  const reloj = window.setInterval(() => {
    analizador.getByteTimeDomainData(datos);
    let suma = 0;
    for (let i = 0; i < datos.length; i++) {
      const valor = (datos[i] - 128) / 128;
      suma += valor * valor;
    }
    const rms = Math.sqrt(suma / datos.length);
    if (rms < ruido * 1.5) ruido = ruido * 0.95 + rms * 0.05;
    if (rms > Math.max(0.02, ruido * 2.2)) {
      huboVoz = true;
      calladoDesde = performance.now();
    } else if (performance.now() - calladoDesde >= SILENCIO_MS) {
      cerrar();
      alCallar();
    }
  }, 200);
  function cerrar() {
    if (cerrado) return;
    cerrado = true;
    window.clearInterval(reloj);
    fuente.disconnect();
    void audio.close();
  }
  return { cerrar, dijoAlgo: () => huboVoz };
}

export function PanelNomi({ onListo }: { onListo?: () => void }) {
  const navegar = useNavigate();
  const grabadora = useRef<MediaRecorder | null>(null);
  const cerrarOido = useRef<(() => void) | null>(null);
  const [texto, setTexto] = useState("");
  const [propuesta, setPropuesta] = useState<Propuesta | null>(null);
  const [monto, setMonto] = useState(0);
  const [descripcion, setDescripcion] = useState("");
  const [categoria, setCategoria] = useState("variable");
  const [explicacion, setExplicacion] = useState("");
  const [grabando, setGrabando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [preguntar, setPreguntar] = useState(false);

  useEffect(() => {
    if (!propuesta?.gasto) return;
    const bolsa = clasificarGasto(descripcion);
    if (bolsa) setCategoria(bolsa);
  }, [descripcion, propuesta]);

  useEffect(() => {
    return () => {
      cerrarOido.current?.();
      if (grabadora.current?.state === "recording") grabadora.current.stop();
    };
  }, []);

  function tomar(data: Propuesta) {
    setPropuesta(data);
    const base = data.gasto || data.ingreso || data.movimiento;
    setMonto(base?.monto ?? 0);
    setDescripcion(base?.descripcion ?? "");
    setCategoria(data.gasto?.categoria || "variable");
    setExplicacion("");
    setError("");
    setPreguntar(false);
  }

  async function entender() {
    if (ocupado || grabando || texto.trim().length < 2) return;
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
    let porSilencio = false;
    const oido = oirSilencio(stream, () => {
      porSilencio = true;
      if (rec.state === "recording") rec.stop();
    });
    cerrarOido.current = oido.cerrar;
    const tope = window.setTimeout(() => {
      if (rec.state === "recording") rec.stop();
    }, 20000);
    rec.onstop = () => {
      window.clearTimeout(tope);
      oido.cerrar();
      cerrarOido.current = null;
      stream.getTracks().forEach((pista) => pista.stop());
      setGrabando(false);
      if (porSilencio && !oido.dijoAlgo()) {
        setError("No te oí. Vuelve a hablar cuando pulses el micrófono.");
        return;
      }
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
  }

  async function guardar(forzar = false) {
    if (!propuesta) return;
    if (!forzar && montoMuyBajo(monto)) {
      setPreguntar(true);
      return;
    }
    setPreguntar(false);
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
            categoria,
            explicacion: propuesta.nivel === "rompe_total" ? explicacion.trim() : null,
            origen: propuesta.nivel === "rompe_total" ? "desconocido" : null,
          }),
        });
      } else if (propuesta.ingreso && propuesta.confirmar_ingreso_id) {
        // Es el sueldo del periodo: se confirma el pago esperado, no se crea otro ingreso.
        await api(`/api/v1/ingresos/${propuesta.confirmar_ingreso_id}/confirmar`, {
          method: "POST",
          body: JSON.stringify({ monto }),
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
      setPropuesta(null);
      setTexto("");
      if (onListo) onListo();
      else navegar("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No pude guardarlo.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="ft-nomi">
      <form
        className="ft-nomi-barra"
        onSubmit={(e) => {
          e.preventDefault();
          void entender();
        }}
      >
        <span className="ft-nomi-nombre">Nomi</span>
        <input
          value={texto}
          maxLength={500}
          placeholder="Almuerzo 18 mil, o ¿me alcanza el viaje?"
          aria-label="Dile algo a Nomi"
          onChange={(e) => setTexto(e.target.value)}
        />
        
        <Boton type="submit" clase="ft-icon-button" disabled={ocupado || grabando || texto.trim().length < 2} titulo="Enviar">
          <PaperPlaneRight size={20} aria-hidden="true" />
        </Boton>
      </form>
      {grabando && <p className="detalle">Grabando… se cierra sola si te quedas 5 segundos en silencio.</p>}
      {ocupado && !grabando && !propuesta && <p className="detalle">Nomi está pensando…</p>}
      {propuesta && (
        <div className="aviso">
          <p style={{ marginTop: 0 }}>{propuesta.frase}</p>
          {propuesta.se_puede_guardar && (
            <>
              <CampoDinero etiqueta="Monto" value={monto} onChange={setMonto} />
              <Campo etiqueta="Cómo queda anotado" value={descripcion} onChange={setDescripcion} />
              {propuesta.gasto && (
                <div className="chips">
                  {(["variable", "gustos", "obligatorio", "deuda_extra", "colchon"] as const).map((id) => (
                    <Boton
                      key={id}
                      type="button"
                      clase={categoria === id ? "chip on" : "chip"}
                      seleccionado={categoria === id}
                      onClick={() => setCategoria(id)}
                    >
                      {categorias[id]}
                    </Boton>
                  ))}
                </div>
              )}
              {propuesta.nivel === "rompe_total" && (
                <label className="campo">
                  <span>No cabe en lo que queda. Cuéntalo en una frase</span>
                  <textarea value={explicacion} maxLength={280} onChange={(e) => setExplicacion(e.target.value)} />
                </label>
              )}
              {preguntar && (
                <AvisoMontoBajo monto={monto} ocupado={ocupado} cancelar={() => setPreguntar(false)} confirmar={() => void guardar(true)} />
              )}
              <Boton onClick={() => void guardar()} disabled={ocupado || monto <= 0 || !descripcion.trim()}>
                Confirmar y anotar
              </Boton>
            </>
          )}
        </div>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  );
}

export function Nomi() {
  return (
    <Screen conNav clase="ft-gastar">
      <p className="kicker">Nada se guarda solo</p>
      <h1>Nomi</h1>
      <p className="detalle">Un gasto, un ingreso, un movimiento de cartera, o una pregunta del mes.</p>
      <PanelNomi />
    </Screen>
  );
}
