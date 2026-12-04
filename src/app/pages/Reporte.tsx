import { useEffect, useState } from "react";
import { Link } from "@/app/router-compat";
import { Printer } from "@phosphor-icons/react";
import { ApiError, api } from "@/app/api";
import { useAuth } from "@/app/auth";
import { pesos } from "@/app/format";
import { Boton, Cargando, Screen } from "@/app/ui";

type Linea = { nombre: string; monto: number };
type ReporteMes = {
  mes: string;
  titulo: string;
  ganado: number;
  gastado: number;
  diferencia: number;
  dia_mayor: number | null;
  monto_dia: number;
  categoria_mayor: string | null;
  monto_categoria: number;
  categorias: Linea[];
  consejos: string[];
};

function mesInicial() {
  const pedido = new URLSearchParams(window.location.search).get("mes") || "";
  if (/^\d{4}-\d{2}$/.test(pedido)) return pedido;
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
}

export function Reporte() {
  const { usuario } = useAuth();
  const [mes, setMes] = useState(mesInicial);
  const [reporte, setReporte] = useState<ReporteMes | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let vivo = true;
    setReporte(null);
    setError("");
    api<ReporteMes>(`/api/v1/reporte?mes=${mes}`)
      .then((data) => {
        if (vivo) setReporte(data);
      })
      .catch((err: unknown) => {
        if (vivo) setError(err instanceof ApiError ? err.message : "No pude armar el reporte.");
      });
    return () => {
      vivo = false;
    };
  }, [mes]);

  const quedo = (reporte?.diferencia || 0) >= 0;

  return (
    <Screen conNav clase="ft-reporte-pagina">
      <div className="no-imprimir ft-reporte-controles">
        <Link to="/">Volver a Hoy</Link>
        <label className="ft-mes">
          <span className="sr-only">Mes</span>
          <input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />
        </label>
        <Boton onClick={() => window.print()} disabled={!reporte}>
          <Printer size={18} aria-hidden="true" />
          Imprimir o guardar PDF
        </Boton>
      </div>
      {error && <p className="error">{error}</p>}
      {!reporte && !error && <Cargando />}
      {reporte && (
        <article className="ft-reporte">
          <p className="kicker">Finanstrack</p>
          <h1>Reporte de {reporte.titulo}</h1>
          {usuario && <p className="detalle">{usuario.nombre}</p>}
          <p className="detalle">Son tus anotaciones del mes, no un extracto del banco.</p>
          <div className="ft-reporte-cifras">
            <p>
              <span>Entró</span>
              <strong>{pesos(reporte.ganado)}</strong>
            </p>
            <p>
              <span>Salió</span>
              <strong>{pesos(reporte.gastado)}</strong>
            </p>
            <p>
              <span>{quedo ? "Quedó" : "Se pasó"}</span>
              <strong>{pesos(Math.abs(reporte.diferencia))}</strong>
            </p>
          </div>
          <div className="ft-reporte-cuerpo">
            <div>
              <h2>El día más alto</h2>
              <p>
                {reporte.dia_mayor
                  ? `El día ${reporte.dia_mayor} gastaste ${pesos(reporte.monto_dia)}.`
                  : "Este mes no hay gastos anotados."}
              </p>
              <h2>En qué se fue más</h2>
              <p>
                {reporte.categoria_mayor
                  ? `${reporte.categoria_mayor}, ${pesos(reporte.monto_categoria)}.`
                  : "No hay una bolsa que destacar."}
              </p>
              {reporte.categorias.length > 0 && (
                <ul className="ft-reporte-bolsas">
                  {reporte.categorias.map((linea) => (
                    <li key={linea.nombre}>
                      <span>{linea.nombre}</span>
                      <strong>{pesos(linea.monto)}</strong>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h2>Para tener en cuenta</h2>
              <ul>
                {reporte.consejos.map((frase) => (
                  <li key={frase}>{frase}</li>
                ))}
              </ul>
            </div>
          </div>
        </article>
      )}
    </Screen>
  );
}
