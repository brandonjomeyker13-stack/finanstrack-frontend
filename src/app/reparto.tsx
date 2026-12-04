import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@/app/router-compat";
import { ArrowRight, PiggyBank } from "@phosphor-icons/react";
import { api, type Bolsa, type Informe, type Presupuesto } from "@/app/api";
import { pesos } from "@/app/format";
import { Distribucion, IconoBolsa } from "@/app/dashboard";

function conColchon(foto: Presupuesto): Bolsa[] {
  return [
    ...foto.bolsas,
    {
      id: "colchon",
      nombre: "Colchón",
      detalle: "No se gasta. Se guarda para un golpe",
      porcentaje: foto.colchon.porcentaje,
      asignado: foto.colchon.aporte_del_ciclo,
      gastado: 0,
      disponible: foto.colchon.saldo,
    },
  ];
}

export function RepartoDelPago({ children }: { children?: ReactNode }) {
  const [foto, setFoto] = useState<Presupuesto | null>(null);
  const [informe, setInforme] = useState<Informe | null>(null);

  useEffect(() => {
    let vivo = true;
    Promise.all([api<Presupuesto>("/api/v1/presupuesto"), api<Informe>("/api/v1/informe")])
      .then(([periodo, resumen]) => {
        if (!vivo) return;
        setFoto(periodo);
        setInforme(resumen);
      })
      .catch(() => {
        if (vivo) setFoto(null);
      });
    return () => {
      vivo = false;
    };
  }, []);

  if (!foto || foto.bolsas.length === 0) return <>{children}</>;

  return (
    <section className="ft-bloque">
      <div className="ft-section-head">
        <h2>{foto.ciclo.frecuencia === "por_dias" ? "Así se reparte lo que entró" : "Así se reparte tu pago"}</h2>
        <Link to="/ajustes">
          Ver reparto <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <div className="ft-reparto-bloque">
        <Distribucion bolsas={conColchon(foto)} />
        <div className="bolsas">
          {foto.bolsas.map((bolsa) => {
            const base = Math.max(bolsa.asignado, bolsa.gastado, 1);
            const ancho = Math.min(100, Math.round((Math.max(bolsa.gastado, 0) / base) * 100));
            return (
              <article key={bolsa.id} className={`bolsa ft-color-${bolsa.id}`}>
                <span className="ft-bolsa-icono">
                  <IconoBolsa id={bolsa.id} />
                </span>
                <header>
                  <strong>{bolsa.nombre}</strong>
                </header>
                <p className="ft-bolsa-saldo">{pesos(bolsa.disponible)}</p>
                <p className="ft-bolsa-disponible">Disponible</p>
                <div className="pista">
                  <span className={bolsa.disponible < 0 ? "llena" : ""} style={{ width: `${ancho}%` }} />
                </div>
                <p className="detalle">
                  {bolsa.detalle}. {bolsa.porcentaje}% del pago.
                </p>
              </article>
            );
          })}
        </div>
      </div>
      {children}
      <div className="paneles">
        {(foto.reservas.cuotas > 0 || foto.reservas.cuentas > 0) && (
          <section className="ft-panel">
            <h2>Apartado</h2>
            {foto.reservas.cuotas > 0 && (
              <div className="row" style={{ marginTop: 10 }}>
                <span>Cuotas de este periodo</span>
                <strong className="tabular">{pesos(foto.reservas.cuotas)}</strong>
              </div>
            )}
            {foto.reservas.cuentas > 0 && (
              <div className="row" style={{ marginTop: 8 }}>
                <span>Cuentas fijas</span>
                <strong className="tabular">{pesos(foto.reservas.cuentas)}</strong>
              </div>
            )}
            <p className="detalle">Esa plata ya tiene dueño. Puedes gastarla, pero te lo decimos antes.</p>
          </section>
        )}
        <section className="ft-panel">
          <div className="row">
            <div>
              <h2>
                <PiggyBank size={22} aria-hidden="true" />
                Colchón
              </h2>
              <p className="detalle" style={{ marginTop: 4 }}>
                Este periodo aparta {pesos(foto.colchon.aporte_del_ciclo)}.
              </p>
            </div>
            <strong className="tabular">{pesos(foto.colchon.saldo)}</strong>
          </div>
        </section>
        {informe && (
          <section className="ft-panel">
            <h2>Consejos</h2>
            <p className="detalle">{informe.frase}</p>
            {informe.anterior && <p className="detalle">El periodo pasado salió {pesos(informe.anterior.gastado)}.</p>}
            {informe.consejos.map((texto) => (
              <p key={texto} className="detalle">
                {texto}
              </p>
            ))}
          </section>
        )}
      </div>
    </section>
  );
}
