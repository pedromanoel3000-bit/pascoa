import { useEffect, useRef, useState } from 'react'
import { byId, getState, list, remove, save, update, useStore } from '../store.js'
import { addDays, describeRepeat, encerrarAntes, eventsOn, finalizeRepeat, fmtDate, MONTHS, nextOccurrence, occursOn, pad, pularDia, parseYmd, today, WEEKDAYS, ymd } from '../utils.js'
import { Icon } from '../icons.jsx'
import { toast } from '../toast.jsx'
import { chave, concluirEvento, feito, repete } from '../eventos.js'
import { contexto, pegarRascunho } from '../contexto.js'
import { LinhaDoDia, montarDia } from './Dia.jsx'
import { useDieta } from './Dieta.jsx'
import { ApagarTarefa, TaskForm } from './Tasks.jsx'
import RepeatField from './Repeat.jsx'
import { Field, MemberPicker, Modal, PageHeader, PerguntaApagar, Segmented, useMembers, useNewIntent } from '../ui.jsx'

const JANELA_REPETIDOS = 30 // dias para trás em que um evento repetido sem concluir ainda conta como atrasado

// Eventos que passaram sem concluir: aparecem no dia de hoje até serem concluídos.
function atrasadosAte(hoje, events) {
  const lista = []
  for (const e of events) {
    if (!e.date || e.date >= hoje) continue
    if (!repete(e)) {
      const fim = e.endDate && e.endDate > e.date ? e.endDate : e.date
      if (fim < hoje && !feito(e, e.date)) lista.push({ e, dias: [e.date] })
      continue
    }
    const dias = []
    const de = e.date > addDays(hoje, -JANELA_REPETIDOS) ? e.date : addDays(hoje, -JANELA_REPETIDOS)
    for (let d = de; d < hoje; d = addDays(d, 1)) if (occursOn(e, d) && !feito(e, d)) dias.push(d)
    if (dias.length) lista.push({ e, dias })
  }
  return lista.sort((a, b) => a.dias[0].localeCompare(b.dias[0]))
}

const curta = (d) => fmtDate(d, { day: 'numeric', month: 'short' })

const REMIND = [['none', 'Sem lembrete'], [0, 'Na hora'], [10, '10 minutos antes'], [30, '30 minutos antes'], [60, '1 hora antes'], [120, '2 horas antes'], [1440, '1 dia antes']]

export default function Calendar() {
  const st = useStore()
  const dieta = useDieta()
  const members = useMembers()
  const hoje = today()
  const [sel, setSel] = useState(hoje)
  const [inicio, setInicio] = useState(hoje) // primeiro dia da faixa da semana
  const [view, setView] = useState('semana')
  const [month, setMonth] = useState(() => hoje.slice(0, 7))
  const [editing, setEditing] = useState(null)
  const [diaAberto, setDiaAberto] = useState(null) // em qual dia da repetição o evento foi aberto
  const [tarefa, setTarefa] = useState(null) // tarefa aberta aqui mesmo na agenda
  const [apagando, setApagando] = useState(null) // { e, dia, dias } ou { t }: perguntando o que apagar
  const [filter, setFilter] = useState([])
  const touch = useRef(null)
  useNewIntent(() => setEditing({ date: today(), ...pegarRascunho() }))
  // O + do menu usa o dia escolhido aqui.
  useEffect(() => {
    contexto.dia = sel
    return () => (contexto.dia = null)
  }, [sel])

  const abrir = (l, dia) => {
    if (l.tipo === 'refeicao') return (location.hash = '#meals')
    if (l.tipo === 'corrida') return (location.hash = '#meals/corrida')
    if (l.tipo === 'tarefa') return setTarefa(l.item)
    if (l.item.birthday) return l.item.members?.[0] ? (location.hash = '#wishes/' + l.item.members[0]) : undefined
    setDiaAberto(dia || null)
    setEditing(l.item)
  }

  // Arrastar um evento ou uma tarefa para o lado: Editar e Apagar. `dias`: os dias que passaram sem marcar.
  const apagarEvento = (e, dia, dias) => {
    const salvo = st.items[e.id] || e
    if (repete(salvo)) return setApagando({ e: salvo, dia, dias })
    remove(salvo.id)
    toast(`“${salvo.title}” apagado`, { label: 'Desfazer', run: () => save('event', { ...salvo, deleted: false }) })
  }
  const apagarTarefa = (t) => {
    const salva = st.items[t.id] || t
    if (!salva.done && salva.repeat && salva.repeat !== 'none') return setApagando({ t: salva })
    remove(salva.id)
    toast('Tarefa apagada', { label: 'Desfazer', run: () => save('task', { ...salva, deleted: false }) })
  }
  const acoesDe = (l, dia, dias) => {
    if (l.tipo === 'evento' && !l.item.birthday)
      return [
        { rotulo: 'Editar', ic: 'editar', run: () => abrir(l, dia) },
        { rotulo: 'Apagar', ic: 'trash', perigo: true, run: () => apagarEvento(l.item, dia, dias) },
      ]
    if (l.tipo === 'tarefa')
      return [
        { rotulo: 'Editar', ic: 'editar', run: () => setTarefa(l.item) },
        { rotulo: 'Apagar', ic: 'trash', perigo: true, run: () => apagarTarefa(l.item) },
      ]
    return null
  }

  const people = [...list(st, 'member'), ...list(st, 'contact')]
  let events = list(st, 'event')
  if (filter.length) events = events.filter((e) => !e.members?.length || e.members.some((m) => filter.includes(m)))
  const atrasos = sel === hoje ? atrasadosAte(hoje, events) : []

  const [y, m] = month.split('-').map(Number)
  const first = new Date(y, m - 1, 1)
  const start = addDays(ymd(first), -first.getDay())
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  const shift = (n) => {
    const d = new Date(y, m - 1 + n, 1)
    setMonth(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`)
  }
  const shiftSemana = (n) => {
    const d = addDays(inicio, n * 7)
    setInicio(d)
    setSel(d <= hoje && hoje < addDays(d, 7) ? hoje : d)
  }
  const trocarVisao = (v) => {
    if (v === 'semana' && (sel < inicio || sel > addDays(inicio, 6))) setInicio(sel >= hoje && sel <= addDays(hoje, 6) ? hoje : sel)
    if (v === 'mes') setMonth(sel.slice(0, 7))
    setView(v)
  }
  const arrastar = (mudar) => ({
    onTouchStart: (e) => (touch.current = e.touches[0].clientX),
    onTouchEnd: (e) => {
      const dx = e.changedTouches[0].clientX - (touch.current ?? e.changedTouches[0].clientX)
      if (Math.abs(dx) > 60) mudar(dx < 0 ? 1 : -1)
      touch.current = null
    },
  })
  const foraDaSemana = inicio !== hoje

  return (
    <div className="page">
      <PageHeader title="Agenda" />
      <Segmented options={[['semana', 'Semana'], ['mes', 'Mês'], ['proximos', 'Próximos']]} value={view} onChange={trocarVisao} />

      {view === 'semana' && (
        <div className="semana-caixa" {...arrastar(shiftSemana)}>
          <nav className="semana-faixa" aria-label="Escolher o dia">
            {Array.from({ length: 7 }, (_, i) => addDays(inicio, i)).map((d) => (
              <button type="button" key={d} className={d === sel ? 'on' : ''} aria-pressed={d === sel} onClick={() => setSel(d)} aria-label={fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' })}>
                <small>{d === hoje ? 'hoje' : WEEKDAYS[parseYmd(d).getDay()].toLowerCase()}</small>
                <b>{Number(d.slice(8))}</b>
                <i className={eventsOn(events, people, d).length ? 'tem' : ''} />
              </button>
            ))}
          </nav>
          {foraDaSemana && (
            <button type="button" className="link" onClick={() => (setInicio(hoje), setSel(hoje))}>
              Voltar para hoje
            </button>
          )}
        </div>
      )}

      {view === 'mes' && (
        <section className="card cal-mes">
          <div className="cal-nav">
            <button type="button" className="icon-btn" onClick={() => shift(-1)} aria-label="Mês anterior">
              <Icon name="esquerda" size={20} />
            </button>
            <h2>
              {MONTHS[m - 1]} {y}
            </h2>
            <button type="button" className="icon-btn" onClick={() => shift(1)} aria-label="Próximo mês">
              <Icon name="direita" size={20} />
            </button>
          </div>
          <div className="cal-grid" {...arrastar(shift)}>
            {WEEKDAYS.map((w) => (
              <div key={w} className="cal-wd">
                {w.toLowerCase()}
              </div>
            ))}
            {cells.map((d) => {
              const evs = eventsOn(events, people, d)
              return (
                <button type="button" key={d} className={'cal-cell' + (d.slice(0, 7) !== month ? ' out' : '') + (d === hoje ? ' today' : '') + (d === sel ? ' sel' : '')} aria-pressed={d === sel} onClick={() => setSel(d)}>
                  <span className="cal-num">{Number(d.slice(8))}</span>
                  <span className="cal-dots">
                    {evs.slice(0, 3).map((e) => (
                      <i key={e.id} style={{ '--c': colorOf(st, e) }} title={e.title}>
                        <span>{e.title}</span>
                      </i>
                    ))}
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {members.length > 1 && (
        <div className="filtros" role="group" aria-label="De quem">
          <button type="button" className={filter.length ? '' : 'on'} aria-pressed={!filter.length} onClick={() => setFilter([])}>
            Todos
          </button>
          {members.map((x) => (
            <button type="button" key={x.id} className={filter.includes(x.id) ? 'on' : ''} aria-pressed={filter.includes(x.id)} onClick={() => setFilter(filter.includes(x.id) ? filter.filter((i) => i !== x.id) : [...filter, x.id])}>
              {x.name}
            </button>
          ))}
        </div>
      )}

      {view === 'proximos' ? (
        <Proximos quem={filter} onAbrir={abrir} acoesDe={acoesDe} />
      ) : (
        <>
          {sel !== hoje && <h2 className="section-title">{fmtDate(sel, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>}
          <DiaCompleto {...montarDia(st, dieta, sel, filter)} onAbrir={(l) => abrir(l, sel)} acoesDe={(l) => acoesDe(l, sel)} />
          {atrasos.length > 0 && <Atrasados atrasos={atrasos} onAbrir={abrir} acoesDe={acoesDe} />}
        </>
      )}

      {editing && <EventForm initial={editing} dia={diaAberto} onClose={() => (setEditing(null), setDiaAberto(null))} />}
      {tarefa && <TaskForm initial={st.items[tarefa.id] || tarefa} onClose={() => setTarefa(null)} />}
      {apagando?.e && <ApagarEvento e={apagando.e} dia={apagando.dia} dias={apagando.dias} onClose={() => setApagando(null)} />}
      {apagando?.t && <ApagarTarefa task={apagando.t} onClose={() => setApagando(null)} />}
    </div>
  )
}

function colorOf(st, e) {
  if (e.birthday) return '#ffb224'
  return byId(st, e.members?.[0])?.color || '#8b8d98'
}

function DiaCompleto({ linhas, proximo, onAbrir, acoesDe }) {
  if (!linhas.length) return <p className="card vazio">Dia livre. Toque no + para anotar.</p>
  return (
    <section className="card dia-lista">
      {linhas.map((l) => (
        <LinhaDoDia key={l.id} l={l} proxima={l === proximo} onAbrir={onAbrir} acoes={acoesDe?.(l)} />
      ))}
    </section>
  )
}

// Compromissos que passaram e ninguém marcou: recolhidos, para não encher o dia.
function Atrasados({ atrasos, onAbrir, acoesDe }) {
  const concluirTodos = () => {
    if (!confirm(`Concluir os ${atrasos.length} compromissos que passaram?`)) return
    atrasos.forEach((a) => update(a.e.id, { concluidos: [...new Set([...(a.e.concluidos || []), ...a.dias.map((d) => chave(a.e, d))])].sort() }))
    toast('Compromissos concluídos')
  }
  // Apagar todos: o que se repete perde só os dias que passaram sem marcar; o que não se repete sai da agenda.
  const apagarTodos = () => {
    const n = atrasos.length
    const repetidos = atrasos.filter((a) => repete(a.e)).length
    const aviso = repetidos ? `\n\nOs que se repetem perdem só os dias que passaram; os próximos dias continuam na agenda.` : ''
    if (!confirm(`Apagar ${n === 1 ? 'o compromisso que passou' : `os ${n} compromissos que passaram`} sem marcar?${aviso}`)) return
    const antes = atrasos.map((a) => getState().items[a.e.id]).filter(Boolean)
    for (const { e, dias } of atrasos) {
      if (repete(e)) update(e.id, { pulados: [...new Set([...(e.pulados || []), ...dias])].sort() })
      else remove(e.id)
    }
    toast(n === 1 ? 'Compromisso apagado' : `${n} compromissos apagados`, { label: 'Desfazer', run: () => antes.forEach((x) => save('event', { ...x, deleted: false })) })
  }
  return (
    <details className="card dobra">
      <summary>Passaram sem marcar ({atrasos.length})</summary>
      <div className="dia-lista">
        {atrasos.map(({ e, dias }) => {
          const ultimo = dias[dias.length - 1]
          const l = { id: e.id, tipo: 'evento', item: e, ic: 'calendar', cor: 'agenda', titulo: `${e.title}, ${curta(ultimo)}`, hora: null, gente: e.members || [], ok: false, alternar: () => concluirEvento(e, dias) }
          return <LinhaDoDia key={e.id} l={l} onAbrir={() => onAbrir(l, ultimo)} acoes={acoesDe?.(l, ultimo, dias)} />
        })}
      </div>
      <div className="acoes-atrasados">
        {atrasos.length > 1 && (
          <button type="button" className="btn ghost" onClick={concluirTodos}>
            Concluir todos
          </button>
        )}
        <button type="button" className="btn ghost danger-texto" onClick={apagarTodos}>
          {atrasos.length > 1 ? 'Apagar todos' : 'Apagar'}
        </button>
      </div>
    </details>
  )
}

// Os próximos 60 dias que têm algum compromisso ou tarefa (sem as refeições, que são todo dia).
function Proximos({ quem, onAbrir, acoesDe }) {
  const st = useStore()
  const dieta = useDieta()
  const dias = Array.from({ length: 60 }, (_, i) => addDays(today(), i))
    .map((d) => ({ d, ...montarDia(st, dieta, d, quem, false) }))
    .filter((x) => x.linhas.length)
  if (!dias.length) return <p className="card vazio">Nada nos próximos 60 dias.</p>
  return dias.map((x) => (
    <section key={x.d} className="grupo">
      <h2 className="section-title">{x.d === today() ? 'Hoje' : fmtDate(x.d, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
      <DiaCompleto linhas={x.linhas} onAbrir={(l) => onAbrir(l, x.d)} acoesDe={(l) => acoesDe?.(l, x.d)} />
    </section>
  ))
}

// O que apagar de um evento que se repete. `oDia`: o dia aberto; `dias`: os dias que passaram sem marcar (vindo de Atrasados).
function opcoesApagarEvento(salvo, oDia, dias = null) {
  const antes = salvo
  const desfazer = { label: 'Desfazer', run: () => save('event', { ...antes, deleted: false }) }
  const opcoes = []
  if (dias?.length > 1)
    opcoes.push({
      rotulo: `Só os ${dias.length} dias que passaram`,
      detalhe: 'Apaga os dias que passaram sem marcar. Os próximos dias continuam na agenda.',
      run: () => {
        update(salvo.id, { pulados: [...new Set([...(salvo.pulados || []), ...dias])].sort() })
        toast(`“${salvo.title}”: ${dias.length} dias apagados`, desfazer)
      },
    })
  else
    opcoes.push({
      rotulo: 'Só este dia',
      detalhe: `Apaga só ${diaPorExtenso(oDia)}. Os outros dias continuam.`,
      run: () => {
        update(salvo.id, pularDia(salvo, oDia))
        toast(`“${salvo.title}” apagado só em ${curta(oDia)}`, desfazer)
      },
    })
  const desde = dias?.length ? dias[0] : oDia
  const fim = encerrarAntes(salvo, desde)
  if (fim)
    opcoes.push({
      rotulo: 'Este e os próximos',
      detalhe: `Apaga a partir de ${diaPorExtenso(desde)}. Os dias antes disso continuam na agenda.`,
      run: () => {
        update(salvo.id, fim)
        toast(`“${salvo.title}” não se repete mais a partir de ${curta(desde)}`, desfazer)
      },
    })
  opcoes.push({
    rotulo: 'Todos os dias',
    detalhe: 'Apaga o evento inteiro, inclusive os dias que já passaram.',
    perigo: true,
    run: () => {
      remove(salvo.id)
      toast(`“${salvo.title}” apagado`, desfazer)
    },
  })
  return opcoes
}

/** Pergunta o que apagar de um evento que se repete (usado ao arrastar a linha). */
function ApagarEvento({ e, dia, dias, onClose }) {
  const oDia = dia && occursOn(e, dia) ? dia : nextOccurrence(e, today()) || e.date
  return <PerguntaApagar titulo="Apagar evento que se repete" texto={`“${e.title}”, ${describeRepeat(e)}`} opcoes={opcoesApagarEvento(e, oDia, dias)} onClose={onClose} />
}

// Campos que o formulário muda: se nenhum mudou, salvar não precisa perguntar nada.
const mudou = (a, b) => {
  const f = (x) => JSON.stringify([x.title, x.date, x.endDate || '', !!x.allDay, x.start, x.end, x.repeat, x.rule || null, !!x.countdown, x.remind ?? 30, x.place || '', x.members || [], x.notes || ''])
  return f(a) !== f(b)
}

// Dia e mês curtos por extenso: "segunda, 16 de novembro".
const diaPorExtenso = (d) => fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' })

function EventForm({ initial, dia, onClose }) {
  const st = useStore()
  const [perguntando, setPerguntando] = useState(null) // 'apagar' | 'salvar'
  const [ev, setEv] = useState({ title: '', allDay: false, start: '09:00', end: '10:00', repeat: 'none', members: [st.me], place: '', notes: '', ...initial })
  const set = (k) => (e) => setEv({ ...ev, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  // O que está gravado (não o que está sendo editado no formulário) decide como salvar e apagar.
  const salvo = st.items[ev.id] || ev
  const serie = !!ev.id && repete(salvo)
  // Dia da repetição em que o evento foi aberto (ou o próximo, se não veio de um dia).
  const oDia = serie ? (dia && occursOn(salvo, dia) ? dia : nextOccurrence(salvo, today()) || salvo.date) : null
  const salvarTudo = () => save('event', { ...ev, ...finalizeRepeat(ev.repeat, ev.rule, ev.date) })
  const submit = (e) => {
    e.preventDefault()
    if (serie && mudou(ev, salvo)) return setPerguntando('salvar')
    salvarTudo()
    onClose()
  }
  const desfazer = (antes, nova) => ({
    label: 'Desfazer',
    run: () => {
      if (nova) remove(nova.id)
      save('event', { ...antes, deleted: false })
    },
  })
  // Evento que se repete: a mudança vale só para o dia aberto, daqui para frente ou para a série inteira.
  const opcoesSalvar = () => {
    const antes = salvo
    const moveu = ev.date !== salvo.date // mudou a data no formulário: o evento vai para essa data
    const novaRepeticao = ev.repeat !== salvo.repeat || JSON.stringify(ev.rule || null) !== JSON.stringify(salvo.rule || null)
    const fim = encerrarAntes(salvo, oDia)
    const { id, createdAt, createdBy, updatedAt, pulados, concluidos, until, ...dados } = ev
    const opcoes = []
    if (!novaRepeticao)
      opcoes.push({
        rotulo: 'Só este dia',
        detalhe: `A mudança vale só para ${diaPorExtenso(oDia)}. Os outros dias continuam como estavam.`,
        run: () => {
          const data = moveu ? ev.date : oDia
          update(salvo.id, pularDia(salvo, oDia))
          const nova = save('event', { ...dados, date: data, endDate: '', repeat: 'none', rule: null, concluidos: (salvo.concluidos || []).includes(oDia) ? [data] : [], origem: salvo.id })
          toast(`“${nova.title}” mudou só em ${curta(data)}`, desfazer(antes, nova))
        },
      })
    if (fim)
      opcoes.push({
        rotulo: 'Este e os próximos',
        detalhe: `A mudança vale a partir de ${diaPorExtenso(oDia)}. Os dias que já passaram continuam como estavam.`,
        run: () => {
          const inicio = moveu ? ev.date : oDia
          // "Depois de N vezes" continua terminando no mesmo dia, em vez de recomeçar a contagem.
          const mesmaContagem = ev.rule?.end === 'count' && salvo.rule?.end === 'count' && Number(ev.rule.count) === Number(salvo.rule.count)
          const rule = mesmaContagem ? { ...ev.rule, end: 'until', until: salvo.rule.until } : ev.rule
          update(salvo.id, { ...fim, pulados: (salvo.pulados || []).filter((d) => d < oDia), concluidos: (salvo.concluidos || []).filter((d) => d < oDia) })
          const nova = save('event', {
            ...dados,
            date: inicio,
            ...finalizeRepeat(ev.repeat, rule, inicio),
            pulados: (salvo.pulados || []).filter((d) => d >= oDia),
            concluidos: (salvo.concluidos || []).filter((d) => d >= oDia),
            origem: salvo.id,
          })
          toast(`“${nova.title}” mudou a partir de ${curta(inicio)}`, desfazer(antes, nova))
        },
      })
    opcoes.push({
      rotulo: 'Todos os dias',
      detalhe: 'Muda a série inteira, inclusive os dias que já passaram.',
      run: () => {
        salvarTudo()
        toast(`“${ev.title}” atualizado em todos os dias`, desfazer(antes))
      },
    })
    return opcoes
  }
  const del = () => {
    if (serie) return setPerguntando('apagar')
    if (confirm('Apagar este evento?')) {
      remove(ev.id)
      onClose()
    }
  }
  // Evento que se repete: só o dia aberto, daqui para frente ou a série inteira.
  const opcoesApagar = () => opcoesApagarEvento(salvo, oDia)
  return (
    <>
      <Modal title={ev.id ? 'Editar evento' : 'Novo evento'} onClose={onClose}>
        <form className="form" onSubmit={submit}>
          <Field label="Título">
            <input value={ev.title} onChange={set('title')} required autoFocus placeholder="Consulta no dentista" />
          </Field>
          <div className="row2">
            <Field label="Data">
              <input type="date" value={ev.date} onChange={set('date')} required />
            </Field>
            <Field label="Até (opcional)">
              <input type="date" value={ev.endDate || ''} min={ev.date} onChange={set('endDate')} />
            </Field>
          </div>
          <label className="check">
            <input type="checkbox" checked={ev.allDay} onChange={set('allDay')} /> Dia inteiro
          </label>
          {!ev.allDay && (
            <div className="row2">
              <Field label="Início">
                <input type="time" value={ev.start} onChange={set('start')} />
              </Field>
              <Field label="Fim">
                <input type="time" value={ev.end} onChange={set('end')} />
              </Field>
            </div>
          )}
          <RepeatField repeat={ev.repeat} rule={ev.rule} anchor={ev.date} onChange={(repeat, rule) => setEv({ ...ev, repeat, rule })} />
          {serie && <p className="muted small dia-aberto">Você abriu {diaPorExtenso(oDia)}. Ao salvar uma mudança, o app pergunta se ela vale só para esse dia, para os próximos ou para todos.</p>}
          <label className="check">
            <input type="checkbox" checked={!!ev.countdown} onChange={set('countdown')} /> Contar os dias que faltam (no Início)
          </label>
          <Field label={ev.allDay ? 'Lembrete (dia inteiro: às 8h do dia)' : 'Lembrete'}>
            <select value={String(ev.remind ?? 30)} onChange={(e) => setEv({ ...ev, remind: e.target.value === 'none' ? 'none' : Number(e.target.value) })}>
              {REMIND.map(([v, l]) => (
                <option key={v} value={String(v)}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Local">
            <input value={ev.place} onChange={set('place')} />
          </Field>
          <Field label="Quem participa">
            <MemberPicker value={ev.members} onChange={(members) => setEv({ ...ev, members })} />
          </Field>
          <Field label="Observações">
            <textarea value={ev.notes} onChange={set('notes')} rows={2} />
          </Field>
          <div className="row">
            {ev.id && (
              <button type="button" className="btn danger" onClick={del}>
                Apagar
              </button>
            )}
            <span className="grow" />
            <button className="btn primary">Salvar</button>
          </div>
        </form>
      </Modal>
      {perguntando && (
        <PerguntaApagar
          titulo={perguntando === 'apagar' ? 'Apagar evento que se repete' : 'Salvar a mudança em quais dias?'}
          texto={`“${salvo.title}”, ${describeRepeat(salvo)}`}
          opcoes={perguntando === 'apagar' ? opcoesApagar() : opcoesSalvar()}
          onClose={(feito) => (feito ? onClose() : setPerguntando(null))}
        />
      )}
    </>
  )
}
