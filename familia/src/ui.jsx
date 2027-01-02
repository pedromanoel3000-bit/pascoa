import { createContext, useContext, useEffect, useRef } from 'react'
import { Icon, Simbolo } from './icons.jsx'
import { byId, list, useStore } from './store.js'

export function Avatar({ member, size = 36 }) {
  if (!member) return <span className="avatar" style={{ width: size, height: size, background: '#999' }}>?</span>
  return (
    <span className="avatar" title={member.name} style={{ width: size, height: size, '--av': member.color, fontSize: size * 0.5 }}>
      {member.photo ? (
        <img src={member.photo} alt="" />
      ) : (
        <>
          <span className="av-rosto">{member.emoji || member.name?.[0]?.toUpperCase()}</span>
          <span className="av-letra">{member.name?.[0]?.toUpperCase()}</span>
        </>
      )}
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
          <button className="icon-btn" onClick={onClose} aria-label="Fechar"><Icon name="x" /></button>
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
      <div className="empty-icon"><Simbolo e={icon} size={34} /></div>
      <p>{text}</p>
      {children}
    </div>
  )
}

/** Cor e ícone do assunto da tela aberta (vêm do App). */
export const Assunto = createContext({ ic: 'home' })

/** Cabeçalho da tela: a faixa com a cor do assunto, o título e o ícone. `children`: botões da tela. */
export function PageHeader({ title, voltar, ic, children }) {
  const assunto = useContext(Assunto)
  return (
    <>
    <header className={'faixa' + (children || voltar ? ' com-acoes' : '')}>
      <div className="faixa-dentro">
        {voltar && (
          <a href={voltar[0]} className="faixa-voltar">
            <Icon name="esquerda" size={20} stroke={2.4} /> {voltar[1]}
          </a>
        )}
        <div className="faixa-linha">
          <h1>{title}</h1>
          {children ? <div className="faixa-acoes">{children}</div> : <Icon name={ic || assunto.ic} size={44} stroke={1.7} />}
        </div>
      </div>
    </header>
    {assunto.avisos}
    </>
  )
}

/** Botão da faixa para criar algo próprio daquela tela. */
export function Novo({ onClick, children }) {
  return (
    <button type="button" className="faixa-novo" onClick={onClick}>
      <Icon name="plus" size={20} stroke={2.6} /> {children}
    </button>
  )
}

export function Segmented({ options, value, onChange }) {
  return (
    <div className="segmented">
      {options.map(([v, label]) => (
        <button type="button" key={v} className={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => onChange(v)}>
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
