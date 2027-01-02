import { useEffect, useState } from 'react'
import { byId, getState, list, remove, save, update, useStore } from '../store.js'
import { addDays, comResponsaveis, describeRepeat, finalizeRepeat, fmtDate, joinPt, nextTaskDue, quemGanhaPontos, responsaveis, today } from '../utils.js'
import { Avatar, Empty, Field, MemberPicker, Modal, PageHeader, PerguntaApagar, Segmented, useMembers, useNewIntent } from '../ui.jsx'
import { Swipe, toast, vibrate } from '../toast.jsx'
import { Icon } from '../icons.jsx'
import { pegarRascunho } from '../contexto.js'
import RepeatField from './Repeat.jsx'
import { CampoProjeto } from './Projetos.jsx'

// Na escala, a próxima vez vai para a pessoa seguinte da lista.
export function nextAssignee(task) {
  const r = task.rotation || []
  const atual = responsaveis(task)[0] || null
  if (r.length < 2) return atual
  const i = r.indexOf(atual)
  return r[(i + 1) % r.length]
}

// Quem fica com a próxima vez de uma tarefa repetida: na escala, a pessoa seguinte; sem escala, os mesmos responsáveis.
const proximosResponsaveis = (task) => ((task.rotation || []).length > 1 ? [nextAssignee(task)] : responsaveis(task))

// Concluir (ou reabrir) uma tarefa. Se ela se repete, cria a próxima vez.
// Devolve o novo prazo, ou null quando a repetição terminou.
export function toggleTask(task, me) {
  let nextDue
  if (!task.done && task.repeat && task.repeat !== 'none') {
    nextDue = nextTaskDue(task)
    if (nextDue) save('task', novaVez(task, nextDue, proximosResponsaveis(task)))
  }
  update(task.id, task.done ? { done: false } : { done: true, doneBy: me, doneAt: Date.now(), repeat: 'none', rule: null, rotation: [] })
  return nextDue
}

const repete = (t) => !t.done && t.repeat && t.repeat !== 'none'
const novaVez = (task, due, quem) => ({ ...task, id: undefined, createdAt: undefined, createdBy: undefined, done: false, doneBy: null, doneAt: null, due, ...comResponsaveis(quem) })

// Apagar só esta vez de uma tarefa que se repete: a série continua na próxima data, com as mesmas pessoas.
// As vezes já concluídas ficam guardadas como tarefas separadas e não mudam. Devolve a próxima vez criada (ou null).
export function pularTarefa(task) {
  const due = nextTaskDue(task)
  const nova = due ? save('task', novaVez(task, due, responsaveis(task))) : null
  remove(task.id)
  return nova
}

/** Pergunta, para uma tarefa que se repete, se apaga só esta vez ou esta e as próximas. */
export function ApagarTarefa({ task, onClose }) {
  const proxima = nextTaskDue(task)
  const desfazer = (nova) => ({
    label: 'Desfazer',
    run: () => {
      if (nova) remove(nova.id)
      save('task', { ...task, deleted: false })
    },
  })
  return (
    <PerguntaApagar
      titulo="Apagar tarefa que se repete"
      texto={`“${task.title}”, ${describeRepeat(task)}`}
      opcoes={[
        {
          rotulo: 'Só esta vez',
          detalhe: proxima ? `A tarefa continua: a próxima vez fica para ${fmtDate(proxima).replace(/\.$/, '')}.` : 'Era a última vez da repetição, então nada mais fica marcado.',
          run: () => {
            const nova = pularTarefa(task)
            toast(nova ? `Pulada esta vez. Próxima: ${fmtDate(nova.due)}` : 'Tarefa apagada', desfazer(nova))
          },
        },
        {
          rotulo: 'Esta e as próximas',
          detalhe: 'Encerra a repetição. As vezes que já foram concluídas continuam no histórico.',
          perigo: true,
          run: () => {
            remove(task.id)
            toast('Tarefa apagada', desfazer(null))
          },
        },
      ]}
      onClose={onClose}
    />
  )
}

export default function Tasks() {
  const st = useStore()
  const members = useMembers()
  const [filter, setFilter] = useState('all')
  const [editing, setEditing] = useState(null)
  useNewIntent(() => setEditing(pegarRascunho()))
  // #tasks/<id>: abre aquela tarefa (vindo da busca, do Radar ou de um link).
  useEffect(() => {
    const abrirDoEndereco = () => {
      const id = /^#tasks\/([\w-]+)$/.exec(location.hash)?.[1]
      if (!id) return
      const t = getState().items[id]
      history.replaceState(null, '', '#tasks')
      if (t && !t.deleted) setEditing(t)
      else toast('Essa tarefa não existe mais')
    }
    abrirDoEndereco()
    window.addEventListener('hashchange', abrirDoEndereco)
    return () => window.removeEventListener('hashchange', abrirDoEndereco)
  }, [])
  let tasks = list(st, 'task')
  if (filter === 'mine') tasks = tasks.filter((t) => responsaveis(t).includes(st.me))
  const open = tasks.filter((t) => !t.done).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'))
  const done = tasks
    .filter((t) => t.done)
    .sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0))
    .slice(0, 20)

  // Placar: pontos das tarefas concluídas nos últimos 7 dias. Os pontos são dos responsáveis, não de quem marcou.
  const week = Date.now() - 7 * 86400000
  const feitas = list(st, 'task').filter((t) => t.done && t.doneAt > week)
  const score = members
    .map((m) => ({ m, n: feitas.filter((t) => quemGanhaPontos(t).includes(m.id)).reduce((s, t) => s + (Number(t.points) || 1), 0) }))
    .sort((a, b) => b.n - a.n)
  const maior = Math.max(1, ...score.map((x) => x.n))

  return (
    <div className="page">
      <PageHeader title="Tarefas" />
      <Segmented options={[['all', 'De todos'], ['mine', 'Minhas']]} value={filter} onChange={setFilter} />

      {open.length === 0 && <Empty icon="✅" text="Nenhuma tarefa para fazer. Toque no + para anotar." />}
      {open.length > 0 && (
        <section className="card lista">
          {open.map((t) => (
            <TaskRow key={t.id} task={t} onOpen={() => setEditing(t)} />
          ))}
        </section>
      )}

      <section className="card pontos" aria-label="Pontos da semana">
        <h2>Pontos da semana</h2>
        {score.map(({ m, n }) => (
          <div key={m.id} className="score-item">
            <Avatar member={m} size={32} />
            <span className="pontos-nome">{m.name}</span>
            <span className="pontos-barra">
              <i style={{ width: `${(n / maior) * 100}%`, '--av': m.color }} />
            </span>
            <b>{n}</b>
          </div>
        ))}
      </section>

      {done.length > 0 && (
        <details className="card dobra">
          <summary>Concluídas</summary>
          <div className="lista">
            {done.map((t) => (
              <TaskRow key={t.id} task={t} onOpen={() => setEditing(t)} />
            ))}
          </div>
        </details>
      )}
      {editing && <TaskForm initial={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

const quando = (d) => (d === today() ? 'hoje' : d === addDays(today(), 1) ? 'amanhã' : fmtDate(d, { day: 'numeric', month: 'short' }))

function TaskRow({ task, onOpen }) {
  const st = useStore()
  const late = !task.done && task.due && task.due < today()
  const next = !task.done && task.rotation?.length > 1 ? byId(st, nextAssignee(task)) : null
  const projeto = task.projetoId ? byId(st, task.projetoId) : null
  const toggle = () => {
    const nextDue = toggleTask(task, st.me)
    if (!task.done) {
      vibrate()
      // Quem marcou não é responsável: avisa para quem foram os pontos.
      const donos = responsaveis(task)
      const pontos = donos.length && !donos.includes(st.me) ? `. ${Number(task.points) === 1 || !task.points ? '1 ponto' : `${task.points} pontos`} para ${joinPt(donos.map((id) => byId(st, id)?.name).filter(Boolean))}` : ''
      toast(`“${task.title}” concluída${pontos}${nextDue === null ? '. Era a última vez da repetição.' : ''}`)
    }
  }
  const [perguntando, setPerguntando] = useState(false)
  const del = () => {
    if (repete(task)) return setPerguntando(true)
    const before = task
    remove(task.id)
    toast('Tarefa apagada', { label: 'Desfazer', run: () => save('task', { ...before, deleted: false }) })
  }
  return (
    <>
      <Swipe className="task-swipe" onRight={toggle} onLeft={del} rightLabel={task.done ? 'Reabrir' : 'Concluir'}>
        <div className={'task-row' + (task.done ? ' done' : '')}>
          <input type="checkbox" checked={!!task.done} onChange={toggle} aria-label={task.title} />
          <button className="grow task-main" onClick={onOpen}>
            <b>{task.title}</b>
            <span className="task-info">
              {task.due && <span className={late ? 'late' : ''}>{late ? `Venceu ${quando(task.due)}` : quando(task.due)}</span>}
              {task.repeat && task.repeat !== 'none' && (
                <span>
                  <Icon name="repetir" size={14} /> {describeRepeat(task)}
                </span>
              )}
              {next && <span>Depois: {next.name}</span>}
              {task.points > 1 && <span>{task.points} pontos</span>}
              {projeto && (
                <span
                  className="tag-projeto"
                  role="link"
                  onClick={(e) => {
                    e.stopPropagation()
                    location.hash = '#projetos/' + projeto.id
                  }}
                >
                  {projeto.title}
                </span>
              )}
            </span>
          </button>
          <Responsaveis ids={responsaveis(task)} size={30} />
        </div>
      </Swipe>
      {perguntando && <ApagarTarefa task={task} onClose={() => setPerguntando(false)} />}
    </>
  )
}

/** Fotos dos responsáveis, uma sobre a outra (até 3; depois mostra +N). */
export function Responsaveis({ ids, size = 24 }) {
  const st = useStore()
  const pessoas = ids.map((id) => byId(st, id)).filter(Boolean)
  if (!pessoas.length) return null
  const nomes = pessoas.map((m) => m.name).join(', ')
  const extra = pessoas.length > 3 ? pessoas.length - 2 : 0
  return (
    <span className="avatars resp" title={nomes} aria-label={`Responsáveis: ${nomes}`}>
      {pessoas.slice(0, extra ? 2 : 3).map((m) => (
        <Avatar key={m.id} member={m} size={size} />
      ))}
      {extra > 0 && (
        <span className="resp-mais" style={{ width: size, height: size }}>
          +{extra}
        </span>
      )}
    </span>
  )
}

export function TaskForm({ initial, onClose }) {
  const st = useStore()
  const [perguntando, setPerguntando] = useState(false)
  const salvo = (t) => st.items[t.id] || t
  const [t, setT] = useState(() => {
    const base = { title: '', due: '', repeat: 'none', points: 1, notes: '', ...initial }
    return { ...base, assignees: responsaveis(base) }
  })
  const set = (k) => (e) => setT({ ...t, [k]: e.target.value })
  const rotating = t.repeat !== 'none'
  const escala = rotating && (t.rotation || []).length > 1
  const submit = (e) => {
    e.preventDefault()
    const rotation = rotating ? t.rotation || [] : []
    // Com escala, cada vez é de uma pessoa só: a que está na vez (ou a primeira da escala).
    const quem = rotation.length > 1 ? [t.assignees.find((id) => rotation.includes(id)) || rotation[0]] : t.assignees
    // Tarefa repetida precisa de um prazo para saber quando é a próxima vez.
    const due = t.repeat !== 'none' && !t.due ? today() : t.due
    save('task', { ...t, rotation, ...comResponsaveis(quem), due, ...finalizeRepeat(t.repeat, t.rule, due) })
    onClose()
  }
  return (
    <>
      <Modal title={t.id ? 'Editar tarefa' : 'Nova tarefa'} onClose={onClose}>
        <form className="form" onSubmit={submit}>
          <Field label="O que precisa ser feito">
            <input value={t.title} onChange={set('title')} required autoFocus placeholder="Levar o lixo para fora" />
          </Field>
          <Field label={escala ? 'Responsável desta vez' : 'Responsáveis (toque em quantas pessoas quiser)'}>
            <MemberPicker single={escala} value={escala ? t.assignees.slice(0, 1) : t.assignees} onChange={(assignees) => setT({ ...t, assignees })} />
          </Field>
          <div className="row2">
            <Field label="Prazo">
              <input type="date" value={t.due} onChange={set('due')} />
            </Field>
            <Field label="Pontos">
              <input type="number" min="1" max="100" value={t.points} onChange={set('points')} />
            </Field>
          </div>
          <RepeatField repeat={t.repeat} rule={t.rule} anchor={t.due || today()} onChange={(repeat, rule) => setT({ ...t, repeat, rule })} />
          <CampoProjeto value={t.projetoId} onChange={(projetoId) => setT({ ...t, projetoId })} />
          {rotating && (
            <Field label="Escala: revezar entre (toque na ordem do revezamento)">
              <MemberPicker
                value={t.rotation || []}
                onChange={(rotation) => {
                  const naVez = t.assignees.find((id) => rotation.includes(id))
                  setT({ ...t, rotation, assignees: rotation.length > 1 ? [naVez || rotation[0]] : t.assignees })
                }}
              />
              {(t.rotation || []).length > 1 && <RotationPreview rotation={t.rotation} />}
            </Field>
          )}
          <Field label="Observações">
            <textarea value={t.notes} onChange={set('notes')} rows={2} />
          </Field>
          <div className="row">
            {t.id && (
              <button
                type="button"
                className="btn danger"
                onClick={() => {
                  if (repete(salvo(t))) return setPerguntando(true)
                  remove(t.id)
                  onClose()
                }}
              >
                Apagar
              </button>
            )}
            <span className="grow" />
            <button className="btn primary">Salvar</button>
          </div>
        </form>
      </Modal>
      {perguntando && <ApagarTarefa task={salvo(t)} onClose={(feito) => (feito ? onClose() : setPerguntando(false))} />}
    </>
  )
}

function RotationPreview({ rotation }) {
  const st = useStore()
  return (
    <p className="muted small rotation">
      Ordem: {rotation.map((id) => byId(st, id)?.name).filter(Boolean).join(', ')} e volta ao começo
    </p>
  )
}
