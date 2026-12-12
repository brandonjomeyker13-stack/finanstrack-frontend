import { useEffect, useState } from "react";
import { Link, useNavigate } from "@/app/router-compat";
import { ArrowRight, CalendarBlank, Plus } from "@phosphor-icons/react";
import { ApiError, api, type Informe, type Presupuesto } from "@/app/api";
import { fechaCorta, pesos } from "@/app/format";
import { Boton, Cargando, Screen } from "@/app/ui";
import { PanelNomi } from "@/app/pages/Nomi";

const FRECUENCIA: Record<string, string> = {
  mensual: "cada mes",
  quincenal: "cada quincena",
  catorcenal: "cada 14 días",
  por_dias: "por días",
};

const CUANDO: Record<string, string> = {
  manana: "Mañana",
  hoy: "Hoy",
  vencido: "Venció",
};

export function Inicio() {
  const navegar = useNavigate();
  const [foto, setFoto] = useState<Presupuesto | null>(null);
  const [informe, setInforme] = useState<Informe | null>(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function cargar() {
    setError("");
    try {
      const [periodo, resumen] = await Promise.all([
        api<Presupuesto>("/api/v1/presupuesto"),
        api<Informe>("/api/v1/informe"),
      ]);
      setFoto(periodo);
      setInforme(resumen);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No pude cargar tu periodo.");
    }
  }

  useEffect(() => {
    void cargar();
  }, []);

  async function confirmar() {
    if (!foto?.pago_fijo) return;
    setOcupado(true);
    try {
      await api(`/api/v1/ingresos/${foto.pago_fijo.id}/confirmar`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      await cargar();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No pude confirmar el pago.");
    } finally {
      setOcupado(false);
    }
  }

  if (!foto && !error) {
    return (
      <Screen conNav>
        <Cargando />
      </Screen>
    );
  }

  const espera = foto?.estado === "esperando_pago";
  const mal = foto?.estado === "pasaste" || foto?.estado === "no_alcanza";
  const primer = foto?.nombre.split(" ")[0] || "";

  return (
    <Screen conNav clase="ft-inicio">
      <div className="top">
        <div>
          <p className="kicker">Tu dinero, al día</p>
          <h1>{primer ? `Hola, ${primer}` : "Tu resumen"}</h1>
          {foto && (
            <p className="muted small" style={{ margin: "4px 0 0" }}>
              {fechaCorta(foto.ciclo.inicio)} – {fechaCorta(foto.ciclo.fin)} · {FRECUENCIA[foto.ciclo.frecuencia]}
            </p>
          )}
        </div>
        <Link to="/gastar" className="ft-accion">
          <Plus size={18} aria-hidden="true" />
          <span>Anotar gasto</span>
        </Link>
      </div>

      <PanelNomi onListo={() => void cargar()} />

      {error && <p className="error">{error}</p>}

      <section className="ft-bloque">
        <h2>{foto?.ciclo.frecuencia === "por_dias" ? "Lo que tienes" : "Este periodo"}</h2>
      {informe && informe.recordatorios.length > 0 && (
        <section className="aviso">
          <strong>Por vencer</strong>
          {informe.recordatorios.map((aviso) => (
            <p key={`${aviso.tipo}-${aviso.id}`}>
              {CUANDO[aviso.cuando] || "Pronto"} · {aviso.nombre} · {pesos(aviso.monto)} · {fechaCorta(aviso.vence)}
            </p>
          ))}
        </section>
      )}

      {foto && espera && foto.ciclo.frecuencia === "por_dias" && (
        <section className="hero espera">
          <p className="eyebrow">Todavía no entra plata</p>
          <p className="sub">{foto.frase}</p>
          <p className="sub">Te sobra en total {pesos(foto.disponible_para_gastar)}.</p>
          <Boton onClick={() => navegar("/movimientos")}>Anotar lo que entró</Boton>
        </section>
      )}

      {foto && espera && foto.ciclo.frecuencia !== "por_dias" && (
        <section className="hero espera">
          <p className="eyebrow">{foto.nombre_pago} por llegar</p>
          <p className="numero">{pesos(foto.pago_fijo?.monto || foto.monto_pago)}</p>
          <p className="sub">{foto.frase}</p>
          <p className="sub">Te sobra en total {pesos(foto.disponible_para_gastar)}.</p>
          {foto.pago_fijo && (
            <Boton onClick={() => void confirmar()} disabled={ocupado}>
              {ocupado ? "Anotando…" : "Ya me llegó"}
            </Boton>
          )}
        </section>
      )}

      {foto && !espera && (
        <section className="hero">
          <p className="eyebrow">
            {foto.ciclo.frecuencia === "por_dias" ? "Lo que tienes para gastar" : "Dinero libre de este periodo"}
          </p>
          <p className={mal ? "numero malo" : "numero"}>{pesos(foto.disponible_para_gastar)}</p>
          {foto.ciclo.frecuencia === "por_dias" ? (
            <p className="sub">Lo que anotes de ingreso se suma. Lo que gastes sale de aquí.</p>
          ) : (
            <>
              <p className="ft-daily-amount">
                <strong>{pesos(foto.por_dia)}</strong> para gastar hoy
              </p>
              <p className="sub">
                {foto.disponible_para_gastar > 0
                  ? `${pesos(foto.disponible_para_gastar)} para ${foto.ciclo.dias_restantes} días`
                  : foto.frase}
              </p>
            </>
          )}
          <div className="ft-hero-pie">
            {foto.ciclo.frecuencia !== "por_dias" && (
            <span>
              <CalendarBlank size={17} aria-hidden="true" />
              {foto.ciclo.dias_restantes} días restantes
            </span>
            )}
            <Link to="/gastar">
              Anotar gasto <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}
      {foto?.pago_fijo && !foto.pago_fijo.confirmado && !espera && foto.ciclo.frecuencia !== "por_dias" && (
        <section className="aviso">
          <strong>{foto.pago_fijo.nombre} por recibir</strong>
          <p>{pesos(foto.pago_fijo.monto)} · {fechaCorta(foto.pago_fijo.fecha)}</p>
          <Boton onClick={() => void confirmar()} disabled={ocupado}>
            {ocupado ? "Anotando…" : "Ya me llegó"}
          </Boton>
        </section>
      )}      
      {foto && foto.frase && !espera && foto.estado !== "en_orden" && (
        <div className={mal ? "aviso malo" : "aviso"}>
          <strong>{foto.estado === "ajustado" ? "Hubo que achicar" : "Ojo"}</strong>
          <p>{foto.frase}</p>
          {foto.faltante > 0 && <p>Faltan {pesos(foto.faltante)} para cubrir lo fijo.</p>}
        </div>
      )}
      {foto &&
        foto.ajustes.map((ajuste) => (
          <p key={ajuste.bolsa} className="detalle">
            {ajuste.nombre}: se recortaron {pesos(ajuste.monto)}.
          </p>
        ))}
      </section>

      <Boton clase="ft-bottom-action" onClick={() => navegar("/gastar")}>
        <Plus size={20} aria-hidden="true" />
        Anotar un gasto
      </Boton>
    </Screen>
  );
}
