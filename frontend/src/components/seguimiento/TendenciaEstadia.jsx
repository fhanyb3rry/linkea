import { TrendingDown, TrendingUp, Minus } from 'lucide-react'
import useFetch from '../../hooks/useFetch'
import { getTendenciaEstadia } from '../../services/api'
import { Seccion } from './ui'

// Lenguaje cotidiano: aquí nunca se habla de redes neuronales ni de porcentajes de modelo.
const TENDENCIAS = {
  favorable: {
    titulo: 'Buen ritmo',
    texto: 'Las bitácoras muestran que cada vez se dedican más horas y que se validan con rapidez.',
    textoPropio: 'Tus bitácoras muestran que cada vez dedicas más horas y la empresa las valida con rapidez. Sigue así.',
    Icono: TrendingUp,
    color: 'var(--teal)',
  },
  estable: {
    titulo: 'Ritmo constante',
    texto: 'El ritmo se ha mantenido parejo durante toda la estadía.',
    textoPropio: 'Tu ritmo se ha mantenido parejo durante la estadía. Si quieres avanzar más rápido, puedes sumar algunas horas por semana.',
    Icono: Minus,
    color: 'var(--accent)',
  },
  descendente: {
    titulo: 'El ritmo ha bajado',
    texto: 'Cada vez se registran menos horas o hay bitácoras sin validar. Conviene platicar para retomar el paso a tiempo.',
    textoPropio: 'Cada vez registras menos horas o hay bitácoras sin validar. Platica con tu asesor para retomar el paso a tiempo.',
    Icono: TrendingDown,
    color: 'var(--brand)',
  },
}

const AVISOS = {
  sin_torch: 'Esta función aún no está disponible en el servidor.',
  sin_modelo: 'Esta función aún no está disponible.',
  error_modelo: 'Esta función no está disponible por ahora.',
}

// Barras sencillas: horas promedio por bitácora al inicio, a la mitad y al final de la estadía.
function RitmoPorEtapa({ tramos, color }) {
  const max = Math.max(...tramos.map((t) => t.horas_promedio), 1)
  return (
    <ul className="grid grid-cols-3 gap-3" aria-label="Horas promedio por bitácora en cada etapa">
      {tramos.map((t) => (
        <li key={t.nombre} className="flex flex-col items-center gap-2 font-body">
          <div className="flex h-24 w-full items-end rounded-lg bg-canvas px-3 pb-0">
            <div
              className="w-full rounded-t-md"
              style={{ height: `${Math.max(8, (t.horas_promedio / max) * 100)}%`, background: color }}
            />
          </div>
          <p className="font-heading text-lg text-ink">{t.horas_promedio} h</p>
          <p className="text-xs text-muted">{t.nombre}</p>
        </li>
      ))}
    </ul>
  )
}

export default function TendenciaEstadia({ seguimientoId, bitacoras, propia = false }) {
  // Se vuelve a consultar cuando cambia la cantidad de bitácoras (alta o borrado).
  const { data, error, loading } = useFetch(() => getTendenciaEstadia(seguimientoId), [seguimientoId, bitacoras])

  if (loading && !data) return null
  if (!data) {
    // Antes esto no mostraba nada y escondía el fallo; ahora avisa y deja el detalle en la consola.
    if (error) console.error('Ritmo de la estadía:', error)
    return (
      <Seccion title="Ritmo de la estadía">
        <p className="font-body text-sm text-muted">No se pudo calcular el ritmo en este momento. Intenta de nuevo más tarde.</p>
      </Seccion>
    )
  }

  if (!data.disponible) {
    const texto =
      data.motivo === 'pocas_bitacoras'
        ? `Con ${data.faltan === 1 ? 'una bitácora más' : `${data.faltan} bitácoras más`} se podrá ver cómo va el ritmo de la estadía.`
        : (AVISOS[data.motivo] ?? 'Por ahora no hay información de tendencia.')
    return (
      <Seccion title="Ritmo de la estadía">
        <p className="font-body text-sm text-muted">{texto}</p>
      </Seccion>
    )
  }

  const { titulo, texto: textoGeneral, textoPropio, Icono, color } = TENDENCIAS[data.tendencia]
  const texto = propia ? textoPropio : textoGeneral
  return (
    <Seccion title="Ritmo de la estadía" description="Se calcula con las bitácoras, de la primera a la más reciente.">
      <div className="grid gap-6 md:grid-cols-[1fr_1.2fr] md:items-center">
        <div className="flex items-start gap-4">
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full"
            style={{ background: 'var(--brand-soft)', color }}
          >
            <Icono className="h-6 w-6" />
          </span>
          <div>
            <p className="font-heading text-xl text-ink">{titulo}</p>
            <p className="mt-1 font-body text-sm text-muted">{texto}</p>
          </div>
        </div>
        <RitmoPorEtapa tramos={data.tramos} color={color} />
      </div>
    </Seccion>
  )
}
