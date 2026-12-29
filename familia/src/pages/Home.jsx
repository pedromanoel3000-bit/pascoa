import { Fragment, useContext, useState } from 'react'
import { byId, list, remove, save, update, useStore } from '../store.js'
import { addDays, daysUntil, eventsOn, fmtDate, nextBirthday, nextOccurrence, parseYmd, responsaveis, timeAgo, today, WEEKDAYS } from '../utils.js'
import { Assunto, Avatar, useMembers } from '../ui.jsx'
import { Icon } from '../icons.jsx'
import { toast, vibrate } from '../toast.jsx'
import { Foto, novaFoto } from '../fotos.jsx'
import { ehConta } from '../radar.js'
import { ATALHOS, lerInicio } from '../inicio.js'
import { PushBanner } from './PushSettings.jsx'
import { abrirMagia } from './Magia.jsx'
import CasaViva from './Casa.jsx'
import { RadarCartao } from './Radar.jsx'
import { idInicio } from './Personalizar.jsx'
import { AnuncioTeste } from './Assinatura.jsx'
import { LuzesNoInicio } from './Luzes.jsx'
import { NotifBell } from './Notifications.jsx'
import { LinhaDoDia, useDia } from './Dia.jsx'
import { toggleTask } from './Tasks.jsx'
import { activeItems, addItems, ItemSuggestions, listaDeCompras, porOrdem } from './Lists.jsx'

const MUITAS = 5 // a partir daí aparece o botão de minimizar
const CHAVE_MINI = 'nosso-lar-hoje-minimizado'
const lerMini = () => {
  try {
    return localStorage.getItem(CHAVE_MINI) === '1'
  } catch {
    return false
  }
}

// O dia inteiro: tocar numa linha marca como feito. O que já estava feito ao abrir a tela fica junto numa linha
// só no fim; o que é marcado agora continua no lugar, para dar para desmarcar. Com muita coisa, dá para minimizar e ver só o próximo.
function Hoje({ linhas, proximo }) {
  const [mini, setMini] = useState(lerMini)
  const muitas = linhas.length > MUITAS
  const fechado = muitas && mini
  const [verFeitos, setVerFeitos] = useState(false)
  const [agora, setAgora] = useState([]) // marcados ou desmarcados desde que a tela abriu
  const guardados = linhas.filter((l) => l.ok && !agora.includes(l.id))
  const juntar = guardados.length > 1
  const alternar = () => {
    setMini(!mini)
    try {
      localStorage.setItem(CHAVE_MINI, mini ? '0' : '1')
    } catch {
      // sem armazenamento: vale só enquanto o app estiver aberto
    }
  }
  const visiveis = fechado ? linhas.filter((l) => l === proximo) : juntar ? linhas.filter((l) => !guardados.includes(l)) : linhas
  const linha = (l) => <LinhaDoDia key={l.id} l={l.alternar ? { ...l, alternar: () => (setAgora((x) => [...x, l.id]), l.alternar()) } : l} proxima={l === proximo} />
  return (
    <section className="hoje">
      <div className="hoje-topo">
        <a href="#calendar">
          <h2>Hoje</h2>
          <Icon name="direita" size={20} stroke={2.6} />
        </a>
        {muitas && (
          <button type="button" className="hoje-mini" aria-expanded={!fechado} onClick={alternar}>
            {fechado ? 'Ver tudo' : 'Minimizar'} <Icon name={fechado ? 'baixo' : 'cima'} size={16} stroke={2.6} />
          </button>
        )}
      </div>
      {visiveis.map(linha)}
      {!fechado && juntar && (
        <>
          <button type="button" className="dia-linha dia-feitos" aria-expanded={verFeitos} onClick={() => setVerFeitos(!verFeitos)}>
            <span className="dia-bola ok">
              <Icon name="check" size={18} stroke={2.8} />
            </span>
            <span className="dia-nome">{guardados.length} feitos</span>
            <Icon name={verFeitos ? 'cima' : 'baixo'} size={18} stroke={2.4} />
          </button>
          {verFeitos && guardados.map(linha)}
        </>
      )}
      {linhas.length === 0 && <p className="hoje-vazio">Nada marcado para hoje.</p>}
      {fechado && !proximo && <p className="hoje-vazio">Tudo feito por hoje.</p>}
    </section>
  )
}

/** "Pagar a conta de luz" → "Luz". */
const nomeDaConta = (t) => {
  const curto = t.replace(/^\s*(pagar|pagamento( d[aeo])?|boleto( d[aeo])?|fatura( d[aeo])?)\s+/i, '').replace(/^(a|o|as|os)\s+/i, '').replace(/^contas?( d[aeo]s?)?\s+/i, '')
  const x = curto || t
  return x.charAt(0).toUpperCase() + x.slice(1)
}

function Blocos({ linhas }) {
  const st = useStore()
  const hoje = today()
  const refeicoes = linhas.filter((l) => l.tipo === 'refeicao')
  const agora = new Date().getHours() - 2 // passou há mais de 2 horas: mostra a próxima
  const refeicao = refeicoes.find((l) => !l.ok && (l.hora ?? 24) >= agora) || refeicoes.filter((l) => !l.ok).pop()
  const compras = listaDeCompras(st)
  const itens = compras ? activeItems(st).filter((i) => i.listId === compras.id && !i.done).length : 0
  const tarefas = linhas.filter((l) => l.tipo === 'tarefa' && !ehConta(l.item))
  const faltam = tarefas.filter((l) => !l.ok).length
  const conta = list(st, 'task')
    .filter((t) => !t.done && t.due && ehConta(t))
    .sort((a, b) => a.due.localeCompare(b.due))[0]
  const quando = conta && (conta.due < hoje ? 'atrasada' : conta.due === hoje ? 'hoje' : conta.due === addDays(hoje, 1) ? 'amanhã' : conta.due <= addDays(hoje, 7) ? `dia ${Number(conta.due.slice(8))}` : null)
  const blocos = [
    ['#meals', 'meals', 'comida', refeicao?.prato ? refeicao.nome : 'Comida', refeicao ? refeicao.prato || refeicao.nome : refeicoes.length ? 'Tudo certo' : 'Planejar'],
    ['#lists', 'list', 'compras', 'Compras', itens ? `${itens} ${itens === 1 ? 'item' : 'itens'}` : 'Nada'],
    ['#tasks', 'tasks', 'tarefas', 'Tarefas', faltam ? (faltam === 1 ? 'Falta 1' : `Faltam ${faltam}`) : tarefas.length ? 'Tudo feito' : 'Nada hoje'],
    ['#budget', 'budget', 'contas', 'Contas', quando ? `${nomeDaConta(conta.title)} ${quando}` : 'Em dia'],
  ]
  return (
    <div className="blocos">
      {blocos.map(([href, ic, cor, nome, valor]) => (
        <a key={href} href={href} style={{ '--cor': `var(--${cor})` }}>
          <Icon name={ic} size={28} stroke={1.9} />
          <span>{nome}</span>
          <b>{valor}</b>
        </a>
      ))}
    </div>
  )
}

export default function Home() {
  const st = useStore()
  const me = byId(st, st.me)
  const { avisos } = useContext(Assunto)
  const day = today()
  const { linhas, proximo } = useDia(day)
  const pref = lerInicio(byId(st, idInicio(st.me)))
  const extras = pref.secoes.filter((s) => !pref.ocultas.includes(s))
  const myTasks = list(st, 'task')
    .filter((t) => !t.done && (!responsaveis(t).length || responsaveis(t).includes(st.me)))
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'))
  const minhasHoje = myTasks.filter((t) => t.due && t.due <= day).length

  const blocos = {
    luzes: () => <LuzesNoInicio />,
    radar: () => <RadarCartao />,
    semana: () => <Semana />,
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
    compras: () => <ShoppingCard />,
    tarefas: () => (
      <section className="hj-tarefas">
        <a href="#tasks" className="hj-tit">
          <h2>Suas tarefas</h2>
          <span className="muted small">{myTasks.length ? `${myTasks.length}${minhasHoje ? `, ${minhasHoje} para hoje` : ''}` : 'Todas'}</span>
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
                    {Number(t.points) > 1 ? `, ${t.points} pontos` : ''}
                    {responsaveis(t).length > 1 ? `, com ${responsaveis(t).filter((id) => id !== st.me).map((id) => byId(st, id)?.name).filter(Boolean).join(', ')}` : ''}
                  </small>
                </a>
                <button
                  type="button"
                  className="hj-feito"
                  aria-label={`Concluir “${t.title}”`}
                  onClick={() => {
                    vibrate()
                    toggleTask(t, st.me)
                    toast(`“${t.title}” concluída`)
                  }}
                >
                  <Icon name="check" size={20} />
                </button>
              </div>
            )
          })
        ) : (
          <p className="muted hj-vazio">Nada com você agora</p>
        )}
      </section>
    ),
    mural: () => <MuralCompacto posts={list(st, 'post').sort((a, b) => b.createdAt - a.createdAt)} />,
  }

  return (
    <div className="page inicio">
      <div className="cena">
        <CasaViva saudacao={`Oi, ${me.name}`} data={fmtDate(day, { weekday: 'long', day: 'numeric', month: 'short' }).replace('-feira', '').replace(/ de |\./g, ' ').trim()} />
        <NotifBell />
      </div>
      <Hoje linhas={linhas} proximo={proximo} />
      <Blocos linhas={linhas} />
      {avisos}
      <PushBanner />
      {extras.map((s) => (
        <Fragment key={s}>{blocos[s]()}</Fragment>
      ))}
      <AnuncioTeste />
    </div>
  )
}

// Os próximos 7 dias; tocar abre a Agenda.
function Semana() {
  const st = useStore()
  const day = today()
  const people = [...list(st, 'member'), ...list(st, 'contact')]
  const events = list(st, 'event')
  return (
    <nav className="semana-faixa" aria-label="Próximos dias">
      {Array.from({ length: 7 }, (_, i) => addDays(day, i)).map((d) => (
        <a key={d} href="#calendar" className={d === day ? 'on' : ''} aria-current={d === day ? 'date' : undefined}>
          <small>{d === day ? 'hoje' : WEEKDAYS[parseYmd(d).getDay()].toLowerCase()}</small>
          <b>{Number(d.slice(8))}</b>
          <i className={eventsOn(events, people, d).length ? 'tem' : ''} />
        </a>
      ))}
    </nav>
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
          Abrir
        </a>
      </div>
      {escrevendo ? (
        <Composer />
      ) : (
        <button type="button" className="card mural-c-escrever" onClick={() => setEscrevendo(true)}>
          <Avatar member={byId(st, st.me)} size={28} />
          <span className="grow muted">Escreva um recado…</span>
          <Icon name="photos" size={20} />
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
              <p className="mural-c-texto">{p.text || (p.foto || p.photo ? 'Foto' : '')}</p>
              <div className="mural-c-info muted small">
                {p.poll && <span className={falta ? 'late' : ''}>{falta ? 'Falta o seu voto' : `${doPost.length} ${doPost.length === 1 ? 'voto' : 'votos'}`}</span>}
                {(p.likes || []).length > 0 && <span><Icon name="wishes" size={15} /> {p.likes.length}</span>}
                {(p.comments || []).length > 0 && <span><Icon name="chat" size={15} /> {p.comments.length}</span>}
              </div>
            </div>
            {(p.foto || p.photo) && <Foto className="mural-c-foto" id={p.mini || p.foto} legado={p.photo} />}
          </button>
        )
      })}
      {posts.length > NO_INICIO && (
        <button type="button" className="mural-c-mais" aria-expanded={todos} onClick={() => setTodos(!todos)}>
          {todos ? 'Mostrar menos' : `Ver mais ${posts.length - NO_INICIO} ${posts.length - NO_INICIO === 1 ? 'recado' : 'recados'}`}
        </button>
      )}
    </section>
  )
}

// Adicionar às compras direto da página inicial.
function ShoppingCard() {
  const st = useStore()
  const [text, setText] = useState('')
  const shop = listaDeCompras(st)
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
        <h3>{shop?.title || 'Compras'}</h3>
        <span className="muted small">{items.length} pendente{items.length === 1 ? '' : 's'}</span>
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
                  <Icon name="x" size={18} />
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
            <Icon name="x" size={18} />
          </button>
        </div>
      )}
      <div className="row">
        {!poll && (
          <label className="btn ghost">
            <Icon name="photos" size={18} /> Foto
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
          {poll ? 'Cancelar votação' : <><Icon name="grafico" size={18} /> Votação</>}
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
            <Icon name="trash" size={18} />
          </button>
        )}
      </header>
      {post.text && <p className="post-text">{post.text}</p>}
      {(post.foto || post.photo) && <Foto className="post-photo" id={post.foto} antes={post.mini} legado={post.photo} />}
      {post.poll && <Poll post={post} />}
      <div className="row post-actions">
        <button className={'btn ghost' + (liked ? ' liked' : '')} onClick={toggleLike} aria-label={liked ? 'Descurtir' : 'Curtir'} aria-pressed={liked}>
          <Icon name="wishes" size={20} /> {likes.length || ''}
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
              {mine === o.id && <Icon name="check" size={16} stroke={3} />}
              {win && <Icon name="festa" size={16} />}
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
          {!closed && missing.length > 0 && total > 0 && `. Falta: ${missing.map((m) => m.name).join(', ')}`}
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
      href: p.type === 'member' ? '#wishes/' + p.id : '#calendar',
      action: p.type === 'member' && p.id !== st.me ? 'Ver lista de desejos' : null,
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
              <Icon name="festa" size={28} />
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
              {c.title}
            </b>
            <span className="small muted">{c.action || fmtDate(c.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
          </div>
        </a>
      ))}
    </div>
  )
}
