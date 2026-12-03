import { useEffect, useLayoutEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useLocation } from "@/app/router-compat";
import { useAuth } from "./auth";
import { Boton } from "./ui";

type Paso = { selector: string; titulo: string; texto: string };

const PASOS: Paso[] = [
  { selector: ".hero", titulo: "Lo que puedes gastar", texto: "Este número te dice cuánto puedes usar hoy sin salirte del plan." },
  { selector: ".ft-accion, .nav .gastar", titulo: "Anota cada gasto", texto: "Toca aquí cuando gastes. Así el número de hoy se mantiene real." },
  { selector: ".ft-bolsas, .bolsas", titulo: "Tus bolsas", texto: "Tu pago se reparte en partes: comida, cuentas, ahorro…" },
  { selector: '.nav a[href="/movimientos"]', titulo: "Tus gastos", texto: "Aquí ves todo lo que anotaste." },
  { selector: '.nav a[href="/plan"]', titulo: "Tu plan", texto: "Deudas y metas. Lo que quieres pagar o juntar." },
  { selector: ".ft-perfil", titulo: "Ajustes", texto: "Cambia tu pago, el reparto o cierra sesión." },
];

const clave = (id: string) => `ft_tutorial_${id}`;
const claveNuevo = (id: string) => `ft_tutorial_nuevo_${id}`;

export function marcarTutorialNuevo(id: string) {
  sessionStorage.setItem(claveNuevo(id), "1");
}

function visible(el: Element) {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

export function Tutorial() {
  const { usuario } = useAuth();
  const { pathname } = useLocation();
  const reducir = useReducedMotion();
  const [activo, setActivo] = useState(false);
  const [n, setN] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [vista, setVista] = useState({ w: 0, h: 0 });

  useEffect(() => {
    if (!usuario?.onboarding_completo || pathname !== "/") return;
    const esNuevo = sessionStorage.getItem(claveNuevo(usuario.id));
    const yaVisto = localStorage.getItem(clave(usuario.id));
    if (!esNuevo || yaVisto) return;
    const t = setTimeout(() => setActivo(true), 900);
    return () => clearTimeout(t);
  }, [usuario, pathname]);

  const paso = PASOS[n];

  useLayoutEffect(() => {
    if (!activo || !paso) return;
    const medir = () => {
      setVista({ w: window.innerWidth, h: window.innerHeight });
      const el = Array.from(document.querySelectorAll(paso.selector)).find(visible);
      if (!el) return setRect(null);
      setRect(el.getBoundingClientRect());
    };
    const el = Array.from(document.querySelectorAll(paso.selector)).find(visible);
    el?.scrollIntoView({ block: "center", behavior: reducir ? "auto" : "smooth" });
    medir();
    const t = setTimeout(medir, 350);
    window.addEventListener("resize", medir);
    window.addEventListener("scroll", medir, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", medir);
      window.removeEventListener("scroll", medir, true);
    };
  }, [activo, n, paso, reducir]);

  function cerrar() {
    if (usuario) {
      localStorage.setItem(clave(usuario.id), "1");
      sessionStorage.removeItem(claveNuevo(usuario.id));
    }
    setActivo(false);
  }

  if (!activo || !paso) return null;
  const pad = 8;
  const ancho = Math.min(300, vista.w - 32);
  let top = vista.h / 2 - 80;
  let left = vista.w / 2 - ancho / 2;
  if (rect) {
    const abajo = rect.bottom + pad + 12;
    top = abajo + 170 < vista.h ? abajo : Math.max(16, rect.top - pad - 12 - 170);
    left = Math.min(Math.max(16, rect.left + rect.width / 2 - ancho / 2), vista.w - ancho - 16);
  }
  const ultimo = n === PASOS.length - 1;

  return (
    <div className="ft-tour" role="dialog" aria-modal="true" aria-label="Tutorial">
      <div className="ft-tour-bloqueo" onClick={cerrar} />
      {rect ? (
        <motion.div
          className="ft-tour-foco"
          animate={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }}
          transition={{ duration: reducir ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
        />
      ) : (
        <div className="ft-tour-velo" />
      )}
      <AnimatePresence mode="wait">
        <motion.div
          key={n}
          className="ft-tour-globo"
          style={{ top, left, width: ancho }}
          initial={reducir ? false : { opacity: 0, y: 6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducir ? 0 : 0.2 }}
        >
          <p className="ft-tour-cuenta">
            {n + 1} de {PASOS.length}
          </p>
          <h3>{paso.titulo}</h3>
          <p>{paso.texto}</p>
          <div className="ft-tour-puntos" aria-hidden="true">
            {PASOS.map((_, i) => (
              <span key={i} className={i === n ? "on" : ""} />
            ))}
          </div>
          <div className="ft-tour-acciones">
            <Boton variante="texto" onClick={cerrar}>
              Saltar
            </Boton>
            {n > 0 && (
              <Boton variante="suave" onClick={() => setN(n - 1)}>
                Atrás
              </Boton>
            )}
            <Boton onClick={() => (ultimo ? cerrar() : setN(n + 1))}>{ultimo ? "Listo" : "Siguiente"}</Boton>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
