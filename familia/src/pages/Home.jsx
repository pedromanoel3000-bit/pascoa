import { Fragment, useState } from 'react'
import { byId, list, remove, save, update, useStore } from '../store.js'
import { addDays, daysUntil, eventsOn, fmtDate, nextBirthday, nextOccurrence, parseYmd, responsaveis, timeAgo, today, WEEKDAYS, WEEKDAYS_LONG } from '../utils.js'
import { Avatar, useMembers } from '../ui.jsx'
import { Icon } from '../icons.jsx'
import { toast, vibrate } from '../toast.jsx'
import { Foto, novaFoto } from '../fotos.jsx'
import { PushBanner } from './PushSettings.jsx'
import { abrirMagia } from './Magia.jsx'
import CasaViva from './Casa.jsx'
import { RadarCartao } from './Radar.jsx'
import Personalizar, { idInicio } from './Personalizar.jsx'
import { atalhosDe, EM_GRADE, lerInicio } from '../inicio.js'
import { toggleTask } from './Tasks.jsx'
import { SLOTS } from './Meals.jsx'
import { useDieta } from './Dieta.jsx'
import { idDia, resumoDoDia } from '../dieta.js'
import { activeItems, addItems, ItemSuggestions, porOrdem } from './Lists.jsx'

export default function Home() {
  const st = useStore()
  const me = byId(st, st.me)
  const members = useMembers()
  const day = today()
  const people = [...list(st, 'member'), ...list(st, 'contact')]
  const allEvents = list(st, 'event')
  const events = eventsOn(allEvents, people, day)
  const myTasks = list(st, 'task')
    .filter((t) => !t.done && (!responsaveis(t).length || responsaveis(t).includes(st.me)))
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'))
  const meal = list(st, 'meal')
    .filter((m) => m.date === day)
    .sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot))
  const dieta = useDieta()
  const ATALHOS = atalhosDe(dieta)
  const refeicoesDeHoje = dieta ? resumoDoDia(dieta, day, byId(st, idDia(dieta, day))) : meal.map((m) => `${m.slot}: ${m.title}`).join(' · ')
  const posts = list(st, 'post').sort((a, b) => b.createdAt - a.createdAt)
  const hour = new Date().getHours()
  const hello = hour < 5 ? 'Boa noite' : hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite'
  const week = Array.from({ length: 7 }, (_, i) => addDays(day, i))

  const pref = lerInicio(byId(st, idInicio(st.me)))
  const [personalizando, setPersonalizando] = useState(false)

  // Hoje na casa: tarefas com prazo até hoje (de todos) e as concluídas hoje.
  const inicioDoDia = new Date(`${day}T00:00:00`).getTime()
  const todasTarefas = list(st, 'task')
  const feitasHoje = todasTarefas.filter((t) => t.done && t.doneAt >= inicioDoDia).length
  const pendentesHoje = todasTarefas.filter((t) => !t.done && t.due && t.due <= day).length
  const totalHoje = feitasHoje + pendentesHoje
  const pctHoje = totalHoje ? Math.round((feitasHoje / totalHoje) * 100) : 0
  const compras = list(st, 'list').find((l) => /compra/i.test(l.title))
  const itensCompra = compras ? activeItems(st).filter((i) => i.listId === compras.id && !i.done).length : 0
  const projetosAtivos = list(st, 'project').filter((p) => p.status !== 'concluido').length
  const minhasHoje = myTasks.filter((t) => t.due && t.due <= day).length

  const blocos = {
    resumo: () => (
      <section className="hj">
        <div className="hj-topo">
          <Avatar member={me} size={46} />
          <div className="grow">
            <small className="muted">{`${WEEKDAYS_LONG[new Date().getDay()]}, ${fmtDate(day, { day: 'numeric', month: 'long' })}`}</small>
            <h1>
              {hello}, {me.name}
            </h1>
          </div>
          <button type="button" className="hj-ajustes" onClick={() => setPersonalizando(true)} aria-label="Personalizar o Início">
            <Icon name="ajustes" size={20} />
          </button>
        </div>
        <nav className="hj-semana" aria-label="Próximos dias">
          {week.map((d) => {
            const n = eventsOn(allEvents, people, d).length
            return (
              <a key={d} href="#calendar" className={'hj-dia' + (d === day ? ' on' : '')} aria-current={d === day ? 'date' : undefined}>
                <b>{Number(d.slice(8))}</b>
                <small>{d === day ? 'hoje' : WEEKDAYS[parseYmd(d).getDay()]}</small>
                <i className={n ? 'tem' : ''} />
              </a>
            )
          })}
        </nav>
        <a href="#tasks" className="hj-heroi">
          <span className="grow">
            <small>Hoje na casa{pendentesHoje ? ` · ${pendentesHoje === 1 ? 'falta 1' : `faltam ${pendentesHoje}`}` : ''}</small>
            <b>
              {totalHoje ? (
                <>
                  {feitasHoje} de {totalHoje} <em className="destaque">feitas</em>
                </>
              ) : (
                <>
                  Dia <em className="destaque">tranquilo</em>
                </>
              )}
            </b>
          </span>
          <Anel pct={pctHoje} />
        </a>
      </section>
    ),
    painel: () => (
      <div className="hj-painel">
        <Bloco href="#calendar" ic="calendar" cor="var(--terra, #a84a26)" n={events.length} txt={events.length === 1 ? 'compromisso hoje' : 'compromissos hoje'} nome="Agenda" />
        <Bloco href="#tasks" ic="tasks" cor="var(--primary)" n={myTasks.length} txt={myTasks.length === 1 ? 'tarefa com você' : 'tarefas com você'} nome="Tarefas" />
        <Bloco href="#lists/new" ic="list" cor="#9a6b12" n={itensCompra} txt={itensCompra === 1 ? 'item para comprar' : 'itens para comprar'} nome="Mercado" />
        <Bloco href="#projetos" ic="projetos" cor="#3d5a6b" n={projetosAtivos} txt="em andamento" nome="Projetos" />
      </div>
    ),
    casa: () => <CasaViva saudacao={`${hello}, ${me.name}!`} data={`${WEEKDAYS_LONG[new Date().getDay()]}, ${fmtDate(day, { day: 'numeric', month: 'long' })}`} />,
    radar: () => <RadarCartao />,
    semana: () => (
      <section className="hero hero-semana">
        <div className="week-strip">
          {week.map((d) => {
            const evs = eventsOn(allEvents, people, d)
            return (
              <a key={d} href="#calendar" className={'week-day' + (d === day ? ' on' : '')}>
                <small>{d === day ? 'hoje' : WEEKDAYS[parseYmd(d).getDay()]}</small>
                <b>{Number(d.slice(8))}</b>
                <span className="week-dots">
                  {evs.slice(0, 3).map((e) => (
                    <i key={e.id} />
                  ))}
                </span>
              </a>
            )
          })}
        </div>
      </section>
    ),
    magia: () => (
      <button type="button" className="magia-barra" onClick={() => abrirMagia()}>
        <Icon name="spark" />
        <span className="grow">Escreva ou fale: “dentista amanhã às 15h”</span>
        <Icon name="mic" size={20} />
      </button>
    ),
    contagens: () => <Countdowns />,
    atalhos: () =>
      pref.atalhos.length > 0 && (
        <div className="quick">
          {pref.atalhos.map((a) => {
            const [href, ic, label, tint] = ATALHOS[a]
            const dentro = (
              <>
                <span className="tile-ic">
                  <Icon name={ic} />
                </span>
                {label}
              </>
            )
            return href === 'magia' ? (
              <button type="button" key={a} className="quick-btn" style={{ '--t': tint }} onClick={() => abrirMagia()}>
                {dentro}
              </button>
            ) : (
              <a key={a} href={href} className="quick-btn" style={{ '--t': tint }}>
                {dentro}
              </a>
            )
          })}
        </div>
      ),
    hoje: () => (
      <section className="card dash-card">
        <a href="#calendar" className="dash-head">
          <h3>Hoje</h3>
          <span className="muted small">Agenda ›</span>
        </a>
        {events.length ? (
          events.slice(0, 5).map((e) => (
            <div key={e.id} className="timeline" style={{ '--c': byId(st, e.members?.[0])?.color || (e.birthday ? '#ffb224' : 'var(--muted)') }}>
              <b>{e.allDay ? 'Dia todo' : e.start}</b>
              <span>{e.title}</span>
            </div>
          ))
        ) : (
          <p className="muted">Dia livre ✨</p>
        )}
        {refeicoesDeHoje && (
          <a href="#meals" className="meal-today">
            🍽️ {refeicoesDeHoje}
          </a>
        )}
      </section>
    ),
    compras: () => <ShoppingCard />,
    tarefas: () => (
      <section className="hj-tarefas">
        <a href="#tasks" className="hj-tit">
          <h2>
            Suas <em className="destaque">tarefas</em>
          </h2>
          <span className="muted small">{myTasks.length ? `${myTasks.length}${minhasHoje ? ` · ${minhasHoje} para hoje` : ''} ›` : 'Todas ›'}</span>
        </a>
        {myTasks.length ? (
          myTasks.slice(0, 5).map((t) => {
            const atrasada = t.due && t.due < day
            return (
              <div key={t.id} className={'hj-tarefa' + (atrasada ? ' atrasada' : '')}>
                <a href={'#tasks/' + t.id} className="grow">
                  <b>{t.title}</b>
                  <small>
                    {t.due ? (atrasada ? `venceu ${fmtDate(t.due, { day: 'numeric', month: 'short' })}` : t.due === day ? 'hoje' : fmtDate(t.due, { day: 'numeric', month: 'short' })) : 'sem prazo'}
                    {Number(t.points) > 1 ? ` · ${t.points} pontos` : ''}
                    {responsaveis(t).length > 1 ? ` · com ${responsaveis(t).filter((id) => id !== st.me).map((id) => byId(st, id)?.name).filter(Boolean).join(', ')}` : ''}
                  </small>
                </a>
                <button
                  type="button"
                  className="hj-feito"
                  aria-label={`Concluir “${t.title}”`}
                  onClick={() => {
                    vibrate()
                    toggleTask(t, st.me)
                    toast(`“${t.title}” concluída 🎉`)
                  }}
                >
                  <Icon name="check" size={20} />
                </button>
              </div>
            )
          })
        ) : (
          <p className="muted hj-vazio">Nada com você agora 🎉</p>
        )}
      </section>
    ),
    mural: () => <MuralCompacto posts={posts} />,
  }

  // Na ordem escolhida; os cartões Hoje, Compras e Tarefas que ficarem seguidos dividem a mesma grade.
  const visiveis = pref.secoes.filter((s) => !pref.ocultas.includes(s))
  const grupos = []
  for (const s of visiveis) {
    const ultimo = grupos[grupos.length - 1]
    if (EM_GRADE.includes(s) && ultimo?.grade) ultimo.ids.push(s)
    else grupos.push({ grade: EM_GRADE.includes(s), ids: [s] })
  }

  return (
    <div className="page">
      {grupos.map((g, i) =>
        g.grade ? (
          <div className="dash" key={g.ids.join()}>
            {g.ids.map((s) => (
              <Fragment key={s}>{blocos[s]()}</Fragment>
            ))}
          </div>
        ) : (
          <Fragment key={g.ids[0]}>
            {blocos[g.ids[0]]()}
            {i === 0 && <PushBanner />}
          </Fragment>
        )
      )}
      {grupos.length > 0 && !grupos[0].grade ? null : <PushBanner />}
      <button type="button" className="pers-botao" onClick={() => setPersonalizando(true)}>
        <Icon name="settings" size={18} /> Personalizar o Início
      </button>
      {personalizando && <Personalizar onClose={() => setPersonalizando(false)} />}
    </div>
  )
}

// Anel de progresso do resumo do dia.
function Anel({ pct }) {
  const r = 31
  const c = 2 * Math.PI * r
  return (
    <svg className="hj-anel" width="76" height="76" viewBox="0 0 76 76" role="img" aria-label={`${pct}% feito`}>
      <circle cx="38" cy="38" r={r} fill="none" stroke="currentColor" strokeOpacity=".22" strokeWidth="7" />
      <circle cx="38" cy="38" r={r} fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} transform="rotate(-90 38 38)" />
      <text x="38" y="43" textAnchor="middle" fill="currentColor" fontSize="15" fontWeight="700">
        {pct}%
      </text>
    </svg>
  )
}

function Bloco({ href, ic, cor, n, txt, nome }) {
  return (
    <a href={href} className="hj-bloco" style={{ '--t': cor }}>
      <span className="hj-bloco-topo">
        <span className="tile-ic">
          <Icon name={ic} size={20} />
        </span>
        <span className="hj-ir" aria-hidden="true">
          ›
        </span>
      </span>
      <span className="hj-n">
        <b>{n}</b> {txt}
      </span>
      <b className="hj-nome">{nome}</b>
    </a>
  )
}

// Mural no Início: só os recados mais recentes, em formato resumido. Tocar em um recado abre ele inteiro;
// "Ver mais" mostra os outros e "Abrir" leva à tela do mural.
const NO_INICIO = 3
function MuralCompacto({ posts }) {
  const st = useStore()
  const [escrevendo, setEscrevendo] = useState(false)
  const [todos, setTodos] = useState(false)
  const [abertos, setAbertos] = useState(() => new Set())
  const votos = list(st, 'vote').filter((v) => v.option)
  const visiveis = todos ? posts : posts.slice(0, NO_INICIO)
  const abrir = (id) => setAbertos(new Set([...abertos, id]))
  return (
    <section className="mural-c">
      <div className="mural-c-topo">
        <h2 className="section-title grow">Mural da família</h2>
        <a href="#mural" className="muted small">
          Abrir ›
        </a>
      </div>
      {escrevendo ? (
        <Composer />
      ) : (
        <button type="button" className="card mural-c-escrever" onClick={() => setEscrevendo(true)}>
          <Avatar member={byId(st, st.me)} size={28} />
          <span className="grow muted">Escreva um recado…</span>
          <span aria-hidden="true">📷 📊</span>
        </button>
      )}
      {posts.length === 0 && <p className="muted small center">O mural está vazio.</p>}
      {visiveis.map((p) => {
        if (abertos.has(p.id)) return <Post key={p.id} post={p} />
        const autor = byId(st, p.createdBy)
        const doPost = votos.filter((v) => v.postId === p.id)
        const falta = p.poll && !p.closed && !doPost.some((v) => v.createdBy === st.me)
        return (
          <button type="button" key={p.id} className="card mural-c-post" onClick={() => abrir(p.id)} aria-label={`Abrir recado de ${autor?.name || 'alguém'}`}>
            <Avatar member={autor} size={28} />
            <div className="grow">
              <div className="mural-c-quem">
                <b>{autor?.name || 'Alguém'}</b>
                <small className="muted">{timeAgo(p.createdAt)}</small>
              </div>
              <p className="mural-c-texto">{p.text || (p.foto || p.photo ? '📷 Foto' : '')}</p>
              <div className="mural-c-info muted small">
                {p.poll && <span className={falta ? 'late' : ''}>📊 {falta ? 'Falta o seu voto' : `${doPost.length} ${doPost.length === 1 ? 'voto' : 'votos'}`}</span>}
                {(p.likes || []).length > 0 && <span>❤️ {p.likes.length}</span>}
                {(p.comments || []).length > 0 && <span>💬 {p.comments.length}</span>}
              </div>
            </div>
            {(p.foto || p.photo) && <Foto className="mural-c-foto" id={p.mini || p.foto} legado={p.photo} />}
          </button>
        )
      })}
      {posts.length > NO_INICIO && (
        <button type="button" className="mural-c-mais" aria-expanded={todos} onClick={() => setTodos(!todos)}>
          {todos ? 'Mostrar menos ⌃' : `Ver mais ${posts.length - NO_INICIO} ${posts.length - NO_INICIO === 1 ? 'recado' : 'recados'} ⌄`}
        </button>
      )}
    </section>
  )
}

// Adicionar às compras direto da página inicial.
function ShoppingCard() {
  const st = useStore()
  const [text, setText] = useState('')
  const lists = list(st, 'list').sort((a, b) => a.createdAt - b.createdAt)
  const shop = lists.find((l) => /compra/i.test(l.title)) || lists[0]
  const items = shop ? activeItems(st).filter((i) => i.listId === shop.id && !i.done).sort(porOrdem) : []
  const add = (e) => {
    e.preventDefault()
    let target = shop
    if (!target) target = save('list', { title: 'Compras', icon: '🛒' })
    const added = addItems(st, target.id, text)
    toast(added.length ? `Adicionado às ${target.title.toLowerCase()} 🛒` : 'Já estava na lista')
    setText('')
  }
  return (
    <section className="card dash-card">
      <a href="#lists" className="dash-head">
        <h3>{shop?.icon || '🛒'} {shop?.title || 'Compras'}</h3>
        <span className="muted small">{items.length} pendente{items.length === 1 ? '' : 's'} ›</span>
      </a>
      <form className="quick-add" onSubmit={add}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Adicionar item…" enterKeyHint="done" />
        <button className="icon-btn" aria-label="Adicionar" disabled={!text.trim()}>
          <Icon name="plus" />
        </button>
      </form>
      {shop && text.trim() && (
        <ItemSuggestions
          listId={shop.id}
          text={text}
          max={5}
          onPick={(title, rest) => {
            addItems(st, shop.id, title)
            vibrate()
            setText(rest ? rest + ', ' : '')
          }}
        />
      )}
      {items.slice(0, 6).map((i) => (
        <label key={i.id} className="mini-check">
          <input
            type="checkbox"
            onChange={() => {
              vibrate()
              update(i.id, { done: true, doneBy: st.me })
            }}
          />
          <span className="grow">{i.title}</span>
        </label>
      ))}
      {items.length > 6 && <a href="#lists" className="muted small">+ {items.length - 6} itens</a>}
    </section>
  )
}

export function Composer() {
  const [text, setText] = useState('')
  const [photo, setPhoto] = useState(null)
  const [busy, setBusy] = useState(false)
  const [poll, setPoll] = useState(null) // lista de opções quando é votação
  const pick = async (e) => {
    const f = e.target.files[0]
    if (!f) return
    setBusy(true)
    try {
      if (photo?.previa) URL.revokeObjectURL(photo.previa)
      setPhoto(await novaFoto(f))
    } catch (err) {
      toast(err.message)
    }
    setBusy(false)
  }
  const post = (e) => {
    e.preventDefault()
    if (poll) {
      const options = poll.map((o) => o.trim()).filter(Boolean)
      if (!text.trim()) return toast('Escreva a pergunta da votação')
      if (options.length < 2) return toast('Coloque pelo menos 2 opções')
      save('post', { text: text.trim(), poll: { options: options.map((t, i) => ({ id: 'o' + i, text: t })) }, likes: [], comments: [] })
      setText('')
      setPoll(null)
      return
    }
    if (!text.trim() && !photo) return
    const p = save('post', { text: text.trim(), ...(photo ? { foto: photo.foto, mini: photo.mini } : {}), likes: [], comments: [] })
    if (photo) save('photo', { foto: photo.foto, mini: photo.mini, caption: text.trim(), album: 'Mural', postId: p.id }) // mesma foto: não é guardada duas vezes
    setText('')
    setPhoto(null)
  }
  return (
    <form className="card composer" onSubmit={post}>
      <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={poll ? 'Qual a pergunta? Ex.: Pizza ou hambúrguer no sábado?' : 'Escreva um recado para a família…'} rows={2} />
      {poll && (
        <div className="poll-edit">
          {poll.map((o, i) => (
            <div key={i} className="row">
              <input
                className="grow"
                value={o}
                onChange={(e) => setPoll(poll.map((x, j) => (j === i ? e.target.value : x)))}
                placeholder={`Opção ${i + 1}`}
                autoFocus={i === poll.length - 1 && i > 1}
              />
              {poll.length > 2 && (
                <button type="button" className="icon-btn small" onClick={() => setPoll(poll.filter((_, j) => j !== i))} aria-label="Tirar opção">
                  ✕
                </button>
              )}
            </div>
          ))}
          {poll.length < 6 && (
            <button type="button" className="btn ghost small" onClick={() => setPoll([...poll, ''])}>
              + Opção
            </button>
          )}
        </div>
      )}
      {photo && (
        <div className="preview">
          <img src={photo.previa} alt="" />
          <button type="button" className="icon-btn" onClick={() => setPhoto(null)}>
            ✕
          </button>
        </div>
      )}
      <div className="row">
        {!poll && (
          <label className="btn ghost">
            📷 Foto
            <input type="file" accept="image/*" hidden onChange={pick} />
          </label>
        )}
        <button
          type="button"
          className={'btn ghost' + (poll ? ' on' : '')}
          onClick={() => {
            setPoll(poll ? null : ['', ''])
            setPhoto(null)
          }}
        >
          {poll ? '✕ Cancelar votação' : '📊 Votação'}
        </button>
        <span className="grow" />
        <button className="btn primary" disabled={busy}>
          Publicar
        </button>
      </div>
    </form>
  )
}

export function Post({ post }) {
  const st = useStore()
  const author = byId(st, post.createdBy)
  const [comment, setComment] = useState('')
  const likes = post.likes || []
  const liked = likes.includes(st.me)
  const toggleLike = () => update(post.id, { likes: liked ? likes.filter((l) => l !== st.me) : [...likes, st.me] })
  const addComment = (e) => {
    e.preventDefault()
    if (!comment.trim()) return
    update(post.id, { comments: [...(post.comments || []), { by: st.me, text: comment.trim(), at: Date.now() }] })
    setComment('')
  }
  const del = () => {
    if (!confirm('Apagar esta publicação?')) return
    remove(post.id)
    list(st, 'photo')
      .filter((ph) => ph.postId === post.id)
      .forEach((ph) => remove(ph.id))
    list(st, 'vote')
      .filter((v) => v.postId === post.id)
      .forEach((v) => remove(v.id))
  }
  return (
    <article className="card post">
      <header className="row">
        <Avatar member={author} />
        <div className="grow">
          <b>{author?.name || 'Alguém'}</b>
          <div className="muted small">{timeAgo(post.createdAt)}</div>
        </div>
        {post.createdBy === st.me && (
          <button className="icon-btn" onClick={del} aria-label="Apagar">
            🗑
          </button>
        )}
      </header>
      {post.text && <p className="post-text">{post.text}</p>}
      {(post.foto || post.photo) && <Foto className="post-photo" id={post.foto} antes={post.mini} legado={post.photo} />}
      {post.poll && <Poll post={post} />}
      <div className="row post-actions">
        <button className={'btn ghost' + (liked ? ' liked' : '')} onClick={toggleLike}>
          {liked ? '❤️' : '🤍'} {likes.length || ''}
        </button>
        <span className="muted small">{likes.map((l) => byId(st, l)?.name).filter(Boolean).join(', ')}</span>
      </div>
      {(post.comments || []).map((c, i) => (
        <div key={i} className="comment">
          <Avatar member={byId(st, c.by)} size={24} />
          <div>
            <b>{byId(st, c.by)?.name}</b> {c.text}
          </div>
        </div>
      ))}
      <form className="row" onSubmit={addComment}>
        <input className="grow" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Comentar…" />
      </form>
    </article>
  )
}

// Votação: cada pessoa tem um voto por votação (registro próprio, para votos simultâneos não se perderem).
function Poll({ post }) {
  const st = useStore()
  const members = useMembers()
  const votes = list(st, 'vote').filter((v) => v.postId === post.id && v.option)
  const myId = `vote-${post.id}-${st.me}`
  const mine = votes.find((v) => v.id === myId)?.option
  const total = votes.length
  const counts = Object.fromEntries(post.poll.options.map((o) => [o.id, votes.filter((v) => v.option === o.id)]))
  const top = Math.max(0, ...Object.values(counts).map((v) => v.length))
  const missing = members.filter((m) => !votes.some((v) => v.createdBy === m.id))
  const closed = !!post.closed
  const vote = (id) => {
    if (closed) return
    vibrate()
    save('vote', { id: myId, postId: post.id, option: mine === id ? null : id, createdBy: st.me })
  }
  return (
    <div className={'poll' + (closed ? ' closed' : '')}>
      {post.poll.options.map((o) => {
        const vs = counts[o.id]
        const pct = total ? Math.round((vs.length / total) * 100) : 0
        const win = closed && vs.length === top && top > 0
        return (
          <button key={o.id} type="button" className={'poll-opt' + (mine === o.id ? ' mine' : '') + (win ? ' win' : '')} onClick={() => vote(o.id)} disabled={closed}>
            <i style={{ width: pct + '%' }} />
            <span className="grow">
              {mine === o.id && '✓ '}
              {win && '🏆 '}
              {o.text}
            </span>
            <span className="avatars">
              {vs.slice(0, 4).map((v) => (
                <Avatar key={v.id} member={byId(st, v.createdBy)} size={20} />
              ))}
            </span>
            <b>{pct}%</b>
          </button>
        )
      })}
      <div className="row muted small">
        <span className="grow">
          {closed ? 'Votação encerrada' : total ? `${total} voto${total > 1 ? 's' : ''}` : 'Toque numa opção para votar'}
          {!closed && missing.length > 0 && total > 0 && ` · falta: ${missing.map((m) => m.name).join(', ')}`}
        </span>
        {post.createdBy === st.me && (
          <button type="button" className="link" onClick={() => update(post.id, { closed: !closed })}>
            {closed ? 'reabrir' : 'encerrar'}
          </button>
        )}
      </div>
    </div>
  )
}

// Contagens regressivas: eventos marcados e aniversários dos próximos 30 dias.
function Countdowns() {
  const st = useStore()
  const day = today()
  const cards = []
  for (const ev of list(st, 'event')) {
    if (!ev.countdown) continue
    const d = nextOccurrence(ev, day)
    if (d) cards.push({ id: ev.id, title: ev.title, date: d, n: daysUntil(d, day), href: '#calendar', color: byId(st, ev.members?.[0])?.color })
  }
  for (const p of [...list(st, 'member'), ...list(st, 'contact')]) {
    if (!p.birthday) continue
    const d = nextBirthday(p.birthday, day)
    const n = daysUntil(d, day)
    if (n > 30) continue
    const age = Number(d.slice(0, 4)) - Number(p.birthday.slice(0, 4))
    cards.push({
      id: 'bday-' + p.id,
      title: `Aniversário de ${p.name}${age > 0 && age < 130 ? ` (${age})` : ''}`,
      date: d,
      n,
      emoji: '🎂',
      href: p.type === 'member' ? '#wishes/' + p.id : '#calendar',
      action: p.type === 'member' && p.id !== st.me ? 'Ver lista de desejos ›' : null,
      color: p.color || '#ffb224',
    })
  }
  cards.sort((a, b) => a.n - b.n)
  if (!cards.length) return null
  return (
    <div className="countdowns">
      {cards.slice(0, 6).map((c) => (
        <a key={c.id} href={c.href} className="card countdown" style={{ '--c': c.color || 'var(--primary)' }}>
          <div className="cd-num">
            {c.n === 0 ? (
              <b>{c.emoji || '🎉'}</b>
            ) : (
              <>
                <b>{c.n}</b>
                <small>{c.n === 1 ? 'dia' : 'dias'}</small>
              </>
            )}
          </div>
          <div className="grow cd-text">
            <span className="small muted">{c.n === 0 ? 'É hoje!' : c.n === 1 ? 'Amanhã' : `Faltam ${c.n} dias`}</span>
            <b>
              {c.emoji && c.n > 0 ? c.emoji + ' ' : ''}
              {c.title}
            </b>
            <span className="small muted">{c.action || fmtDate(c.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
          </div>
        </a>
      ))}
    </div>
  )
}
