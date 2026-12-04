import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Link } from "@/app/router-compat";
import { api, ApiError, type Gasto } from "./api";
import { pesos } from "./format";
import { resumenMes } from "./finance";
import { Boton, Cargando } from "./ui";

type CifrasMes = { ganado: number; gastado: number; diferencia: number };

export function Estadisticas() {
  const [mes, setMes] = useState("");
  const [gastos, setGastos] = useState<Gasto[] | null>(null);
  const [cifras, setCifras] = useState<CifrasMes | null>(null);
  const [error, setError] = useState("");

  async function cargar() {
    setError("");
    try {
      setGastos(await api<Gasto[]>("/api/v1/gastos?todos=true"));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No pude cargar las gráficas.");
    }
  }

  useEffect(() => {
    const hoy = new Date();
    setMes(`${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`);
    void cargar();
  }, []);

  useEffect(() => {
    if (!mes) return;
    let vivo = true;
    api<CifrasMes>(`/api/v1/reporte?mes=${mes}`)
      .then((data) => {
        if (vivo) setCifras(data);
      })
      .catch(() => {
        if (vivo) setCifras(null);
      });
    return () => {
      vivo = false;
    };
  }, [mes]);

  const datos = resumenMes(gastos || [], mes);
  const quedo = (cifras?.diferencia || 0) >= 0;

  return (
    <section className="ft-estadisticas">
      <div className="ft-section-head">
        <h2>Este mes</h2>
        <div className="ft-reporte-acceso">
          <label className="ft-mes">
            <span className="sr-only">Mes de gastos</span>
            <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
          </label>
          <Link to={`/reporte?mes=${mes}`}>Imprimir el mes</Link>
        </div>
      </div>
      {error ? (
        <div className="error" role="alert">
          {error}
          <Boton variante="suave" onClick={() => void cargar()}>
            Reintentar
          </Boton>
        </div>
      ) : gastos === null ? (
        <Cargando />
      ) : (
        <>
          {cifras && (
            <div className="ft-reporte-cifras">
              <p>
                <span>Entró</span>
                <strong>{pesos(cifras.ganado)}</strong>
              </p>
              <p>
                <span>Salió</span>
                <strong>{pesos(cifras.gastado)}</strong>
              </p>
              <p>
                <span>{quedo ? "Quedó" : "Se pasó"}</span>
                <strong>{pesos(Math.abs(cifras.diferencia))}</strong>
              </p>
            </div>
          )}
          {datos.total === 0 ? (
            <p className="vacio">No hay gastos registrados en este mes.</p>
          ) : (
            <div className="ft-charts">
              <div>
                <h3>Por categoría</h3>
                <div className="ft-category-bars">
                  {datos.porCategoria
                    .filter((c) => c.monto > 0)
                    .sort((a, b) => b.monto - a.monto)
                    .map((c) => (
                      <div key={c.id} className={`ft-color-${c.id}`}>
                        <div className="row">
                          <span>{c.nombre}</span>
                          <strong>{pesos(c.monto)}</strong>
                        </div>
                        <progress value={c.monto} max={datos.total} aria-label={c.nombre} />
                        <small>{Math.round((c.monto / datos.total) * 100)}% del mes</small>
                      </div>
                    ))}
                </div>
              </div>
              <div>
                <h3>Gastos por día</h3>
                <div className="ft-day-chart" role="img" aria-label="Gráfica de gastos por día del mes">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={datos.porDia}>
                      <CartesianGrid stroke="var(--ft-border)" vertical={false} />
                      <XAxis dataKey="dia" tick={{ fill: "var(--ft-muted)", fontSize: 11 }} tickLine={false} axisLine={false} interval={4} />
                      <YAxis
                        tick={{ fill: "var(--ft-muted)", fontSize: 11 }}
                        tickFormatter={(n) => `${Math.round(Number(n) / 1000)}k`}
                        tickLine={false}
                        axisLine={false}
                        width={46}
                      />
                      <Tooltip
                        formatter={(v) => [pesos(Number(v)), "Gastado"]}
                        labelFormatter={(v) => `Día ${v}`}
                        contentStyle={{ background: "var(--ft-surface)", borderColor: "var(--ft-border)", color: "var(--ft-ink)", borderRadius: 8 }}
                        cursor={{ fill: "var(--ft-soft)" }}
                      />
                      <Bar dataKey="monto" fill="var(--ft-primary)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <details>
                  <summary>Ver cifras por día</summary>
                  <div className="ft-day-list">
                    {datos.porDia
                      .filter((d) => d.monto > 0)
                      .map((d) => (
                        <p key={d.dia}>
                          Día {d.dia}
                          <strong>{pesos(d.monto)}</strong>
                        </p>
                      ))}
                  </div>
                </details>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
