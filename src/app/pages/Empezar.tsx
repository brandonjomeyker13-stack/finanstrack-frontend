import { useState } from "react";
import { useNavigate } from "@/app/router-compat";
import { ApiError, api } from "@/app/api";
import { useAuth } from "@/app/auth";
import { marcarTutorialNuevo } from "@/app/tutorial";
import { Calendario } from "@/app/calendario";
import { Boton, Campo, CampoDinero, Screen } from "@/app/ui";

type Frecuencia = "mensual" | "quincenal" | "por_dias";
type Cierre = "semana" | "mes";
type Situacion = "lo_espero" | "ya_llego" | "me_queda";

export function Empezar() {
  const { usuario, recargar } = useAuth();
  const navegar = useNavigate();
  const faltaClave = usuario?.clave_propia === false;
  const pasoPago = faltaClave ? 1 : 0;
  const pasoHoy = pasoPago + 1;
  const pasoColchon = pasoHoy + 1;
  const [paso, setPaso] = useState(0);
  const [nombreCuenta, setNombreCuenta] = useState(usuario?.nombre ?? "");
  const [clave, setClave] = useState("");
  const [frecuencia, setFrecuencia] = useState<Frecuencia>("mensual");
  const [cierre, setCierre] = useState<Cierre>("mes");
  const [dia, setDia] = useState<number | null>(null);
  const [segundo, setSegundo] = useState<number | null>(null);
  const [monto, setMonto] = useState(0);
  const [nombrePago, setNombrePago] = useState("Sueldo");
  const [situacion, setSituacion] = useState<Situacion>("lo_espero");
  const [meQueda, setMeQueda] = useState(0);
  const [colchon, setColchon] = useState(0);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  function validarPaso(): string {
    if (faltaClave && paso === 0) {
      if (!nombreCuenta.trim()) return "Dime cómo te llamas.";
      if (clave.length < 8) return "La contraseña necesita al menos 8 caracteres.";
      return "";
    }
    if (paso === pasoPago) {
      if (frecuencia === "por_dias") return "";
      if (monto <= 0) return "Dime cuánto te pagan.";
      if (!nombrePago.trim()) return "Ponle un nombre a ese pago.";
      if (!dia) return "Elige el día en que te pagan.";
      if (frecuencia === "quincenal") {
        if (!segundo) return "Elige el día del segundo pago.";
        const separacion = segundo - dia;
        if (separacion < 10 || separacion > 20) {
          return "Los dos días tienen que estar separados entre 10 y 20, como el 15 y el 30.";
        }
      }
    }
    return "";
  }

  async function terminar() {
    setError("");
    setOcupado(true);
    const porDias = frecuencia === "por_dias";
    try {
      await api("/api/v1/onboarding", {
        method: "POST",
        body: JSON.stringify({
          frecuencia,
          dia_de_corte: porDias ? (cierre === "semana" ? 7 : 1) : dia,
          segundo_dia_de_corte: frecuencia === "quincenal" ? segundo : null,
          ancla_de_pago: null,
          monto_pago: porDias ? 0 : monto,
          nombre_pago: porDias ? "Lo que entra" : nombrePago.trim(),
          situacion: porDias ? "lo_espero" : situacion,
          me_queda: !porDias && situacion === "me_queda" ? meQueda : null,
          entrado_hoy: porDias ? monto : 0,
          colchon_inicial: colchon,
        }),
      });
      await recargar();
      if (usuario) marcarTutorialNuevo(usuario.id);
      navegar("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No pude guardar eso.");
    } finally {
      setOcupado(false);
    }
  }

  async function guardarClave() {
    setOcupado(true);
    try {
      await api("/api/v1/auth/clave", {
        method: "POST",
        body: JSON.stringify({ nombre: nombreCuenta.trim(), password: clave }),
      });
      await recargar();
      setPaso(0);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No pude guardar tu cuenta.");
    } finally {
      setOcupado(false);
    }
  }

  function seguir() {
    const mensaje = validarPaso();
    if (mensaje) {
      setError(mensaje);
      return;
    }
    setError("");
    if (faltaClave && paso === 0) {
      void guardarClave();
      return;
    }
    if (paso < pasoColchon) setPaso(paso + 1);
    else void terminar();
  }

  return (
    <Screen clase="tarjeta">
      <ol className="pasos">
        {(faltaClave ? ["Cuenta", "Pago", "Hoy", "Colchón"] : ["Pago", "Hoy", "Colchón"]).map((nombre, n) => (
          <li key={nombre} className={n === paso ? "on" : n < paso ? "hecho" : ""}>
            <button type="button" disabled={n > paso} onClick={() => n < paso && setPaso(n)}>
              <span>{n + 1}</span>
              {nombre}
            </button>
          </li>
        ))}
      </ol>
      <div key={paso} className="paso-cuerpo">
      {faltaClave && paso === 0 && (
        <>
          <h1>Tu cuenta ya está abierta</h1>
          <p className="lead">Faltan tu nombre y una contraseña. Luego seguimos con el pago.</p>
          <Campo etiqueta="Cómo te llamas" value={nombreCuenta} onChange={setNombreCuenta} />
          <Campo etiqueta="Contraseña, mínimo 8" type="password" value={clave} onChange={setClave} />
        </>
      )}
      {paso === pasoPago && (
        <>
          <h1>{frecuencia === "por_dias" ? "Te entra por días" : "Tu pago, fijo y en fecha"}</h1>
          <p className="lead">
            {frecuencia === "por_dias"
              ? "No hay un sueldo fijo. Anotas lo que te entra y se reparte en las mismas bolsas."
              : "Lo mismo, cada cierto tiempo exacto. Con eso armamos el periodo."}
          </p>
          <p className="rotulo" style={{ marginTop: 18 }}>
            ¿Cada cuánto te entra?
          </p>
          <div className="chips">
            {(
              [
                ["mensual", "Cada mes"],
                ["quincenal", "Cada quincena"],
                ["por_dias", "Por días"],
              ] as const
            ).map(([id, texto]) => (
              <button
                key={id}
                type="button"
                className={frecuencia === id ? "chip on" : "chip"}
                onClick={() => setFrecuencia(id)}
              >
                {texto}
              </button>
            ))}
          </div>
          {frecuencia === "por_dias" ? (
            <>
              <p className="rotulo" style={{ marginTop: 18 }}>
                ¿Cuándo cierra el periodo?
              </p>
              <div className="chips">
                {(
                  [
                    ["semana", "Cada semana"],
                    ["mes", "Cada mes"],
                  ] as const
                ).map(([id, texto]) => (
                  <button
                    key={id}
                    type="button"
                    className={cierre === id ? "chip on" : "chip"}
                    onClick={() => setCierre(id)}
                  >
                    {texto}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <Campo etiqueta="Cómo le dices a ese pago" value={nombrePago} onChange={setNombrePago} />
              <CampoDinero etiqueta="Cuánto es, exacto" value={monto} onChange={setMonto} />
              <Calendario
                modo="dia"
                etiqueta={frecuencia === "quincenal" ? "Primer día" : "Día en que te pagan"}
                value={dia}
                onChange={setDia}
              />
              {frecuencia === "quincenal" && (
                <Calendario modo="dia" etiqueta="Segundo día" value={segundo} onChange={setSegundo} />
              )}
            </>
          )}
        </>
      )}
      {paso === pasoHoy && frecuencia === "por_dias" && (
        <>
          <h1>¿Cuánto te entró hoy?</h1>
          <p className="lead">Si todavía no te ha entrado nada, déjalo en cero. Mañana lo anotas en Movimientos.</p>
          <CampoDinero etiqueta="Lo de hoy" value={monto} onChange={setMonto} />
        </>
      )}
      {paso === pasoHoy && frecuencia !== "por_dias" && (
        <>
          <h1>¿Ya está en tu cuenta?</h1>
          <p className="lead">Si ya gastaste una parte, no inventamos el sueldo entero.</p>
          {(
            [
              ["lo_espero", "Todavía no llega", "Lo anoto como esperado. No entra al disponible."],
              ["ya_llego", "Ya llegó y no he gastado", "Repartimos el monto completo."],
              ["me_queda", "Ya llegó, pero ya gasté", "Me dices cuánto te queda hoy."],
            ] as const
          ).map(([id, titulo, texto]) => (
            <button
              key={id}
              type="button"
              className={situacion === id ? "opcion on" : "opcion"}
              onClick={() => setSituacion(id)}
            >
              <strong>{titulo}</strong>
              <span>{texto}</span>
            </button>
          ))}
          {situacion === "me_queda" && (
            <CampoDinero etiqueta="¿Cuánto te queda hoy?" value={meQueda} onChange={setMeQueda} />
          )}
        </>
      )}
      {paso === pasoColchon && (
        <>
          <h1>¿Tienes un colchón?</h1>
          <p className="lead">Plata guardada para un golpe. Si no tienes, déjalo en cero y sigue.</p>
          <CampoDinero etiqueta="Lo que ya tienes guardado" value={colchon} onChange={setColchon} />
        </>
      )}
      {error && <p className="error">{error}</p>}
      <Boton onClick={seguir} disabled={ocupado}>
        {ocupado ? "Guardando…" : paso === pasoColchon ? "Empezar" : "Seguir"}
      </Boton>
      {paso > 0 && (
        <Boton variante="suave" onClick={() => setPaso(paso - 1)} disabled={ocupado}>
          Atrás
        </Boton>
      )}
      </div>
    </Screen>
  );
}
