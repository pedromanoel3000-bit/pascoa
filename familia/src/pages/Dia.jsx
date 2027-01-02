import { byId, getState, list, save, update, useStore } from '../store.js'
import { eventsOn, fmtDate, responsaveis, today } from '../utils.js'
import { Avatar } from '../ui.jsx'
import { Icon } from '../icons.jsx'
import { SwipeAcoes, toast, vibrate } from '../toast.jsx'
import { concluirEvento, feito, reabrirEvento } from '../eventos.js'
import { ehConta } from '../radar.js'
import * as D from '../dieta.js'
import { useDieta } from './Dieta.jsx'
import { SLOTS } from './Meals.jsx'
import { toggleTask } from './Tasks.jsx'
import { corridaDoDia, quemCorre, resumo } from '../corrida.js'
import { correu, marcarCorrida } from './Corrida.jsx'

// O dia inteiro numa lista só: compromissos, refeições e tarefas. Usado no Início e na Agenda.

const HORA_REFEICAO = { cafe: 7, almoco: 12, lanche: 16, jantar: 20 }
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const TREINO = /\b(treino|academia|musculacao|corrida|correr|futebol|natacao|jiu|judo|pilates|yoga|crossfit|caminhada|pedal)\b/
const FESTA = /\b(aniversario|festa|ceia|natal|casamento|churrasco|formatura|viagem|show|cinema)\b/

/** 15.5 → "15h30". */
export const horaCurta = (h) => {
  const min = Math.round((h % 1) * 60)
  return `${Math.floor(h)}h${min ? String(min).padStart(2, '0') : ''}`
}
const horaDe = (hhmm) => {
  const [h, m] = String(hhmm || '').split(':').map(Number)
  return Number.isFinite(h) ? h + (m || 0) / 60 : null
}
const icDoEvento = (e) => {
  const t = semAcento(e.title)
  return e.birthday || FESTA.test(t) ? 'festa' : TREINO.test(t) ? 'dumbbell' : 'calendar'
}
export const icDaRefeicao = (nome) => (/cafe|manha|lanche/.test(semAcento(nome)) ? 'cafe' : 'meals')
const horaDaRefeicao = (nome) => Object.entries(HORA_REFEICAO).find(([k]) => semAcento(nome).includes(k))?.[1] ?? null

const agoraEmHoras = () => {
  const d = new Date()
  return d.getHours() + d.getMinutes() / 60
}

/** Marca (ou desmarca) uma refeição da dieta para estas pessoas. */
export function marcarRefeicao(p, dia, pessoas, refeicao, ok) {
  for (const x of pessoas) {
    const id = D.idMarca(p, dia, x.chave)
    const antes = byId(getState(), id) || {}
    save('dietaMarca', { ...antes, id, grupo: p.grupo, para: p.para, date: dia, pessoa: x.chave, memberId: x.membro, ok: { ...antes.ok, [refeicao]: ok } })
  }
}

/** Uma tarefa no formato das linhas do dia; com prazo, `quando` diz o dia (usado em Contas). */
export function linhaDeTarefa(t, me) {
  const hoje = today()
  const alternar = () => {
    vibrate()
    toggleTask(t, me)
    if (!t.done) toast(`“${t.title}” concluída`)
  }
  const conta = ehConta(t)
  return { id: 't' + t.id, tipo: 'tarefa', item: t, ic: conta ? 'budget' : 'tasks', cor: conta ? 'contas' : 'tarefas', titulo: t.title, hora: null, quando: t.due ? (t.due === hoje ? 'hoje' : fmtDate(t.due, { day: 'numeric', month: 'short' })) : null, gente: responsaveis(t), ok: !!t.done, atrasada: !t.done && !!t.due && t.due < hoje, alternar }
}

/** Tarefas que uma pessoa vê num dia: as daquele dia e, hoje, também as atrasadas e as concluídas hoje. */
function tarefasDoDia(st, dia, hoje) {
  const inicio = new Date(`${hoje}T00:00:00`).getTime()
  return list(st, 'task').filter((t) => {
    if (dia !== hoje) return t.due === dia
    return t.done ? t.doneAt >= inicio || (t.due === hoje && !t.doneAt) : t.due && t.due <= hoje
  })
}

/**
 * Tudo de um dia: atrasadas primeiro, depois por horário; o que não tem hora fica no fim. `quem`: só destas pessoas (vazio = todas).
 * Cada linha: { id, tipo, item, ic, cor, titulo, hora, gente, ok, atrasada, alternar }.
 */
export function useDia(dia, quem = []) {
  return montarDia(useStore(), useDieta(), dia, quem)
}

export function montarDia(st, dieta, dia, quem = [], comRefeicoes = true) {
  const hoje = today()
  const pessoas = [...list(st, 'member'), ...list(st, 'contact')]
  const doFiltro = (ids) => !quem.length || !ids.length || ids.some((i) => quem.includes(i))
  const linhas = []

  for (const e of eventsOn(list(st, 'event'), pessoas, dia)) {
    if (!doFiltro(e.members || [])) continue
    const ok = !e.birthday && feito(e, dia)
    linhas.push({ id: 'e' + e.id, tipo: 'evento', item: e, ic: icDoEvento(e), cor: 'agenda', titulo: e.title, hora: e.allDay || e.birthday ? null : horaDe(e.start), gente: e.members || [], ok, alternar: e.birthday ? null : () => (ok ? reabrirEvento(e, dia) : concluirEvento(e, [dia])) })
  }

  if (!comRefeicoes) {
    // só compromissos e tarefas
  } else if (dieta) {
    const marcas = Object.fromEntries(dieta.pessoas.map((x) => [x.chave, byId(st, D.idMarca(dieta, dia, x.chave)) || undefined]))
    const d = D.doDia(dieta, dia, byId(st, D.idDia(dieta, dia)), marcas)
    for (const r of d.refeicoes) {
      const comem = d.pessoas.filter((x) => r.valor[x.chave][0] > 0 && (!quem.length || quem.includes(x.membro)))
      if (!comem.length) continue
      const ok = comem.every((x) => marcas[x.chave]?.ok?.[r.id])
      const prato = r.escolha?.opcoes.find(([k]) => k === r.op)?.[1]
      linhas.push({ id: 'r' + r.id, tipo: 'refeicao', nome: r.nome, prato, ic: icDaRefeicao(r.nome), cor: 'comida', titulo: prato || r.nome, hora: typeof r.h === 'number' ? r.h : horaDaRefeicao(r.nome), gente: comem.map((x) => x.membro), ok, alternar: () => (vibrate(), marcarRefeicao(dieta, dia, comem, r.id, !ok)) })
    }
  } else if (!quem.length) {
    for (const m of list(st, 'meal').filter((m) => m.date === dia).sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot)))
      linhas.push({ id: 'r' + m.id, tipo: 'refeicao', nome: m.slot, prato: m.title, ic: icDaRefeicao(m.slot), cor: 'comida', titulo: m.title, hora: horaDaRefeicao(m.slot), gente: m.cozinha ? [m.cozinha] : [], ok: !!m.feito, alternar: () => (vibrate(), update(m.id, { feito: !m.feito })) })
  }

  const corrida = corridaDoDia(dieta?.corrida, dia)
  const correm = corrida ? quemCorre(dieta).filter((x) => !quem.length || quem.includes(x.membro)) : []
  if (correm.length) {
    const ok = correm.every((x) => correu(st, dieta, dia, x))
    linhas.push({ id: 'corrida', tipo: 'corrida', ic: 'corrida', cor: 'azul', titulo: `Corrida: ${resumo(corrida.partes)}`, hora: null, gente: correm.map((x) => x.membro), ok, alternar: () => marcarCorrida(dieta, dia, correm, !ok) })
  }

  for (const t of tarefasDoDia(st, dia, hoje)) {
    const donos = responsaveis(t)
    if (!doFiltro(donos)) continue
    linhas.push(linhaDeTarefa(t, st.me))
  }

  linhas.sort((a, b) => (b.atrasada ? 1 : 0) - (a.atrasada ? 1 : 0) || (a.hora ?? 99) - (b.hora ?? 99))
  // O próximo: o primeiro que falta e ainda não passou há mais de 1 hora; se não houver, o primeiro que falta.
  const faltam = linhas.filter((l) => !l.ok && l.alternar)
  const proximo = (dia === hoje && faltam.find((l) => l.hora != null && l.hora >= agoraEmHoras() - 1)) || (dia === hoje && faltam[0]) || null
  return { linhas, proximo, faltam }
}

/**
 * Uma linha do dia. Sem `onAbrir`, tocar em qualquer lugar marca; com ele, o círculo marca e o nome abre.
 * Com `acoes` ([{ rotulo, ic, perigo, run }]), arrastar a linha para a esquerda mostra esses botões.
 */
export function LinhaDoDia({ l, proxima, onAbrir, comData, acoes }) {
  const linha = <Linha l={l} proxima={proxima} onAbrir={onAbrir} comData={comData} />
  return acoes?.length ? <SwipeAcoes acoes={acoes}>{linha}</SwipeAcoes> : linha
}

function Linha({ l, proxima, onAbrir, comData }) {
  const st = useStore()
  const bola = (
    <span className={'dia-bola' + (l.ok ? ' ok' : '')} style={{ '--cor': `var(--${l.cor})` }}>
      <Icon name={l.ok ? 'check' : l.ic} size={l.ok ? 18 : 21} stroke={l.ok ? 2.8 : 2} />
    </span>
  )
  const resto = (
    <>
      <span className="dia-nome">
        {l.titulo}
        {l.atrasada && <small>atrasada</small>}
      </span>
      {l.hora != null && <span className="dia-hora">{horaCurta(l.hora)}</span>}
      {comData && l.quando && <span className="dia-hora">{l.quando}</span>}
      <span className="dia-gente avatars">
        {l.gente.slice(0, 3).map((id) => (byId(st, id) ? <Avatar key={id} member={byId(st, id)} size={28} /> : null))}
      </span>
    </>
  )
  const classe = 'dia-linha' + (l.ok ? ' ok' : '') + (proxima ? ' proxima' : '')
  const rotulo = `${l.ok ? 'Desmarcar' : 'Concluir'}: ${l.titulo}`
  if (!onAbrir)
    return (
      <button type="button" className={classe} aria-pressed={l.ok} aria-label={`${l.titulo}${l.hora != null ? ', ' + horaCurta(l.hora) : ''}`} onClick={() => l.alternar?.()} disabled={!l.alternar}>
        {bola}
        {resto}
      </button>
    )
  return (
    <div className={classe}>
      <button type="button" className="dia-marcar" aria-pressed={l.ok} aria-label={rotulo} onClick={() => l.alternar?.()} disabled={!l.alternar}>
        {bola}
      </button>
      <button type="button" className="dia-abrir" onClick={() => onAbrir(l)}>
        {resto}
      </button>
    </div>
  )
}
