import { useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import useFetch from '../../hooks/useFetch'
import { getCNN } from '../../services/api'
import ListState from '../layout/ListState'

const CLASES = ['Descendente', 'Estable', 'Favorable']
const pct = (v) => `${(v * 100).toFixed(1)}%`

function Seccion({ n, titulo, subtitulo, children }) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="flex items-center gap-3 font-heading text-2xl font-medium text-ink">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand font-body text-sm font-bold text-on-brand">
            {n}
          </span>
          {titulo}
        </h2>
        {subtitulo && <p className="mt-1 pl-11 font-body text-sm text-muted">{subtitulo}</p>}
      </div>
      {children}
    </section>
  )
}

function Dato({ etiqueta, valor, detalle, destacado }) {
  return (
    <div className={`stat px-4 py-3 ${destacado ? 'ring-2 ring-brand/40' : ''}`}>
      <dt className="font-body text-xs uppercase tracking-wider text-muted">{etiqueta}</dt>
      <dd className="mt-1 font-heading text-2xl font-medium text-ink">{valor}</dd>
      {detalle && <p className="mt-0.5 font-body text-xs text-muted">{detalle}</p>}
    </div>
  )
}

// Curva de aprendizaje: pérdida de entrenamiento vs validación por época (SVG, sin librerías).
function CurvaAprendizaje({ historial, mejorEpoca }) {
  const W = 620
  const H = 240
  const padL = 48
  const padR = 20
  const padT = 20
  const padB = 36
  const valores = historial.flatMap((h) => [h.perdida_train, h.perdida_val])
  const minY = Math.min(...valores)
  const maxY = Math.max(...valores)
  const span = Math.max(0.01, maxY - minY)
  const n = historial.length
  const x = (i) => padL + (i / Math.max(1, n - 1)) * (W - padL - padR)
  const y = (v) => padT + (1 - (v - minY) / span) * (H - padT - padB)
  const linea = (clave) => historial.map((h, i) => `${x(i)},${y(h[clave])}`).join(' ')
  const iMejor = historial.findIndex((h) => h.epoca === mejorEpoca)

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Pérdida por época en entrenamiento y validación">
        {[0, 0.5, 1].map((t) => {
          const v = minY + t * span
          return (
            <g key={t}>
              <line x1={padL} y1={y(v)} x2={W - padR} y2={y(v)} stroke="var(--line)" strokeDasharray="4 4" />
              <text x={padL - 8} y={y(v) + 4} textAnchor="end" className="fill-muted font-body text-[11px]">
                {v.toFixed(2)}
              </text>
            </g>
          )
        })}
        {iMejor >= 0 && (
          <line x1={x(iMejor)} y1={padT} x2={x(iMejor)} y2={H - padB} stroke="var(--teal)" strokeWidth="2" strokeDasharray="5 4" />
        )}
        <polyline points={linea('perdida_train')} fill="none" stroke="var(--brand)" strokeWidth="2.5" />
        <polyline points={linea('perdida_val')} fill="none" stroke="var(--accent)" strokeWidth="2.5" />
        <text x={padL} y={H - 10} className="fill-muted font-body text-[11px]">Época 1</text>
        <text x={W - padR} y={H - 10} textAnchor="end" className="fill-muted font-body text-[11px]">Época {n}</text>
      </svg>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 font-body text-xs text-muted">
        <span className="flex items-center gap-2"><span className="h-1 w-5 rounded" style={{ background: 'var(--brand)' }} />Entrenamiento</span>
        <span className="flex items-center gap-2"><span className="h-1 w-5 rounded" style={{ background: 'var(--accent)' }} />Validación</span>
        {iMejor >= 0 && <span className="flex items-center gap-2"><span className="h-0.5 w-5 border-t-2 border-dashed" style={{ borderColor: 'var(--teal)' }} />Mejor época ({mejorEpoca})</span>}
      </div>
    </div>
  )
}

function MatrizConfusion({ matriz }) {
  const maxCelda = Math.max(...matriz.flat(), 1)
  return (
    <div className="overflow-x-auto">
      <table className="border-separate border-spacing-1 font-body text-sm">
        <thead>
          <tr>
            <th />
            <th colSpan={3} className="pb-1 text-xs font-semibold uppercase tracking-wider text-muted">Predicho</th>
          </tr>
          <tr>
            <th />
            {CLASES.map((c) => (
              <th key={c} className="px-3 py-1 text-xs font-semibold text-muted">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matriz.map((fila, i) => (
            <tr key={CLASES[i]}>
              <th className="pr-3 text-right text-xs font-semibold text-muted">Real: {CLASES[i]}</th>
              {fila.map((v, j) => (
                <td
                  key={CLASES[j]}
                  className="h-14 w-24 rounded-lg text-center font-heading text-lg text-ink"
                  style={{ background: `color-mix(in srgb, var(--brand) ${Math.round((v / maxCelda) * 70)}%, var(--canvas))` }}
                >
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Comparacion({ cnn, rf }) {
  const filas = [
    ['Exactitud', 'accuracy'],
    ['Precisión', 'precision_macro'],
    ['Sensibilidad', 'recall_macro'],
    ['F1', 'f1_macro'],
  ]
  return (
    <div className="panel overflow-x-auto p-0">
      <table className="w-full font-body text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
            <th className="px-4 py-3">Métrica (promedio de las 3 clases)</th>
            <th className="px-4 py-3">CNN 1D</th>
            <th className="px-4 py-3">Random Forest</th>
          </tr>
        </thead>
        <tbody>
          {filas.map(([etiqueta, clave]) => (
            <tr key={clave} className="border-b border-line last:border-0">
              <td className="px-4 py-3 text-ink">{etiqueta}</td>
              <td className={`px-4 py-3 ${cnn[clave] >= rf[clave] ? 'font-semibold text-ink' : 'text-muted'}`}>{pct(cnn[clave])}</td>
              <td className={`px-4 py-3 ${rf[clave] > cnn[clave] ? 'font-semibold text-ink' : 'text-muted'}`}>{pct(rf[clave])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// Vista técnica de la red neuronal convolucional 1D (solo coordinación): lee los resultados del
// entrenamiento ya guardado; el modelo en sí se usa en "Ritmo de la estadía" dentro del seguimiento.
export default function VistaCNN() {
  const { data, error, loading } = useFetch(() => getCNN(), [])
  const [verAviso, setVerAviso] = useState(true)

  if (loading || error) return <ListState loading={loading} error={error} />
  if (!data?.disponible) {
    return (
      <div className="panel p-6 font-body text-sm text-muted">
        {data?.aviso ?? 'Todavía no hay resultados de la red neuronal.'}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-10">
      {verAviso && data.advertencia && (
        <div role="note" className="flex items-start gap-3 rounded-xl border border-accent/40 bg-brand-soft px-4 py-3 font-body text-sm text-ink">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="flex-1">{data.advertencia}</p>
          <button type="button" onClick={() => setVerAviso(false)} className="text-xs font-semibold text-muted hover:text-ink">
            Cerrar
          </button>
        </div>
      )}

      <Seccion n={1} titulo="Resultado en la prueba final" subtitulo={`Problema: ${data.problema}. Se evalúa una sola vez, con el mejor modelo.`}>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Dato etiqueta="Exactitud" valor={pct(data.cnn.accuracy)} destacado />
          <Dato etiqueta="F1 promedio" valor={pct(data.cnn.f1_macro)} />
          <Dato etiqueta="Mejor época" valor={data.mejor_epoca} detalle={`de ${data.epocas_entrenadas} entrenadas`} />
          <Dato etiqueta="Parámetros" valor={data.parametros_entrenables.toLocaleString('es-MX')} detalle="pesos entrenables" />
        </dl>
      </Seccion>

      <Seccion n={2} titulo="Curva de aprendizaje" subtitulo="Si la pérdida de validación deja de bajar mientras la de entrenamiento sigue bajando, habría sobreajuste.">
        <div className="panel p-4">
          {data.historial?.length ? <CurvaAprendizaje historial={data.historial} mejorEpoca={data.mejor_epoca} /> : <p className="font-body text-sm text-muted">Sin historial guardado.</p>}
        </div>
      </Seccion>

      <Seccion n={3} titulo="Matriz de confusión" subtitulo="Cada fila es la tendencia real; cada columna, lo que predijo el modelo. La diagonal son los aciertos.">
        <div className="panel p-4">
          <MatrizConfusion matriz={data.matriz_confusion} />
        </div>
      </Seccion>

      <Seccion n={4} titulo="CNN contra Random Forest" subtitulo={`Mismos datos de entrenamiento y prueba. Ganador por F1: ${data.ganador}.`}>
        <Comparacion cnn={data.cnn} rf={data.random_forest} />
      </Seccion>
    </div>
  )
}
