import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Link } from "@/app/router-compat";
import { api, ApiError, type Gasto } from "./api";
import { pesos } from "./format";
import { resumenMes, resumenPorAnio, resumenPorMes } from "./finance";
import { Boton, Cargando } from "./ui";

type Vista = "dia" | "mes" | "anio";

type CifrasMes = { ganado: number; gastado: number; diferencia: number };

export function Estadisticas() {
  const [mes, setMes] = useState("");
  const [gastos, setGastos] = useState<Gasto[] | null>(null);
  const [cifras, setCifras] = useState<CifrasMes | null>(null);
  const [error, setError] = useState("");
  const [vista, setVista] = useState<Vista>("dia");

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
  const anio = mes.slice(0, 4);
  const meses = resumenPorMes(gastos || [], anio || String(new Date().getFullYear()));
  const anios = resumenPorAnio(gastos || []);
  const quedo = (cifras?.diferencia || 0) >= 0;
  const grafica =
    vista === "dia"
      ? { titulo: "Gastos por día", datos: datos.porDia, clave: "dia", intervalo: 4, nota: (v: string | number) => `Día ${v}` }
      : vista === "mes"
        ? { titulo: `Gastos de ${anio}`, datos: meses.porMes, clave: "nombre", intervalo: 0, nota: (v: string | number) => String(v) }
        : { titulo: "Gastos por año", datos: anios.porAnio, clave: "anio", intervalo: 0, nota: (v: string | number) => String(v) };
  const vacia =
    vista === "dia" ? datos.total === 0 : vista === "mes" ? meses.total === 0 : anios.total === 0;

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
          <div className="ft-charts">
            <div>
              <h3>Por categoría</h3>
              {datos.total === 0 ? (
                <p className="vacio">Este mes no hay gastos.</p>
              ) : (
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
              )}
            </div>
            <div>
              <div className="ft-mode-tabs" role="tablist" aria-label="Periodo de la gráfica">
                {(
                  [
                    ["dia", "Por día"],
                    ["mes", "Por mes"],
                    ["anio", "Por año"],
                  ] as const
                ).map(([id, nombre]) => (
                  <Boton key={id} variante="suave" seleccionado={vista === id} onClick={() => setVista(id)}>
                    {nombre}
                  </Boton>
                ))}
              </div>
              <h3>{grafica.titulo}</h3>
              {vacia ? (
                <p className="vacio">No hay gastos en este periodo.</p>
              ) : (
                <div className="ft-day-chart" role="img" aria-label={grafica.titulo}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={grafica.datos}>
                      <CartesianGrid stroke="var(--ft-border)" vertical={false} />
                      <XAxis
                        dataKey={grafica.clave}
                        tick={{ fill: "var(--ft-muted)", fontSize: 11 }}
                        tickLine={false}
                        axisLine={false}
                        interval={grafica.intervalo}
                      />
                      <YAxis
                        tick={{ fill: "var(--ft-muted)", fontSize: 11 }}
                        tickFormatter={(n) => `${Math.round(Number(n) / 1000)}k`}
                        tickLine={false}
                        axisLine={false}
                        width={46}
                      />
                      <Tooltip
                        formatter={(v) => [pesos(Number(v)), "Gastado"]}
                        labelFormatter={(v) => grafica.nota(v ?? "")}
                        contentStyle={{ background: "var(--ft-surface)", borderColor: "var(--ft-border)", color: "var(--ft-ink)", borderRadius: 8 }}
                        cursor={{ fill: "var(--ft-soft)" }}
                      />
                      <Bar dataKey="monto" fill="var(--ft-primary)" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
              {vista === "dia" && datos.mayorDia.monto > 0 && (
                <p className="detalle">El día {datos.mayorDia.dia} fue el más alto, {pesos(datos.mayorDia.monto)}.</p>
              )}
              {vista === "mes" && meses.mayor && (
                <p className="detalle">
                  {meses.mayor.nombre.replace(/^./, (letra) => letra.toUpperCase())} fue el más alto, {pesos(meses.mayor.monto)}. En el año, {pesos(meses.total)}.
                </p>
              )}
              {vista === "anio" && anios.mayor && (
                <p className="detalle">
                  {anios.mayor.anio} fue el más alto, {pesos(anios.mayor.monto)}. En total, {pesos(anios.total)}.
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
