import { useEffect, useMemo, useRef, useState } from 'react'
import { byId, getState, list, remove, save, useStore } from '../store.js'
import { comResponsaveis, finalizeRepeat, fmtDate, money, today } from '../utils.js'
import { useMembers } from '../ui.jsx'
import { Icon } from '../icons.jsx'
import { toast, vibrate } from '../toast.jsx'
import { interpretar } from '../magia.js'
import { ehConta } from '../radar.js'
import { contexto } from '../contexto.js'
import { addItems, listaDeCompras } from './Lists.jsx'

// O + do menu: escolher o assunto, escrever e guardar. A frase é entendida pelas regras da barra mágica
// ("dentista amanhã às 15h"); "Mais opções" abre o formulário completo com o que já foi escrito.

const TIPOS = {
  agenda: { nome: 'Agenda', ic: 'calendar', cor: 'agenda', exemplo: 'Dentista amanhã às 15h', prefixo: 'evento', form: '#calendar/new' },
  tarefa: { nome: 'Tarefa', ic: 'tasks', cor: 'tarefas', exemplo: 'Levar o lixo hoje', prefixo: 'tarefa', form: '#tasks/new' },
  compra: { nome: 'Compra', ic: 'list', cor: 'compras', exemplo: 'Leite, pão e ovos', prefixo: 'compras' },
  conta: { nome: 'Conta', ic: 'budget', cor: 'contas', exemplo: 'Luz dia 10', prefixo: 'tarefa', form: '#tasks/new' },
}
const DA_TELA = { calendar: 'agenda', tasks: 'tarefa', lists: 'compra', meals: 'compra', budget: 'conta' }

const hhmmMais1 = (h) => {
  const [a, b] = h.split(':')
  return a === '23' ? '23:59' : `${String(Number(a) + 1).padStart(2, '0')}:${b}`
}

export default function Anotar({ tela, onClose, onFalar }) {
  const st = useStore()
  const membros = useMembers()
  const [tipo, setTipo] = useState(DA_TELA[tela] || 'agenda')
  const [texto, setTexto] = useState('')
  const campo = useRef(null)
  useEffect(() => {
    campo.current?.focus()
    const k = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  const T = TIPOS[tipo]
  const vazio = !texto.trim()
  const lido = useMemo(() => interpretar(`${T.prefixo}: ${texto}`, { membros }), [texto, tipo, membros.length])
  const dia = lido.data || (tela === 'calendar' && contexto.dia) || today()

  // O que vai ser guardado, já no formato do evento ou da tarefa.
  const montar = () => {
    const titulo = lido.titulo || texto.trim()
    const rep = finalizeRepeat(lido.repeat, lido.rule, dia)
    if (tipo === 'agenda') return { title: titulo, date: dia, allDay: !lido.hora, start: lido.hora || '09:00', end: lido.fim || (lido.hora ? hhmmMais1(lido.hora) : '10:00'), members: [...new Set([st.me, ...lido.pessoas])], place: '', notes: '', remind: 30, ...rep }
    const title = tipo === 'conta' && !ehConta({ title: titulo }) ? `Pagar ${titulo.charAt(0).toLowerCase()}${titulo.slice(1)}` : titulo
    return { title, due: dia, ...comResponsaveis([lido.responsavel, ...lido.pessoas]), points: 1, notes: tipo === 'conta' && lido.valor != null ? `Valor: ${money(lido.valor)}` : '', ...rep }
  }

  const guardar = (e) => {
    e.preventDefault()
    if (vazio) return campo.current?.focus()
    if (tipo === 'compra') {
      const l = listaDeCompras(st) || save('list', { title: 'Compras', icon: '🛒' })
      const antes = new Set(list(st, 'listItem').map((i) => i.id))
      const novos = addItems(st, l.id, texto)
      if (!novos.length) toast('Já estava na lista')
      else toast(novos.length === 1 ? 'Guardado nas compras' : `${novos.length} itens guardados nas compras`, { label: 'Desfazer', run: () => list(getState(), 'listItem').filter((i) => !antes.has(i.id) && novos.includes(i.title)).forEach((i) => remove(i.id)) })
    } else {
      const item = save(tipo === 'agenda' ? 'event' : 'task', montar())
      toast(`“${item.title}” guardado para ${dia === today() ? 'hoje' : fmtDate(dia, { weekday: 'long', day: 'numeric', month: 'short' })}`, { label: 'Desfazer', run: () => remove(item.id) })
    }
    vibrate()
    onClose()
  }

  const abrirFormulario = () => {
    contexto.rascunho = vazio ? (tipo === 'agenda' ? { date: dia } : { due: dia }) : montar()
    onClose()
    location.hash = T.form
  }

  const quando = `${dia === today() ? 'Hoje' : fmtDate(dia, { weekday: 'long', day: 'numeric', month: 'long' })}${tipo === 'agenda' ? (lido.hora ? `, às ${lido.hora}` : ', o dia todo') : ''}`
  const comQuem = tipo === 'compra' ? [] : [...new Set([lido.responsavel, ...lido.pessoas])].map((id) => byId(st, id)?.name).filter(Boolean)

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal anotar" role="dialog" aria-label="Anotar" onSubmit={guardar}>
        <header>
          <h2>Anotar</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
            <Icon name="x" size={26} />
          </button>
        </header>
        <div className="anotar-tipos">
          {Object.entries(TIPOS).map(([k, x]) => (
            <button type="button" key={k} aria-pressed={k === tipo} className={k === tipo ? 'on' : ''} style={{ '--cor': `var(--${x.cor})` }} onClick={() => (setTipo(k), campo.current?.focus())}>
              <Icon name={x.ic} size={28} stroke={1.9} />
              {x.nome}
            </button>
          ))}
        </div>
        <input ref={campo} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={T.exemplo} aria-label="O que anotar" autoComplete="off" enterKeyHint="done" />
        {!vazio && tipo !== 'compra' && (
          <p className="anotar-quando">
            {quando}
            {comQuem.length > 0 && `, com ${comQuem.join(' e ')}`}
          </p>
        )}
        <button className="btn primary big">Guardar</button>
        <div className="anotar-pe">
          {T.form && (
            <button type="button" onClick={abrirFormulario}>
              Mais opções
            </button>
          )}
          <button type="button" onClick={() => (onClose(), onFalar())}>
            <Icon name="mic" size={18} /> Falar ou buscar
          </button>
        </div>
      </form>
    </div>
  )
}
