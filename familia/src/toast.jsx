// Avisos curtos no rodapé, com ação opcional (ex.: "Desfazer").
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Icon } from './icons.jsx'

let current = null
let timer
const listeners = new Set()
const emit = () => listeners.forEach((l) => l())

export function toast(text, action, ms = action ? 5000 : 2500) {
  clearTimeout(timer)
  current = { text, action, id: Date.now() }
  emit()
  timer = setTimeout(() => {
    current = null
    emit()
  }, ms)
}

export function vibrate(ms = 12) {
  try {
    navigator.vibrate?.(ms)
  } catch {}
}

export function Toaster() {
  const t = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => current
  )
  if (!t) return null
  return (
    <div className="toast" key={t.id} role="status">
      <span>{t.text}</span>
      {t.action && (
        <button
          onClick={() => {
            t.action.run()
            current = null
            emit()
          }}
        >
          {t.action.label}
        </button>
      )}
    </div>
  )
}

// Arrastar para a esquerda revela botões (Editar, Apagar…) atrás da linha; soltar com mais da metade aberto
// deixa os botões à mostra. Só uma linha fica aberta por vez; tocar na linha aberta fecha.
// `acoes`: [{ rotulo, ic, perigo, run }].
let fecharAberta = null
const LARGURA_BOTAO = 80
export function SwipeAcoes({ acoes, className = '', children }) {
  const largura = LARGURA_BOTAO * acoes.length
  const [dx, setDx] = useState(0)
  const [aberta, setAberta] = useState(false)
  const s = useRef(null)
  const dxRef = useRef(0)
  const moveu = useRef(false)
  const setD = (v) => {
    dxRef.current = v
    setDx(v)
  }
  const fechar = useRef(() => {}).current
  const fecharAqui = () => {
    setAberta(false)
    setD(0)
    if (fecharAberta === fechar) fecharAberta = null
  }
  fechar.agora = fecharAqui
  useEffect(() => () => fecharAberta === fechar && (fecharAberta = null), [])

  const down = (e) => {
    if (e.button > 0) return
    s.current = { x: e.clientX, y: e.clientY, axis: null, base: aberta ? -largura : 0, id: e.pointerId }
    moveu.current = false
  }
  const move = (e) => {
    const st = s.current
    if (!st) return
    const ddx = e.clientX - st.x
    const ddy = e.clientY - st.y
    if (!st.axis && Math.hypot(ddx, ddy) > 8) {
      st.axis = Math.abs(ddx) > Math.abs(ddy) ? 'x' : 'y'
      if (st.axis === 'x') {
        try {
          e.currentTarget.setPointerCapture(st.id)
        } catch {}
      }
    }
    if (st.axis !== 'x') return
    moveu.current = true
    let v = st.base + ddx
    if (v > 0) v /= 4 // para a direita não há botões: resiste
    if (v < -largura) v = -largura + (v + largura) / 4
    setD(v)
  }
  const up = () => {
    const st = s.current
    s.current = null
    if (!st || st.axis !== 'x') return
    if (dxRef.current < -largura / 2) {
      if (fecharAberta && fecharAberta !== fechar) fecharAberta.agora()
      fecharAberta = fechar
      setAberta(true)
      setD(-largura)
      vibrate(8)
    } else fecharAqui()
  }

  return (
    <div className={'swipe-acoes ' + className + (aberta ? ' aberta' : '')}>
      <div className="swipe-acoes-botoes" style={{ width: largura, visibility: dx === 0 && !aberta ? 'hidden' : undefined }} aria-hidden={!aberta}>
        {acoes.map((a) => (
          <button
            type="button"
            key={a.rotulo}
            className={'sa-botao' + (a.perigo ? ' perigo' : '')}
            tabIndex={aberta ? 0 : -1}
            onClick={() => {
              fecharAqui()
              a.run()
            }}
          >
            {a.ic && <Icon name={a.ic} size={20} />}
            {a.rotulo}
          </button>
        ))}
      </div>
      <div
        className="swipe-acoes-fg"
        style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: s.current?.axis === 'x' ? 'none' : undefined }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => ((s.current = null), setD(aberta ? -largura : 0))}
        onClickCapture={(e) => {
          if (moveu.current || aberta) {
            // Depois de arrastar, o toque não conta; com os botões à mostra, tocar na linha só fecha.
            e.stopPropagation()
            e.preventDefault()
            if (!moveu.current) fecharAqui()
            moveu.current = false
          }
        }}
      >
        {children}
      </div>
    </div>
  )
}

// Arrastar para o lado no celular: direita conclui, esquerda apaga.
export function Swipe({ as: Tag = 'div', className = '', onRight, onLeft, rightLabel = 'Concluir', leftLabel = 'Apagar', children, ...resto }) {
  const [dx, setDx] = useState(0)
  const s = useRef(null)
  const moved = useRef(false)
  const dxRef = useRef(0)
  const setD = (v) => {
    dxRef.current = v
    setDx(v)
  }
  const LIMIT = 90

  const down = (e) => {
    if (e.pointerType === 'mouse') return
    s.current = { x: e.clientX, y: e.clientY, axis: null }
    moved.current = false
  }
  const move = (e) => {
    const st = s.current
    if (!st) return
    const ddx = e.clientX - st.x
    const ddy = e.clientY - st.y
    if (!st.axis && Math.hypot(ddx, ddy) > 8) st.axis = Math.abs(ddx) > Math.abs(ddy) ? 'x' : 'y'
    if (st.axis !== 'x') return
    moved.current = true
    const v = (ddx > 0 && !onRight) || (ddx < 0 && !onLeft) ? ddx / 5 : ddx
    setD(Math.max(-160, Math.min(160, v)))
  }
  const up = () => {
    if (!s.current) return
    const d = dxRef.current
    s.current = null
    setD(0)
    if (d > LIMIT && onRight) onRight()
    else if (d < -LIMIT && onLeft) onLeft()
  }

  return (
    <Tag className={'swipe ' + className} {...resto}>
      {dx !== 0 && (
        <div className={'swipe-bg ' + (dx > 0 ? 'right' : 'left') + (Math.abs(dx) > LIMIT ? ' ready' : '')}>
          <span>{dx > 0 ? rightLabel : leftLabel}</span>
        </div>
      )}
      <div
        className="swipe-fg"
        style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: s.current ? 'none' : undefined }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => ((s.current = null), setD(0))}
        onClickCapture={(e) => {
          if (moved.current) {
            e.stopPropagation()
            e.preventDefault()
            moved.current = false
          }
        }}
      >
        {children}
      </div>
    </Tag>
  )
}
