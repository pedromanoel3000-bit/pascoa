import { useEffect, useState } from 'react'
import { byId, list, remove, save, update, useStore } from '../store.js'
import { COLORS, fmtDate, money, separarLista, today } from '../utils.js'
import { Avatar, Empty, Fab, Field, MemberPicker, Modal, PageHeader, PerguntaApagar, Segmented, useMembers, useNewIntent } from '../ui.jsx'
import { toast, vibrate } from '../toast.jsx'
import { EMOJIS_PROJETO, etapasDe, metricas, resumoDaSituacao, SITUACOES } from '../projetos.js'
import { Responsaveis, TaskForm, toggleTask } from './Tasks.jsx'
import { EntryForm } from './Budget.jsx'

const curta = (d) => fmtDate(d, { day: 'numeric', month: 'short' }).replace(/\.$/, '')
const dias = (n) => (n === 1 ? '1 dia' : `${n} dias`)
const corDo = (p) => p.color || COLORS[0]

// #projetos/<id> abre um projeto; #projetos volta para a lista.
const idDoEndereco = () => /^#projetos\/([\w-]+)$/.exec(location.hash)?.[1] || null

/** Anel de progresso. */
function Anel({ pct, cor, tam = 64, traco = 7, children }) {
  const r = (tam - traco) / 2
  const c = 2 * Math.PI * r
  return (
    <span className="pj-anel" style={{ width: tam, height: tam }}>
      <svg width={tam} height={tam} viewBox={`0 0 ${tam} ${tam}`} aria-hidden="true">
        <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke="currentColor" strokeOpacity=".14" strokeWidth={traco} />
        <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke={cor} strokeWidth={traco} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, pct) / 100)} transform={`rotate(-90 ${tam / 2} ${tam / 2})`} />
      </svg>
      <span className="pj-anel-txt">{children ?? `${pct}%`}</span>
    </span>
  )
}

const Selo = ({ situacao }) => <span className={'pj-selo ' + SITUACOES[situacao].cor}>{SITUACOES[situacao].rotulo}</span>

function textoPrazo(m) {
  if (!m.prazo) return null
  if (m.situacao === 'pronto') return `Prazo: ${curta(m.prazo)}`
  if (m.diasParaPrazo < 0) return `Atrasado ${dias(-m.diasParaPrazo)}`
  if (m.diasParaPrazo === 0) return 'Prazo é hoje'
  return `Faltam ${dias(m.diasParaPrazo)}`
}

export default function Projetos() {
  const st = useStore()
  const [aberto, setAberto] = useState(idDoEndereco)
  const [editando, setEditando] = useState(null)
  const [aba, setAba] = useState('ativos')
  useNewIntent(() => setEditando({}))
  useEffect(() => {
    const h = () => setAberto(idDoEndereco())
    window.addEventListener('hashchange', h)
    return () => window.removeEventListener('hashchange', h)
  }, [])

  const projeto = aberto ? st.items[aberto] : null
  if (projeto && !projeto.deleted) return <Detalhe p={projeto} onVoltar={() => (location.hash = '#projetos')} onEditar={() => setEditando(projeto)} editando={editando} setEditando={setEditando} />

  const hoje = today()
  const tarefas = list(st, 'task')
  const gastos = list(st, 'expense')
  const todos = list(st, 'project').map((p) => ({ p, m: metricas(p, tarefas, gastos, { hoje }) }))
  const ativos = todos.filter(({ m }) => m.situacao !== 'pronto')
  const prontos = todos.filter(({ m }) => m.situacao === 'pronto')
  const PESO = { atrasado: 0, atencao: 1, 'no-prazo': 2, andamento: 3, vazio: 4, pausado: 5 }
  const mostrados = (aba === 'ativos' ? ativos : prontos).sort(
    (a, b) => (PESO[a.m.situacao] ?? 9) - (PESO[b.m.situacao] ?? 9) || (a.p.prazo || '9999').localeCompare(b.p.prazo || '9999') || (b.p.updatedAt || 0) - (a.p.updatedAt || 0)
  )
  const comEtapas = ativos.filter(({ m }) => m.total)
  const media = comEtapas.length ? Math.round(comEtapas.reduce((s, { m }) => s + m.pct, 0) / comEtapas.length) : 0
  const conta = (sit) => ativos.filter(({ m }) => sit.includes(m.situacao)).length

  return (
    <div className="page">
      <PageHeader kicker="Projetos" title="Planos da *família*" />
      {todos.length > 0 && (
        <section className="pj-resumo">
          <div className="grow">
            <small>Projetos em andamento</small>
            <b className="pj-resumo-n">
              {ativos.length} <span>{ativos.length === 1 ? 'projeto' : 'projetos'}</span>
            </b>
            <div className="pj-resumo-chips">
              {conta(['no-prazo', 'andamento']) > 0 && <span>✓ {conta(['no-prazo', 'andamento'])} em dia</span>}
              {conta(['atencao']) > 0 && <span className="alerta">! {conta(['atencao'])} em atenção</span>}
              {conta(['atrasado']) > 0 && <span className="perigo">⏰ {conta(['atrasado'])} atrasado{conta(['atrasado']) > 1 ? 's' : ''}</span>}
              {prontos.length > 0 && <span>🏁 {prontos.length} concluído{prontos.length > 1 ? 's' : ''}</span>}
            </div>
          </div>
          <Anel pct={media} cor="#fff" tam={78} traco={8}>
            <b>{media}%</b>
            <small>média</small>
          </Anel>
        </section>
      )}

      {todos.length > 0 && <Segmented options={[['ativos', `Em andamento · ${ativos.length}`], ['prontos', `Concluídos · ${prontos.length}`]]} value={aba} onChange={setAba} />}

      {todos.length === 0 && (
        <Empty icon="🎯" text="Reforma da cozinha, viagem de férias, festa de aniversário… Crie um projeto, divida em etapas e acompanhe o progresso da família.">
          <button type="button" className="btn primary" onClick={() => setEditando({})}>
            Criar o primeiro projeto
          </button>
        </Empty>
      )}
      {todos.length > 0 && mostrados.length === 0 && <p className="muted pj-vazio">{aba === 'ativos' ? 'Nenhum projeto em andamento.' : 'Nenhum projeto concluído ainda.'}</p>}

      <div className="pj-lista">
        {mostrados.map(({ p, m }) => (
          <button type="button" key={p.id} className="card pj-cartao" style={{ '--pj': corDo(p) }} onClick={() => (location.hash = '#projetos/' + p.id)}>
            <div className="pj-cartao-topo">
              <span className="pj-emoji">{p.emoji || '🎯'}</span>
              <span className="grow pj-cartao-tit">
                <b>{p.title}</b>
                <small className="muted">{resumoDaSituacao(m, curta)}</small>
              </span>
              <Selo situacao={m.situacao} />
            </div>
            <div className="pj-barra" role="progressbar" aria-valuenow={m.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${m.pct}% concluído`}>
              <i style={{ width: m.pct + '%' }} />
            </div>
            <div className="pj-cartao-pe">
              <span>
                <b>{m.pct}%</b> · {m.feitas} de {m.total} {m.total === 1 ? 'etapa' : 'etapas'}
              </span>
              {textoPrazo(m) && <span className={m.diasParaPrazo < 0 && m.situacao !== 'pronto' ? 'late' : ''}>📅 {textoPrazo(m)}</span>}
              <span className="grow" />
              <Pessoas ids={p.members} />
            </div>
          </button>
        ))}
      </div>

      <Fab onClick={() => setEditando({})} label="Novo projeto" />
      {editando && <FormProjeto initial={editando} onClose={() => setEditando(null)} />}
    </div>
  )
}

/** Escolher o projeto de uma tarefa ou de um gasto (some quando a família não tem projetos). */
export function CampoProjeto({ value, onChange }) {
  const st = useStore()
  const projetos = list(st, 'project').filter((p) => p.status !== 'concluido' || p.id === value)
  if (!projetos.length) return null
  return (
    <Field label="Projeto (opcional)">
      <select value={value || ''} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">Nenhum</option>
        {projetos.map((p) => (
          <option key={p.id} value={p.id}>
            {(p.emoji || '🎯') + ' ' + p.title}
          </option>
        ))}
      </select>
    </Field>
  )
}

function Pessoas({ ids = [], size = 24 }) {
  const st = useStore()
  const pessoas = ids.map((id) => byId(st, id)).filter(Boolean)
  if (!pessoas.length) return null
  return (
    <span className="avatars">
      {pessoas.slice(0, 4).map((m) => (
        <Avatar key={m.id} member={m} size={size} />
      ))}
    </span>
  )
}

function Detalhe({ p, onVoltar, onEditar, editando, setEditando }) {
  const st = useStore()
  const hoje = today()
  const [texto, setTexto] = useState('')
  const [etapa, setEtapa] = useState(null) // etapa aberta para editar
  const [gasto, setGasto] = useState(null)
  const [verFeitas, setVerFeitas] = useState(false)
  const tarefas = list(st, 'task')
  const m = metricas(p, tarefas, list(st, 'expense'), { hoje })
  const etapas = etapasDe(p, tarefas)
  const pendentes = etapas.filter((t) => !t.done).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || (a.createdAt || 0) - (b.createdAt || 0))
  const feitas = etapas.filter((t) => t.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0))
  const cor = corDo(p)

  const adicionar = (e) => {
    e.preventDefault()
    const titulos = separarLista(texto).map((t) => t.trim()).filter(Boolean)
    for (const title of titulos) save('task', { title, projetoId: p.id, due: '', repeat: 'none', points: 1, notes: '', assignees: [], assignee: null })
    if (titulos.length > 1) toast(`${titulos.length} etapas adicionadas`)
    setTexto('')
  }
  const marcar = (t) => {
    toggleTask(t, st.me)
    if (!t.done) {
      vibrate()
      const falta = m.restantes - 1
      toast(falta === 0 ? `🎉 “${p.title}”: todas as etapas concluídas!` : `“${t.title}” concluída · faltam ${falta}`)
    }
  }
  const mudarStatus = (status) => {
    const antes = p.status || 'ativo'
    update(p.id, { status, concluidoEm: status === 'concluido' ? Date.now() : null })
    toast(status === 'concluido' ? `🏁 “${p.title}” concluído!` : status === 'pausado' ? 'Projeto pausado' : 'Projeto retomado', { label: 'Desfazer', run: () => update(p.id, { status: antes }) })
  }
  const maxSemana = Math.max(1, ...m.semanas.map((s) => s.n))
  const maxPessoa = Math.max(1, ...m.porPessoa.map((x) => x.n))

  return (
    <div className="page pj-detalhe" style={{ '--pj': cor }}>
      <div className="row pj-topo">
        <button className="btn ghost" onClick={onVoltar}>
          ‹ Projetos
        </button>
        <span className="grow" />
        <button className="icon-btn" onClick={onEditar} aria-label="Editar projeto">
          ✏️
        </button>
      </div>

      <section className="pj-heroi">
        <div className="pj-heroi-txt">
          <span className="pj-emoji grande">{p.emoji || '🎯'}</span>
          <h1>{p.title}</h1>
          {p.descricao && <p className="pj-desc">{p.descricao}</p>}
          <div className="row pj-heroi-linha">
            <Selo situacao={m.situacao} />
            <Pessoas ids={p.members} size={26} />
          </div>
          <p className="pj-frase">{resumoDaSituacao(m, curta)}</p>
        </div>
        <Anel pct={m.pct} cor={cor} tam={112} traco={11}>
          <b>{m.pct}%</b>
          <small>concluído</small>
        </Anel>
      </section>

      {m.situacao === 'pronto' && p.status !== 'concluido' && (
        <div className="pj-aviso ok">
          <span className="grow">Todas as etapas estão prontas. Quer marcar o projeto como concluído?</span>
          <button type="button" className="btn primary small" onClick={() => mudarStatus('concluido')}>
            Concluir projeto
          </button>
        </div>
      )}

      <div className="pj-metricas">
        <div className="card pj-metrica">
          <small>Etapas</small>
          <b>
            {m.feitas}
            <span>/{m.total}</span>
          </b>
          <span className="muted small">{m.restantes ? `faltam ${m.restantes}` : m.total ? 'todas feitas' : 'nenhuma ainda'}</span>
        </div>
        <div className={'card pj-metrica' + (m.prazo && m.diasParaPrazo < 0 && m.situacao !== 'pronto' ? ' perigo' : '')}>
          <small>Prazo</small>
          <b>{m.prazo ? curta(m.prazo) : '—'}</b>
          <span className="muted small">{m.prazo ? textoPrazo(m) : 'sem prazo definido'}</span>
        </div>
        <div className={'card pj-metrica' + (m.prazo && m.previsao && m.previsao > m.prazo ? ' alerta' : '')}>
          <small>Previsão de término</small>
          <b>{m.situacao === 'pronto' ? '🏁' : m.previsao ? curta(m.previsao) : '—'}</b>
          <span className="muted small">{m.porSemana ? `ritmo: ${String(m.porSemana).replace('.', ',')} ${m.porSemana === 1 ? 'etapa' : 'etapas'}/semana` : m.situacao === 'pronto' ? 'tudo pronto' : 'conclua etapas para calcular'}</span>
        </div>
        <div className={'card pj-metrica' + (m.atrasadas ? ' perigo' : '')}>
          <small>Etapas atrasadas</small>
          <b>{m.atrasadas}</b>
          <span className="muted small">{m.atrasadas ? 'passaram do prazo' : 'nenhuma 👍'}</span>
        </div>
      </div>

      {(m.orcamento > 0 || m.gasto > 0) && (
        <section className="card pj-bloco">
          <div className="row">
            <h3 className="grow">💰 Orçamento</h3>
            <button type="button" className="btn ghost small" onClick={() => setGasto({ projetoId: p.id, category: 'Casa' })}>
              + Gasto
            </button>
          </div>
          <p className="pj-dinheiro">
            <b>{money(m.gasto)}</b> {m.orcamento ? <>gastos de {money(m.orcamento)}</> : 'gastos'}
          </p>
          {m.orcamento > 0 && (
            <>
              <div className={'pj-barra' + (m.pctGasto > 100 ? ' estourou' : m.pctGasto > 85 ? ' quase' : '')}>
                <i style={{ width: Math.min(100, m.pctGasto) + '%' }} />
              </div>
              <span className={'small ' + (m.pctGasto > 100 ? 'late' : 'muted')}>
                {m.pctGasto > 100 ? `Passou ${money(m.gasto - m.orcamento)} do orçamento` : `Sobram ${money(m.orcamento - m.gasto)} (${100 - m.pctGasto}%)`}
              </span>
            </>
          )}
        </section>
      )}

      {m.total > 0 && (
        <section className="card pj-bloco">
          <h3>📈 Evolução</h3>
          <p className="muted small">Etapas concluídas por semana</p>
          <div className="pj-grafico" role="img" aria-label={`Etapas concluídas nas últimas 8 semanas: ${m.semanas.map((s) => s.n).join(', ')}`}>
            {m.semanas.map((s, k) => (
              <div key={s.ini} className={'pj-col' + (k === 7 ? ' atual' : '')}>
                <span className="pj-col-n">{s.n || ''}</span>
                <i style={{ height: `${(s.n / maxSemana) * 100}%` }} />
                <small>{k === 7 ? 'esta' : curta(s.ini).replace(' de ', '/')}</small>
              </div>
            ))}
          </div>
        </section>
      )}

      {m.porPessoa.length > 0 && (
        <section className="card pj-bloco">
          <h3>🙌 Quem está fazendo</h3>
          <div className="pj-pessoas">
            {m.porPessoa.map(({ id, n }) => (
              <div key={id} className="pj-pessoa">
                <Avatar member={byId(st, id)} size={28} />
                <span className="pj-pessoa-nome">{byId(st, id)?.name || 'Alguém'}</span>
                <span className="pj-pessoa-barra">
                  <i style={{ width: `${(n / maxPessoa) * 100}%` }} />
                </span>
                <b>{n}</b>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="pj-etapas">
        <h3 className="section-title">Etapas</h3>
        <form className="row add-row" onSubmit={adicionar}>
          <input className="grow" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nova etapa (ex.: comprar tinta, pintar a sala)" aria-label="Nova etapa" />
          <button className="btn primary">Adicionar</button>
        </form>
        {etapas.length === 0 && <p className="muted small">Divida o projeto em etapas. Cada etapa vira uma tarefa: pode ter responsável e prazo, e aparece na agenda.</p>}
        <ul className="pj-etapas-lista">
          {pendentes.map((t) => (
            <Etapa key={t.id} t={t} onMarcar={() => marcar(t)} onAbrir={() => setEtapa(t)} />
          ))}
        </ul>
        {feitas.length > 0 && (
          <>
            <button type="button" className="btn ghost small pj-ver-feitas" onClick={() => setVerFeitas(!verFeitas)}>
              {verFeitas ? '▾' : '▸'} Concluídas ({feitas.length})
            </button>
            {verFeitas && (
              <ul className="pj-etapas-lista feitas">
                {feitas.map((t) => (
                  <Etapa key={t.id} t={t} onMarcar={() => marcar(t)} onAbrir={() => setEtapa(t)} />
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      <div className="row pj-acoes">
        {p.status === 'concluido' ? (
          <button type="button" className="btn ghost" onClick={() => mudarStatus('ativo')}>
            Reabrir projeto
          </button>
        ) : (
          <>
            <button type="button" className="btn ghost" onClick={() => mudarStatus(p.status === 'pausado' ? 'ativo' : 'pausado')}>
              {p.status === 'pausado' ? '▶ Retomar' : '⏸ Pausar'}
            </button>
            {!(m.orcamento > 0 || m.gasto > 0) && (
              <button type="button" className="btn ghost" onClick={() => setGasto({ projetoId: p.id, category: 'Casa' })}>
                💰 Lançar gasto
              </button>
            )}
            {m.total > 0 && m.situacao !== 'pronto' && (
              <button type="button" className="btn ghost" onClick={() => confirm('Marcar o projeto como concluído, mesmo com etapas faltando?') && mudarStatus('concluido')}>
                🏁 Concluir
              </button>
            )}
          </>
        )}
      </div>

      {etapa && <TaskForm initial={st.items[etapa.id] || etapa} onClose={() => setEtapa(null)} />}
      {gasto && <EntryForm initial={gasto} onClose={() => setGasto(null)} />}
      {editando && <FormProjeto initial={editando} onClose={() => setEditando(null)} onApagado={onVoltar} />}
    </div>
  )
}

function Etapa({ t, onMarcar, onAbrir }) {
  const atrasada = !t.done && t.due && t.due < today()
  return (
    <li className={'pj-etapa' + (t.done ? ' feita' : '')}>
      <input type="checkbox" checked={!!t.done} onChange={onMarcar} aria-label={`Concluir “${t.title}”`} />
      <button type="button" className="grow pj-etapa-txt" onClick={onAbrir}>
        <span>{t.title}</span>
        {t.due && <small className={atrasada ? 'late' : 'muted'}>📅 {curta(t.due)}{atrasada ? ' · atrasada' : ''}</small>}
      </button>
      <Responsaveis ids={t.assignees?.length ? t.assignees : t.assignee ? [t.assignee] : []} size={24} />
    </li>
  )
}

function FormProjeto({ initial, onClose, onApagado }) {
  const st = useStore()
  const members = useMembers()
  const [p, setP] = useState(() => ({ title: '', emoji: '🏠', color: COLORS[0], descricao: '', prazo: '', orcamento: '', members: members.map((m) => m.id), status: 'ativo', ...initial }))
  const [apagando, setApagando] = useState(false)
  const set = (k) => (e) => setP({ ...p, [k]: e.target.value })
  const salvar = (e) => {
    e.preventDefault()
    const orcamento = Number(String(p.orcamento).replace(/\./g, '').replace(',', '.')) || ''
    const novo = save('project', { ...p, title: p.title.trim(), orcamento })
    onClose()
    if (!p.id) location.hash = '#projetos/' + novo.id
  }
  const etapas = p.id ? list(st, 'task').filter((t) => t.projetoId === p.id) : []
  return (
    <>
      <Modal title={p.id ? 'Editar projeto' : 'Novo projeto'} onClose={onClose}>
        <form className="form" onSubmit={salvar}>
          <Field label="Nome do projeto">
            <input value={p.title} onChange={set('title')} required autoFocus={!p.id} placeholder="Reforma do banheiro" />
          </Field>
          <Field label="Ícone">
            <div className="emoji-row">
              {EMOJIS_PROJETO.map((e) => (
                <button type="button" key={e} className={'emoji' + (p.emoji === e ? ' on' : '')} onClick={() => setP({ ...p, emoji: e })} aria-label={`Ícone ${e}`}>
                  {e}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Cor">
            <div className="emoji-row">
              {COLORS.map((c) => (
                <button type="button" key={c} className={'swatch' + (p.color === c ? ' on' : '')} style={{ background: c }} onClick={() => setP({ ...p, color: c })} aria-label={`Cor ${c}`} />
              ))}
            </div>
          </Field>
          <Field label="Do que se trata (opcional)">
            <textarea value={p.descricao} onChange={set('descricao')} rows={2} placeholder="Trocar o piso e o box até o Natal" />
          </Field>
          <div className="row2">
            <Field label="Prazo (opcional)">
              <input type="date" value={p.prazo} onChange={set('prazo')} />
            </Field>
            <Field label="Orçamento (opcional)">
              <input inputMode="decimal" value={p.orcamento} onChange={set('orcamento')} placeholder="R$ 0,00" />
            </Field>
          </div>
          <Field label="Quem participa">
            <MemberPicker value={p.members || []} onChange={(members) => setP({ ...p, members })} />
          </Field>
          <div className="row">
            {p.id && (
              <button type="button" className="btn danger" onClick={() => setApagando(true)}>
                Apagar
              </button>
            )}
            <span className="grow" />
            <button className="btn primary">{p.id ? 'Salvar' : 'Criar projeto'}</button>
          </div>
        </form>
      </Modal>
      {apagando && (
        <PerguntaApagar
          titulo="Apagar projeto"
          texto={`“${p.title}” · ${etapas.length} ${etapas.length === 1 ? 'etapa' : 'etapas'}`}
          opcoes={[
            {
              rotulo: 'Só o projeto',
              detalhe: 'As etapas continuam como tarefas comuns, na aba Tarefas e na agenda.',
              run: () => {
                etapas.forEach((t) => update(t.id, { projetoId: null }))
                remove(p.id)
                toast('Projeto apagado')
              },
            },
            {
              rotulo: 'O projeto e as etapas',
              detalhe: 'Apaga também todas as etapas, inclusive as concluídas.',
              perigo: true,
              run: () => {
                etapas.forEach((t) => remove(t.id))
                remove(p.id)
                toast('Projeto e etapas apagados')
              },
            },
          ]}
          onClose={(feito) => {
            setApagando(false)
            if (feito) {
              onClose()
              onApagado?.()
            }
          }}
        />
      )}
    </>
  )
}
