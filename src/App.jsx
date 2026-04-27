import React, { useMemo, useRef, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import "./App.css";

const tiemposBase = [0.5, 1, 2, 4, 8, 15, 30, 60, 120, 240, 1440];
const lecturasBase = [1.03, 1.028, 1.025, 1.022, 1.019, 1.016, 1.013, 1.01, 1.007, 1.005, 1.002];
const marcaCreador = "GeoServi Lab - Abel Mario Vega Perez";
const derechosReservados = "Derechos reservados";

const criterios = {
  academico: {
    titulo: "Uso academico",
    subtitulo: "Para aprender el procedimiento, documentar practicas y ver que hace cada correccion.",
    norma: "ASTM D7928 / ASTM D422 referencial academico",
    observaciones:
      "Ensayo academico con hexametafosfato de sodio como dispersante. Revisar cada correccion antes de interpretar la curva.",
    notaPdf: "Reporte academico: Ct, L y K son tablas de referencia editables para practica.",
  },
  profesional: {
    titulo: "Uso profesional",
    subtitulo: "Para ordenar datos de laboratorio, controlar trazabilidad y preparar un reporte tecnico verificable.",
    norma: "ASTM D7928 / procedimiento interno de laboratorio",
    observaciones:
      "Reporte profesional sujeto a calibracion vigente del hidrometro, cilindro, termometro y balanza. Adjuntar certificados y bitacora.",
    notaPdf: "Reporte profesional: reemplazar las tablas por las calibradas y aprobadas por el laboratorio.",
  },
};

const tablaTempBase = [
  { temp: 16, ct: -0.4 },
  { temp: 18, ct: -0.2 },
  { temp: 20, ct: 0 },
  { temp: 22, ct: 0.2 },
  { temp: 24, ct: 0.4 },
  { temp: 26, ct: 0.6 },
  { temp: 28, ct: 0.8 },
  { temp: 30, ct: 1 },
];

const tablaProfundidadBase = [
  { lectura: 0, l: 16.3 },
  { lectura: 5, l: 15.48 },
  { lectura: 10, l: 14.66 },
  { lectura: 15, l: 13.84 },
  { lectura: 20, l: 13.02 },
  { lectura: 25, l: 12.2 },
  { lectura: 30, l: 11.38 },
  { lectura: 35, l: 10.56 },
  { lectura: 40, l: 9.74 },
  { lectura: 45, l: 8.92 },
  { lectura: 50, l: 8.1 },
];

const columnasGsK = [
  { key: "gs245", gs: 2.45, label: "Gs 2.45" },
  { key: "gs255", gs: 2.55, label: "Gs 2.55" },
  { key: "gs265", gs: 2.65, label: "Gs 2.65" },
  { key: "gs275", gs: 2.75, label: "Gs 2.75" },
];

const tablaKBase = [
  { temp: 16, gs245: 0.01443, gs255: 0.01382, gs265: 0.0133, gs275: 0.01283 },
  { temp: 18, gs245: 0.01425, gs255: 0.01364, gs265: 0.01314, gs275: 0.01268 },
  { temp: 20, gs245: 0.01408, gs255: 0.01348, gs265: 0.013, gs275: 0.01253 },
  { temp: 22, gs245: 0.01391, gs255: 0.01332, gs265: 0.01284, gs275: 0.01238 },
  { temp: 24, gs245: 0.01374, gs255: 0.01316, gs265: 0.01269, gs275: 0.01223 },
  { temp: 26, gs245: 0.01357, gs255: 0.01299, gs265: 0.01253, gs275: 0.01208 },
  { temp: 28, gs245: 0.0134, gs255: 0.01283, gs265: 0.01238, gs275: 0.01193 },
  { temp: 30, gs245: 0.01323, gs255: 0.01267, gs265: 0.01222, gs275: 0.01178 },
];

const pasosCorreccion = [
  {
    titulo: "1. Lectura bruta",
    formula: "R = (GE - 1) x 1000",
    detalle:
      "Convierte la lectura del hidrometro de gravedad especifica a escala R. Ejemplo: GE 1.030 se convierte en R 30.00. No redondees la lectura antes de corregir.",
  },
  {
    titulo: "2. Menisco",
    formula: "Rm = R + Cm",
    detalle:
      "En suspension turbia normalmente se lee la parte superior del menisco. Cm compensa ese desplazamiento. Rm se usa para buscar la profundidad efectiva L en la tabla.",
  },
  {
    titulo: "3. Temperatura",
    formula: "Ct = tabla(temp) o Ct manual",
    detalle:
      "Si la temperatura no es la de calibracion, la lectura necesita ajuste. La app interpola Ct desde la tabla editable; en modo manual puedes escribir Ct por cada fila.",
  },
  {
    titulo: "4. Blanco con dispersante",
    formula: "Rc = R + Cm + Ct - Cd",
    detalle:
      "Cd es la lectura del cilindro con agua y dispersante, sin suelo. Se resta porque esa lectura no pertenece a las particulas de la muestra.",
  },
  {
    titulo: "5. Profundidad efectiva",
    formula: "L = tabla(Rm)",
    detalle:
      "L es la distancia efectiva de sedimentacion, no la profundidad total del cilindro. La app la obtiene por interpolacion de la tabla L vs Rm o permite L manual.",
  },
  {
    titulo: "6. Factor K",
    formula: "K = tabla(temp, Gs)",
    detalle:
      "K incorpora viscosidad del agua, temperatura y gravedad especifica de solidos. La app interpola entre temperatura y Gs para obtener el K de cada lectura.",
  },
  {
    titulo: "7. Diametro y porcentaje",
    formula: "D = K sqrt(L/t),  % fino = Rc x a x 100 / W",
    detalle:
      "Con D se ubica el punto en la curva. Con Rc, peso seco W, Gs y porcentaje que pasa No. 200 se calcula el porcentaje mas fino para cada tiempo.",
  },
];

function LogoEnsayo() {
  return (
    <div className="brand-mark" aria-label="Logo GeoServi Lab">
      <svg viewBox="0 0 80 80" role="img">
        <circle cx="40" cy="40" r="35" className="logo-ring" />
        <path className="logo-water" d="M18 49c7-7 14-7 21 0s14 7 23 0" />
        <path className="logo-soil" d="M24 58h32" />
        <path className="logo-tube" d="M38 13h10v36c0 7-5 12-10 12s-10-5-10-12V13h10" />
        <path className="logo-scale" d="M31 24h14M31 34h14M31 44h14" />
        <circle cx="50" cy="24" r="4" className="logo-drop" />
      </svg>
    </div>
  );
}

function toNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function interpolarLineal(x, tabla) {
  const ordenada = [...tabla].sort((a, b) => a.x - b.x);
  if (!ordenada.length) return 0;
  if (x <= ordenada[0].x) return ordenada[0].y;
  if (x >= ordenada[ordenada.length - 1].x) return ordenada[ordenada.length - 1].y;
  for (let i = 0; i < ordenada.length - 1; i++) {
    const p1 = ordenada[i];
    const p2 = ordenada[i + 1];
    if (x >= p1.x && x <= p2.x) return p1.y + ((x - p1.x) * (p2.y - p1.y)) / (p2.x - p1.x);
  }
  return ordenada[0].y;
}

function interpolarK(temp, gs, tablaK) {
  const gsObjetivo = toNumber(gs, 2.65);
  const valoresPorGs = columnasGsK.map((col) => ({
    x: col.gs,
    y: interpolarLineal(
      toNumber(temp, 20),
      tablaK.map((fila) => ({ x: fila.temp, y: fila[col.key] }))
    ),
  }));
  return interpolarLineal(gsObjetivo, valoresPorGs);
}

function capturarSvgComoPng(selector) {
  const svg = document.querySelector(selector);
  if (!svg) return Promise.resolve(null);

  const copia = svg.cloneNode(true);
  const ancho = svg.clientWidth || 900;
  const alto = svg.clientHeight || 360;
  copia.setAttribute("width", ancho);
  copia.setAttribute("height", alto);
  copia.setAttribute("xmlns", "http://www.w3.org/2000/svg");

  const fondo = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  fondo.setAttribute("x", "0");
  fondo.setAttribute("y", "0");
  fondo.setAttribute("width", "100%");
  fondo.setAttribute("height", "100%");
  fondo.setAttribute("fill", "#ffffff");
  copia.insertBefore(fondo, copia.firstChild);

  const svgTexto = new XMLSerializer().serializeToString(copia);
  const url = URL.createObjectURL(new Blob([svgTexto], { type: "image/svg+xml;charset=utf-8" }));

  return new Promise((resolve) => {
    const imagen = new Image();
    imagen.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = ancho * 2;
      canvas.height = alto * 2;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(imagen, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/png"));
    };
    imagen.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    imagen.src = url;
  });
}

function App() {
  const chartRef = useRef(null);
  const [datos, setDatos] = useState({
    modoUso: "academico",
    proyecto: "Ensayo de hidrometria",
    ubicacion: "",
    solicitante: "",
    muestra: "M-1",
    profundidad: "",
    operador: "",
    fecha: new Date().toISOString().split("T")[0],
    norma: criterios.academico.norma,
    pesoMuestra: 50,
    gs: 2.65,
    pasa200: 100,
    hidrometro: "ASTM 151H",
    menisco: 0.5,
    blanco: 0,
    modoCorreccionTemp: "automatica",
    observaciones: criterios.academico.observaciones,
  });

  const [tablaTemp, setTablaTemp] = useState(tablaTempBase);
  const [tablaProfundidad, setTablaProfundidad] = useState(tablaProfundidadBase);
  const [tablaK, setTablaK] = useState(tablaKBase);
  const [filas, setFilas] = useState(
    tiemposBase.map((t, i) => ({
      tiempo: t,
      lectura: lecturasBase[i] || 1,
      temperatura: 20,
      ctManual: 0,
      profundidadManual: "",
      usarProfManual: false,
    }))
  );

  const criterioActual = criterios[datos.modoUso];

  const actualizarDato = (e) => {
    const { name, value } = e.target;
    setDatos((prev) => {
      if (name === "modoUso") {
        return { ...prev, modoUso: value, norma: criterios[value].norma, observaciones: criterios[value].observaciones };
      }
      return { ...prev, [name]: value };
    });
  };

  const actualizarFila = (index, campo, valor) => {
    setFilas((prev) => prev.map((fila, i) => (i === index ? { ...fila, [campo]: valor } : fila)));
  };

  const actualizarTabla = (setter, index, campo, valor) => {
    setter((prev) => prev.map((fila, i) => (i === index ? { ...fila, [campo]: toNumber(valor) } : fila)));
  };

  const convertirLectura = (lecturaGE) => (toNumber(lecturaGE, 1) - 1) * 1000;
  const factorGs = (gs) => 2.65 / Math.max(toNumber(gs, 2.65), 0.1);
  const obtenerCt = (temp, ctManual) =>
    datos.modoCorreccionTemp === "manual"
      ? toNumber(ctManual)
      : interpolarLineal(toNumber(temp, 20), tablaTemp.map((r) => ({ x: r.temp, y: r.ct })));
  const obtenerL = (rm) => interpolarLineal(rm, tablaProfundidad.map((r) => ({ x: r.lectura, y: r.l })));

  const calcularFila = (fila) => {
    const r = convertirLectura(fila.lectura);
    const cm = toNumber(datos.menisco);
    const cd = toNumber(datos.blanco);
    const ct = obtenerCt(fila.temperatura, fila.ctManual);
    const rm = r + cm;
    const rc = r + cm + ct - cd;
    const lTabla = obtenerL(rm);
    const l = fila.usarProfManual ? toNumber(fila.profundidadManual, lTabla) : lTabla;
    const k = interpolarK(fila.temperatura, datos.gs, tablaK);
    const d = k * Math.sqrt(Math.max(l, 0.01) / Math.max(toNumber(fila.tiempo, 1), 0.0001));
    const peso = Math.max(toNumber(datos.pesoMuestra, 50), 0.01);
    const porcentajeFino = Math.max(0, Math.min(100, ((rc * factorGs(datos.gs) * 100) / peso) * (toNumber(datos.pasa200, 100) / 100)));
    const limiteMinTemp = Math.min(...tablaTemp.map((item) => item.temp), ...tablaK.map((item) => item.temp));
    const limiteMaxTemp = Math.max(...tablaTemp.map((item) => item.temp), ...tablaK.map((item) => item.temp));
    const limiteMinRm = Math.min(...tablaProfundidad.map((item) => item.lectura));
    const limiteMaxRm = Math.max(...tablaProfundidad.map((item) => item.lectura));
    const problemas = [];
    if (toNumber(fila.tiempo) <= 0) problemas.push("Tiempo <= 0");
    if (toNumber(fila.lectura) < 1 || toNumber(fila.lectura) > 1.06) problemas.push("GE fuera de rango");
    if (toNumber(fila.temperatura) < limiteMinTemp || toNumber(fila.temperatura) > limiteMaxTemp) problemas.push("Temp fuera de tabla Ct/K");
    if (rm < limiteMinRm || rm > limiteMaxRm) problemas.push("Rm fuera de tabla L");
    if (rc <= 0) problemas.push("Rc <= 0");
    if (l <= 0) problemas.push("L <= 0");
    if (d <= 0 || d > 0.2) problemas.push("D sospechoso");
    if (porcentajeFino <= 0 || porcentajeFino >= 100) problemas.push("% fino limite");
    return { ...fila, r, cm, cd, ct, rm, rc, lTabla, l, k, d, porcentajeFino, problemas };
  };

  const resultados = useMemo(() => filas.map(calcularFila), [filas, datos, tablaTemp, tablaProfundidad, tablaK]);

  const resumen = useMemo(() => {
    const interpolarD = (objetivo) => {
      const pts = resultados.map((r) => ({ x: r.d, y: r.porcentajeFino })).sort((a, b) => b.x - a.x);
      for (let i = 0; i < pts.length - 1; i++) {
        const p1 = pts[i];
        const p2 = pts[i + 1];
        if ((objetivo <= p1.x && objetivo >= p2.x) || (objetivo >= p1.x && objetivo <= p2.x)) {
          return p1.y + ((objetivo - p1.x) * (p2.y - p1.y)) / (p2.x - p1.x);
        }
      }
      return null;
    };
    return {
      fino075: interpolarD(0.075),
      arcilla: interpolarD(0.002),
      rcPromedio: resultados.reduce((acc, r) => acc + r.rc, 0) / Math.max(resultados.length, 1),
    };
  }, [resultados]);

  const alertas = useMemo(() => {
    const items = [];
    if (toNumber(datos.pesoMuestra) <= 0) items.push("El peso seco debe ser mayor que cero.");
    if (toNumber(datos.gs) < 2.3 || toNumber(datos.gs) > 2.9) items.push("Gs esta fuera del rango tipico; confirma el valor.");
    if (toNumber(datos.pasa200) <= 0 || toNumber(datos.pasa200) > 100) items.push("% pasa No. 200 debe estar entre 0 y 100.");
    if (datos.modoUso === "profesional" && !resultados.some((r) => r.usarProfManual)) {
      items.push("Para uso profesional conviene cargar L manual desde la tabla calibrada del hidrometro.");
    }
    if (resultados.some((r) => r.rc < 0)) items.push("Hay lecturas corregidas negativas; revisa blanco, menisco y lectura GE.");
    if (resultados.some((r) => r.porcentajeFino >= 100)) items.push("Algunos porcentajes llegaron a 100%; verifica W, Gs, Cd y Rc.");
    if (resultados.some((r) => r.problemas.length > 0)) items.push("Hay filas marcadas con alerta en la tabla de lecturas.");
    return items;
  }, [datos, resultados]);

  const agregarFila = () => {
    setFilas((prev) => [...prev, { tiempo: 0, lectura: 1, temperatura: 20, ctManual: 0, profundidadManual: "", usarProfManual: false }]);
  };

  const eliminarFila = (index) => setFilas((prev) => prev.filter((_, i) => i !== index));

  const cargarEjemploProfesional = () => {
    setDatos((prev) => ({
      ...prev,
      modoUso: "profesional",
      norma: criterios.profesional.norma,
      solicitante: prev.solicitante || "Cliente / laboratorio",
      operador: prev.operador || "Responsable tecnico",
      observaciones: criterios.profesional.observaciones,
    }));
    setFilas((prev) =>
      prev.map((fila) => {
        const rm = convertirLectura(fila.lectura) + toNumber(datos.menisco);
        return { ...fila, usarProfManual: true, profundidadManual: obtenerL(rm).toFixed(2) };
      })
    );
  };

  const restaurarTablas = () => {
    setTablaTemp(tablaTempBase);
    setTablaProfundidad(tablaProfundidadBase);
    setTablaK(tablaKBase);
  };

  const generarPDF = async () => {
    const graficoPng = await capturarSvgComoPng(".chart-capture svg");
    const doc = new jsPDF("p", "mm", "a4");
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    const agregarMarcaAgua = () => {
      doc.saveGraphicsState();
      doc.setTextColor(210, 218, 224);
      doc.setFontSize(34);
      doc.text(marcaCreador, pageWidth / 2, pageHeight / 2, {
        align: "center",
        angle: 35,
      });
      doc.restoreGraphicsState();
    };

    agregarMarcaAgua();
    doc.setFontSize(16);
    doc.setTextColor(20, 32, 45);
    doc.text("REPORTE DE ENSAYO DE HIDROMETRIA", pageWidth / 2, 15, { align: "center" });
    doc.setFontSize(10);
    doc.text(`GeoHidroLab V2 - ${criterioActual.titulo}`, pageWidth / 2, 21, { align: "center" });
    doc.text(`${marcaCreador} - ${derechosReservados}`, pageWidth / 2, 26, { align: "center" });

    autoTable(doc, {
      startY: 32,
      theme: "grid",
      head: [["Dato", "Informacion", "Dato", "Informacion"]],
      body: [
        ["Proyecto", datos.proyecto, "Ubicacion", datos.ubicacion],
        ["Solicitante", datos.solicitante, "Muestra", datos.muestra],
        ["Profundidad", datos.profundidad, "Fecha", datos.fecha],
        ["Operador", datos.operador, "Norma", datos.norma],
        ["Hidrometro", datos.hidrometro, "Uso", criterioActual.titulo],
        ["Peso seco", `${datos.pesoMuestra} g`, "Gs", datos.gs],
        ["Pasa No. 200", `${datos.pasa200} %`, "Menisco", datos.menisco],
        ["Blanco/dispersante", datos.blanco, "Modo Ct", datos.modoCorreccionTemp],
      ],
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 6,
      head: [["t min", "Lect.", "R", "Cm", "Rm", "T C", "Ct", "Cd", "Rc", "L cm", "K", "D mm", "% fino"]],
      body: resultados.map((r) => [
        r.tiempo,
        toNumber(r.lectura).toFixed(3),
        r.r.toFixed(2),
        r.cm.toFixed(2),
        r.rm.toFixed(2),
        r.temperatura,
        r.ct.toFixed(2),
        r.cd.toFixed(2),
        r.rc.toFixed(2),
        r.l.toFixed(2),
        r.k.toFixed(5),
        r.d.toFixed(5),
        r.porcentajeFino.toFixed(2),
      ]),
      styles: { fontSize: 7 },
    });

    const y = doc.lastAutoTable.finalY + 8;
    doc.setFontSize(10);
    doc.text("Secuencia de correcciones:", 14, y);
    doc.text("1) R = (GE - 1) x 1000", 14, y + 6);
    doc.text("2) Rm = R + Cm, para obtener L desde tabla", 14, y + 12);
    doc.text("3) Rc = R + Cm + Ct - Cd", 14, y + 18);
    doc.text("4) K se interpola por temperatura y Gs", 14, y + 24);
    doc.text("5) D = K x sqrt(L/t)", 14, y + 30);
    doc.text("Cm: diferencia entre lectura superior e inferior del menisco, expresada en escala R.", 14, y + 38, { maxWidth: 180 });
    doc.text("Cd: lectura del blanco con agua + dispersante; se resta porque no corresponde al suelo.", 14, y + 48, { maxWidth: 180 });
    doc.text(criterioActual.notaPdf, 14, y + 60, { maxWidth: 180 });

    if (graficoPng) {
      doc.addPage();
      agregarMarcaAgua();
      doc.setFontSize(14);
      doc.setTextColor(20, 32, 45);
      doc.text("Curva granulometrica fina", pageWidth / 2, 14, { align: "center" });
      doc.setFontSize(9);
      doc.text("Zonas: arcilla D < 0.002 mm, limo 0.002 a 0.075 mm, arena D > 0.075 mm.", 14, 22);
      doc.addImage(graficoPng, "PNG", 12, 28, 186, 74);
      autoTable(doc, {
        startY: 108,
        head: [["Resumen", "Valor"]],
        body: [
          ["Fraccion < 0.075 mm", resumen.fino075 == null ? "-" : `${resumen.fino075.toFixed(1)} %`],
          ["Fraccion < 0.002 mm", resumen.arcilla == null ? "-" : `${resumen.arcilla.toFixed(1)} %`],
          ["Rc promedio", resumen.rcPromedio.toFixed(2)],
        ],
      });
    }
    doc.save(`reporte_hidrometria_${datos.muestra || "M1"}.pdf`);
  };

  const datosGrafico = resultados
    .filter((r) => r.d > 0 && r.porcentajeFino >= 0)
    .map((r) => ({ diametro: Number(r.d.toFixed(5)), porcentajeFino: Number(r.porcentajeFino.toFixed(2)) }))
    .sort((a, b) => b.diametro - a.diametro);

  return (
    <div className="app">
      <header className="hero">
        <div className="hero-copy">
          <LogoEnsayo />
          <div>
          <p className="tag">GeoHidroLab V2</p>
          <h1>Hidrometria para practica y reporte tecnico</h1>
          <p>{criterioActual.subtitulo}</p>
          </div>
        </div>
        <div className="hero-actions">
          <button className="ghost" onClick={cargarEjemploProfesional}>Preparar profesional</button>
          <button onClick={generarPDF}>Generar PDF</button>
        </div>
      </header>

      <section className="mode-panel">
        <div className="mode-copy">
          <span>Modo de trabajo</span>
          <strong>{criterioActual.titulo}</strong>
          <p>{datos.modoUso === "academico" ? "Muestra la logica de las correcciones paso a paso." : "Exige tablas calibradas y datos trazables."}</p>
        </div>
        <div className="segmented">
          <label><input type="radio" name="modoUso" value="academico" checked={datos.modoUso === "academico"} onChange={actualizarDato} />Academico</label>
          <label><input type="radio" name="modoUso" value="profesional" checked={datos.modoUso === "profesional"} onChange={actualizarDato} />Profesional</label>
        </div>
      </section>

      {alertas.length > 0 && (
        <section className="notice">
          <strong>Revisiones sugeridas</strong>
          <ul>{alertas.map((alerta) => <li key={alerta}>{alerta}</li>)}</ul>
        </section>
      )}

      <section className="card">
        <h2>1. Datos generales del ensayo</h2>
        <div className="grid">
          <label>Proyecto<input name="proyecto" value={datos.proyecto} onChange={actualizarDato} /></label>
          <label>Ubicacion<input name="ubicacion" value={datos.ubicacion} onChange={actualizarDato} /></label>
          <label>Solicitante<input name="solicitante" value={datos.solicitante} onChange={actualizarDato} /></label>
          <label>Muestra<input name="muestra" value={datos.muestra} onChange={actualizarDato} /></label>
          <label>Profundidad<input name="profundidad" value={datos.profundidad} onChange={actualizarDato} /></label>
          <label>Operador<input name="operador" value={datos.operador} onChange={actualizarDato} /></label>
          <label>Fecha<input type="date" name="fecha" value={datos.fecha} onChange={actualizarDato} /></label>
          <label>Norma/procedimiento<input name="norma" value={datos.norma} onChange={actualizarDato} /></label>
        </div>
      </section>

      <section className="card">
        <h2>2. Muestra, equipo y correcciones base</h2>
        <div className="grid">
          <label>Peso seco de muestra, W g<input type="number" min="1" step="0.01" name="pesoMuestra" value={datos.pesoMuestra} onChange={actualizarDato} /></label>
          <label>Gravedad especifica, Gs<input type="number" step="0.01" name="gs" value={datos.gs} onChange={actualizarDato} /></label>
          <label>% que pasa tamiz No. 200<input type="number" step="0.01" name="pasa200" value={datos.pasa200} onChange={actualizarDato} /></label>
          <label>Correccion por menisco, Cm<input type="number" step="0.01" name="menisco" value={datos.menisco} onChange={actualizarDato} /></label>
          <label>Lectura blanco/dispersante, Cd<input type="number" step="0.01" name="blanco" value={datos.blanco} onChange={actualizarDato} /></label>
          <label>Modo correccion temperatura<select name="modoCorreccionTemp" value={datos.modoCorreccionTemp} onChange={actualizarDato}><option value="automatica">Automatica por tabla Ct</option><option value="manual">Manual por fila</option></select></label>
        </div>
        <div className="hint"><b>Secuencia:</b> GE {"->"} R {"->"} Rm {"->"} L por tabla {"->"} Ct por tabla {"->"} Rc {"->"} K por tabla {"->"} D y % fino.</div>
        <div className="explain-grid">
          <article>
            <h3>Como obtener Cm</h3>
            <p><b>Cm</b> es la diferencia entre leer la parte superior y la parte inferior del menisco. Se obtiene con agua clara o una solucion equivalente, mirando ambas lecturas del hidrometro.</p>
            <code>Cm = (GE superior - GE inferior) x 1000</code>
            <p>Ejemplo: si arriba se lee 1.0005 y abajo 1.0000, entonces Cm = 0.5. En la correccion se suma: Rm = R + Cm.</p>
          </article>
          <article>
            <h3>Como obtener Cd</h3>
            <p><b>Cd</b> es la lectura del blanco: cilindro con agua y el mismo dispersante, pero sin suelo. Sirve para descontar lo que aporta el dispersante.</p>
            <code>Cd = (GE blanco - 1) x 1000</code>
            <p>Ejemplo: si el blanco lee 1.0010, entonces Cd = 1.0. En la lectura corregida se resta: Rc = R + Cm + Ct - Cd.</p>
          </article>
        </div>
      </section>

      <section className="card help">
        <h2>3. Correcciones explicadas paso a paso</h2>
        <div className="steps">
          {pasosCorreccion.map((paso) => (
            <article key={paso.titulo}>
              <h3>{paso.titulo}</h3>
              <code>{paso.formula}</code>
              <p>{paso.detalle}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="title-row">
          <h2>4. Tablas de conversion importadas y editables</h2>
          <button className="secondary" onClick={restaurarTablas}>Restaurar tablas</button>
        </div>
        <p className="small">
          Estas tablas son una base de referencia para que la app convierta automaticamente Ct, L y K. En uso profesional reemplazalas por las tablas calibradas del equipo real.
        </p>
        <div className="tables-layout">
          <div>
            <h3>Tabla Ct: temperatura {"->"} correccion de lectura</h3>
            <div className="temp-grid">
              {tablaTemp.map((r, i) => (
                <div className="temp-row" key={`ct-${i}`}>
                  <input type="number" value={r.temp} onChange={(e) => actualizarTabla(setTablaTemp, i, "temp", e.target.value)} aria-label="Temperatura Ct" />
                  <input type="number" step="0.01" value={r.ct} onChange={(e) => actualizarTabla(setTablaTemp, i, "ct", e.target.value)} aria-label="Valor Ct" />
                </div>
              ))}
            </div>
          </div>
          <div>
            <h3>Tabla L: lectura con menisco Rm {"->"} profundidad efectiva</h3>
            <div className="temp-grid">
              {tablaProfundidad.map((r, i) => (
                <div className="temp-row" key={`l-${i}`}>
                  <input type="number" value={r.lectura} onChange={(e) => actualizarTabla(setTablaProfundidad, i, "lectura", e.target.value)} aria-label="Lectura Rm" />
                  <input type="number" step="0.01" value={r.l} onChange={(e) => actualizarTabla(setTablaProfundidad, i, "l", e.target.value)} aria-label="Profundidad L" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="table-wrap compact-table">
          <h3>Tabla K: temperatura y Gs {"->"} factor para D = K sqrt(L/t)</h3>
          <table>
            <thead>
              <tr><th>Temp C</th>{columnasGsK.map((col) => <th key={col.key}>{col.label}</th>)}</tr>
            </thead>
            <tbody>
              {tablaK.map((fila, i) => (
                <tr key={`k-${fila.temp}`}>
                  <td><input type="number" value={fila.temp} onChange={(e) => actualizarTabla(setTablaK, i, "temp", e.target.value)} /></td>
                  {columnasGsK.map((col) => (
                    <td key={col.key}><input type="number" step="0.00001" value={fila[col.key]} onChange={(e) => actualizarTabla(setTablaK, i, col.key, e.target.value)} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="title-row">
          <h2>5. Lecturas del ensayo</h2>
          <button className="secondary" onClick={agregarFila}>Agregar lectura</button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>t min</th><th>GE</th><th>Temp C</th><th>Ct manual</th><th>L manual</th><th>R</th><th>Rm</th><th>Ct</th><th>Cd</th><th>Rc</th><th>L cm</th><th>K</th><th>D mm</th><th>% fino</th><th>Estado</th><th></th>
              </tr>
            </thead>
            <tbody>
              {resultados.map((r, i) => (
                <tr key={`${r.tiempo}-${i}`}>
                  <td><input type="number" step="0.01" value={filas[i].tiempo} onChange={(e) => actualizarFila(i, "tiempo", e.target.value)} /></td>
                  <td><input type="number" step="0.0001" value={filas[i].lectura} onChange={(e) => actualizarFila(i, "lectura", e.target.value)} /></td>
                  <td><input type="number" step="0.1" value={filas[i].temperatura} onChange={(e) => actualizarFila(i, "temperatura", e.target.value)} /></td>
                  <td><input type="number" step="0.01" value={filas[i].ctManual} onChange={(e) => actualizarFila(i, "ctManual", e.target.value)} disabled={datos.modoCorreccionTemp !== "manual"} /></td>
                  <td className="manual-depth">
                    <input type="checkbox" checked={filas[i].usarProfManual} onChange={(e) => actualizarFila(i, "usarProfManual", e.target.checked)} aria-label="Usar L manual" />
                    <input type="number" step="0.01" value={filas[i].profundidadManual} onChange={(e) => actualizarFila(i, "profundidadManual", e.target.value)} disabled={!filas[i].usarProfManual} />
                  </td>
                  <td>{r.r.toFixed(2)}</td><td>{r.rm.toFixed(2)}</td><td>{r.ct.toFixed(2)}</td><td>{r.cd.toFixed(2)}</td><td className="strong">{r.rc.toFixed(2)}</td><td>{r.l.toFixed(2)}</td><td>{r.k.toFixed(5)}</td><td>{r.d.toFixed(5)}</td><td className="strong">{r.porcentajeFino.toFixed(2)}</td>
                  <td>
                    <span className={r.problemas.length ? "status bad" : "status ok"} title={r.problemas.join(", ")}>
                      {r.problemas.length ? "Revisar" : "OK"}
                    </span>
                    {r.problemas.length > 0 && <small className="row-note">{r.problemas.join("; ")}</small>}
                  </td>
                  <td><button className="danger" onClick={() => eliminarFila(i)} aria-label="Eliminar fila">x</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="results">
        <div className="stat"><span>Fraccion &lt; 0.075 mm</span><b>{resumen.fino075 == null ? "-" : `${resumen.fino075.toFixed(1)} %`}</b><p>Limos + arcillas estimadas por la curva.</p></div>
        <div className="stat"><span>Fraccion &lt; 0.002 mm</span><b>{resumen.arcilla == null ? "-" : `${resumen.arcilla.toFixed(1)} %`}</b><p>Arcilla estimada por interpolacion.</p></div>
        <div className="stat"><span>Rc promedio</span><b>{resumen.rcPromedio.toFixed(2)}</b><p>Ayuda a detectar lecturas desplazadas.</p></div>
      </section>

      <section className="card">
        <h2>6. Curva granulometrica fina</h2>
        <div className="legend">
          <span><i className="clay"></i>Arcilla: D &lt; 0.002 mm</span>
          <span><i className="silt"></i>Limo: 0.002 a 0.075 mm</span>
          <span><i className="sand"></i>Arena: D &gt; 0.075 mm</span>
        </div>
        <div className="chart-capture" ref={chartRef}>
        <ResponsiveContainer width="100%" height={360}>
          <LineChart data={datosGrafico} margin={{ top: 10, right: 30, left: 10, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="diametro" type="number" scale="log" domain={[0.001, 0.1]} reversed tickFormatter={(v) => v.toFixed(3)} label={{ value: "Diametro equivalente D (mm)", position: "insideBottom", offset: -10 }} />
            <YAxis domain={[0, 100]} label={{ value: "% mas fino", angle: -90, position: "insideLeft" }} />
            <Tooltip />
            <ReferenceArea x1={0.001} x2={0.002} fill="#b9d9ff" fillOpacity={0.35} label="Arcilla" />
            <ReferenceArea x1={0.002} x2={0.075} fill="#d7efcc" fillOpacity={0.35} label="Limo" />
            <ReferenceArea x1={0.075} x2={0.1} fill="#f7d79b" fillOpacity={0.35} label="Arena" />
            <ReferenceLine x={0.075} stroke="#9a5c0b" strokeDasharray="4 4" label="No. 200 / limite arena-limo" />
            <ReferenceLine x={0.002} stroke="#1e5aa8" strokeDasharray="4 4" label="limite limo-arcilla" />
            <Line type="monotone" dataKey="porcentajeFino" stroke="#167f6b" strokeWidth={3} dot />
          </LineChart>
        </ResponsiveContainer>
        </div>
      </section>

      <section className="card">
        <h2>7. Control de calidad y observaciones</h2>
        <div className="checklist">
          <label><input type="checkbox" /> Hidrometro y termometro con calibracion vigente</label>
          <label><input type="checkbox" /> Blanco preparado con el mismo dispersante</label>
          <label><input type="checkbox" /> Tablas Ct, L y K verificadas para el equipo usado</label>
          <label><input type="checkbox" /> Tiempos de lectura revisados contra bitacora</label>
        </div>
        <textarea name="observaciones" value={datos.observaciones} onChange={actualizarDato} />
        <div className="warning"><b>Importante:</b> las tablas incluidas permiten calcular en ambos modos, pero para informe oficial deben reemplazarse por las tablas calibradas del laboratorio.</div>
      </section>

      <footer className="app-footer">
        <strong>{marcaCreador}</strong>
        <span>{derechosReservados}. Aplicacion para ensayo de hidrometria y reporte tecnico.</span>
      </footer>
    </div>
  );
}

export default App;
