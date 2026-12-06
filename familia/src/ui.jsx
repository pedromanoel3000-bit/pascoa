import { useEffect, useRef } from 'react'
import { Icon } from './icons.jsx'
import { byId, list, useStore } from './store.js'

export function Avatar({ member, size = 36 }) {
  if (!member) return <span className="avatar" style={{ width: size, height: size, background: '#999' }}>?</span>
  return (
    <span className="avatar" title={member.name} style={{ width: size, height: size, background: member.color, fontSize: size * 0.5 }}>
      {member.photo ? <img src={member.photo} alt="" /> : member.emoji || member.name?.[0]?.toUpperCase()}
    </span>
  )
}

export function MemberAvatar({ id, size }) {
  const st = useStore()
  return <Avatar member={byId(st, id)} size={size} />
}

export function useMembers() {
  const st = useStore()
  return list(st, 'member').sort((a, b) => a.createdAt - b.createdAt)
}

export function Modal({ title, onClose, children, footer }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label={title}>
        <header>
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Fechar">✕</button>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </div>
  )
}

/**
 * Pergunta o que apagar de algo que se repete.
 * `opcoes`: [{ rotulo, detalhe, run, perigo }]. Depois de escolher, chama onClose(true); ao cancelar, onClose().
 */
export function PerguntaApagar({ titulo = 'Apagar', texto, opcoes, onClose }) {
  return (
    <Modal title={titulo} onClose={() => onClose()}>
      {texto && <p className="muted small apagar-texto">{texto}</p>}
      <div className="apagar-opcoes">
        {opcoes.map((o) => (
          <button
            key={o.rotulo}
            type="button"
            className={'apagar-op' + (o.perigo ? ' perigo' : '')}
            onClick={() => {
              o.run()
              onClose(true)
            }}
          >
            <b>{o.rotulo}</b>
            {o.detalhe && <small>{o.detalhe}</small>}
          </button>
        ))}
        <button type="button" className="btn ghost" onClick={() => onClose()}>
          Cancelar
        </button>
      </div>
    </Modal>
  )
}

export function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  )
}

export function MemberPicker({ value = [], onChange, single = false }) {
  const members = useMembers()
  const toggle = (id) => {
    if (single) onChange(value[0] === id ? [] : [id])
    else onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id])
  }
  return (
    <div className="member-picker">
      {members.map((m) => (
        <button type="button" key={m.id} className={'chip' + (value.includes(m.id) ? ' on' : '')} style={{ '--c': m.color }} onClick={() => toggle(m.id)}>
          <Avatar member={m} size={22} /> {m.name}
        </button>
      ))}
    </div>
  )
}

export function Empty({ icon, text, children }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      <p>{text}</p>
      {children}
    </div>
  )
}

/** Título com destaque: "Como a gente *divide*" deixa "divide" em itálico. */
export function Titulo({ texto }) {
  if (typeof texto !== 'string' || !texto.includes('*')) return texto
  return texto.split(/\*([^*]+)\*/).map((parte, i) => (i % 2 ? <em key={i} className="destaque">{parte}</em> : parte))
}

/** Cabeçalho da página. `kicker`: linha pequena acima do título. */
export function PageHeader({ title, kicker, children }) {
  return (
    <div className="page-header">
      <div className="grow page-titulo">
        {kicker && <small className="page-kicker">{kicker}</small>}
        <h1>
          <Titulo texto={title} />
        </h1>
      </div>
      <div className="page-actions">{children}</div>
    </div>
  )
}

export function Fab({ onClick, label = 'Adicionar', aberto }) {
  return (
    <button className={'fab' + (aberto ? ' aberto' : '')} onClick={onClick} aria-label={label} aria-expanded={aberto === undefined ? undefined : aberto}>
      <Icon name="plus" size={28} stroke={2.5} />
    </button>
  )
}

export function Segmented({ options, value, onChange }) {
  return (
    <div className="segmented">
      {options.map(([v, label]) => (
        <button key={v} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  )
}

// Abre o formulário de "novo" quando a página é aberta por um atalho (#pagina/new).
export function useNewIntent(open) {
  const ref = useRef(open)
  ref.current = open
  useEffect(() => {
    // Só atende o atalho da própria página (senão a página que está saindo "pega" o atalho da outra).
    const mine = location.hash.slice(1).split('/')[0]
    const check = () => {
      const [page, intent] = location.hash.slice(1).split('/')
      if (page === mine && intent === 'new') {
        history.replaceState(null, '', '#' + page)
        ref.current()
      }
    }
    check()
    window.addEventListener('hashchange', check)
    return () => window.removeEventListener('hashchange', check)
  }, [])
}
