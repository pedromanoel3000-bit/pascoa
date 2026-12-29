import { Fragment, useEffect, useState } from 'react'
import { byId, familyCode, joinFamily, list, resetAll, save, setMe, useStore, useSyncStatus } from './store.js'
import { AVATARS, COLORS } from './utils.js'
import { Assunto, Avatar, Field, PageHeader } from './ui.jsx'
import { Icon } from './icons.jsx'
import { toast, Toaster } from './toast.jsx'
import { refreshPush } from './push.js'
import Home from './pages/Home.jsx'
import Calendar from './pages/Calendar.jsx'
import Lists from './pages/Lists.jsx'
import Tasks from './pages/Tasks.jsx'
import Meals from './pages/Meals.jsx'
import Dieta, { useDieta } from './pages/Dieta.jsx'
import Chat from './pages/Chat.jsx'
import Photos from './pages/Photos.jsx'
import Contacts from './pages/Contacts.jsx'
import Budget from './pages/Budget.jsx'
import Locator from './pages/Locator.jsx'
import Notes from './pages/Notes.jsx'
import Wishes from './pages/Wishes.jsx'
import Treino from './pages/Treino.jsx'
import Magia from './pages/Magia.jsx'
import { Avisos } from './pages/Avisos.jsx'
import Anotar from './pages/Anotar.jsx'
import RadarPagina from './pages/Radar.jsx'
import Login from './pages/Login.jsx'
import { AnuncioTela, TelaBloqueada } from './pages/Assinatura.jsx'
import { loadConfig, sair, useAuth } from './auth.js'
import { migrar } from './fotos.jsx'
import Mural from './pages/Mural.jsx'
import Notifications, { NotifBell, unreadNotifs, usePendingReads } from './pages/Notifications.jsx'
import Settings from './pages/Settings.jsx'
import Projetos from './pages/Projetos.jsx'
import { unreadCount } from './pages/Chat.jsx'

// `cor`: a cor do assunto (faixa do topo e ícones), a mesma em todo o app.
export const PAGES = {
  home: { label: 'Início', ic: 'home', cor: 'mais', C: Home },
  calendar: { label: 'Agenda', ic: 'calendar', cor: 'agenda', C: Calendar },
  meals: { label: 'Comida', ic: 'meals', cor: 'comida', C: Meals },
  lists: { label: 'Compras', ic: 'list', cor: 'comida', C: Lists },
  tasks: { label: 'Tarefas', ic: 'tasks', cor: 'tarefas', C: Tasks },
  budget: { label: 'Contas', ic: 'budget', cor: 'contas', C: Budget },
  treino: { label: 'Treino', ic: 'dumbbell', cor: 'agenda', C: Treino },
  chat: { label: 'Chat', ic: 'chat', cor: 'azul', C: Chat },
  mural: { label: 'Mural', ic: 'pin', cor: 'comida', C: Mural },
  photos: { label: 'Fotos', ic: 'photos', cor: 'compras', C: Photos },
  notes: { label: 'Notas', ic: 'notes', cor: 'compras', C: Notes },
  contacts: { label: 'Contatos', ic: 'contacts', cor: 'azul', C: Contacts },
  projetos: { label: 'Projetos', ic: 'projetos', cor: 'contas', C: Projetos },
  wishes: { label: 'Desejos', ic: 'wishes', cor: 'tarefas', C: Wishes },
  locator: { label: 'Localização', ic: 'locator', cor: 'comida', C: Locator },
  settings: { label: 'Configurações', ic: 'ajustes', cor: 'agenda', C: Settings },
  notifications: { label: 'Notificações', ic: 'bell', cor: 'mais', C: Notifications },
  radar: { label: 'Radar', ic: 'spark', cor: 'mais', C: RadarPagina },
}
// Para quem tem um plano de dieta, Comida abre a dieta (mesmo lugar e mesmo endereço, #meals).
const PAGES_DIETA = { ...PAGES, meals: { ...PAGES.meals, C: Dieta } }
const MAIS = { label: 'Mais', ic: 'mais', cor: 'mais' }
// Menu de baixo: [tela, telas que acendem esse item]. O + fica no meio; o resto acende "Mais".
const MENU = [
  ['home', ['home']],
  ['calendar', ['calendar']],
  ['meals', ['meals', 'lists']],
  ['more', null],
]
const noMenu = (page) => MENU.find(([, telas]) => telas?.includes(page))?.[0] || 'more'
// O que aparece em Mais (Notificações fica no sino; Radar, dentro de Configurações).
const EM_MAIS = ['tasks', 'budget', 'treino', 'chat', 'mural', 'photos', 'notes', 'contacts', 'projetos', 'wishes', 'locator', 'settings']

function useHashPage() {
  const get = () => {
    const p = location.hash.slice(1).split('/')[0]
    return PAGES[p] || p === 'more' ? p : 'home'
  }
  const [page, setPage] = useState(get)
  useEffect(() => {
    const h = () => setPage(get())
    window.addEventListener('hashchange', h)
    return () => window.removeEventListener('hashchange', h)
  }, [])
  return page
}

export const go = (p) => (location.hash = p)

export default function App() {
  const st = useStore()
  const page = useHashPage()
  const me = byId(st, st.me)
  const paginas = useDieta() ? PAGES_DIETA : PAGES
  usePendingReads()
  const brand = byId(st, 'family')?.color
  const auth = useAuth()
  // Links dos e-mails: #reset/<código> (nova senha) e #verify/<código> (confirmar e-mail).
  const lerLink = () => {
    const m = /^#(reset|verify)\/([\w-]{20,100})$/.exec(location.hash)
    return m ? { modo: m[1] === 'reset' ? 'redefinir' : 'verificar', token: m[2] } : null
  }
  const [link, setLink] = useState(lerLink)
  useEffect(() => {
    const h = () => setLink((atual) => lerLink() || atual)
    window.addEventListener('hashchange', h) // o link do e-mail pode abrir com o app já aberto
    return () => window.removeEventListener('hashchange', h)
  }, [])

  // Cor escolhida pela família (Configurações → Cor do visual Clássico). O Aconchego tem uma cor por assunto e não muda.
  useEffect(() => {
    const raiz = document.documentElement.style
    if (brand) {
      raiz.setProperty('--brand', brand)
    } else {
      raiz.removeProperty('--brand')
    }
    if (document.documentElement.dataset.tema === 'classico') document.querySelector('meta[name=theme-color]')?.setAttribute('content', brand || '#5b4bdb')
  }, [brand])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [page])
  // Barra mágica: abre pelo ✨, pela barra do Início ou com Ctrl/⌘ + K.
  const [magia, setMagia] = useState(null)
  const [anotando, setAnotando] = useState(false) // folha do + aberta
  useEffect(() => {
    const abrir = (e) => setMagia({ texto: typeof e.detail === 'string' ? e.detail : '' })
    const tecla = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setMagia((m) => (m ? null : { texto: '' }))
      }
    }
    window.addEventListener('abrir-magia', abrir)
    window.addEventListener('keydown', tecla)
    return () => {
      window.removeEventListener('abrir-magia', abrir)
      window.removeEventListener('keydown', tecla)
    }
  }, [])
  // Fotos antigas, que ficavam dentro dos dados, passam para o armazenamento de fotos (aos poucos, em segundo plano).
  useEffect(() => {
    if (!st.family || !st.me || auth.need) return
    const t = setTimeout(() => migrar().then((n) => n && toast(`${n} ${n === 1 ? 'foto otimizada' : 'fotos otimizadas'}`)), 4000)
    return () => clearTimeout(t)
  }, [st.family, st.me, st.rev, auth.need])
  // Mantém o cadastro de notificações deste aparelho ligado à pessoa certa.
  useEffect(() => {
    if (st.family && st.me) refreshPush()
  }, [st.family, st.me])

  const fecharLink = () => {
    history.replaceState(null, '', '#home')
    setLink(null)
  }
  if (link) return <Login modoInicial={link.modo} token={link.token} onVoltar={fecharLink} onFeito={fecharLink} />
  if (!st.family) return <Welcome />
  if (auth.need?.reason === 'payment') return <TelaBloqueada />
  if (auth.need) return <Login motivo={auth.need.reason} onVoltar={() => resetAll()} />
  if (!me) return <PickMe />

  const unread = unreadCount(st)
  const notifCount = unreadNotifs(st)
  const Page = page === 'more' ? More : paginas[page].C
  const assunto = page === 'more' ? MAIS : paginas[page]
  const famName = byId(st, 'family')?.name || 'Nosso Lar'
  const contagem = { chat: unread, notifications: notifCount }
  const abrirMagia = () => setMagia({ texto: '' })

  return (
    <Assunto.Provider value={{ ...assunto, avisos: <Avisos /> }}>
      <div className="app" style={{ '--assunto': `var(--${assunto.cor})` }}>
        <aside className="sidebar">
          <div className="brand">
            <img src="/icon.svg" alt="" /> {famName}
          </div>
          <button type="button" className="btn primary side-anotar" onClick={() => setAnotando(true)}>
            <Icon name="plus" size={20} stroke={2.6} /> Anotar
          </button>
          {Object.entries(paginas).filter(([k]) => k !== 'radar').map(([k, p]) => (
            <a key={k} href={'#' + k} className={'side-link' + (page === k || (k === 'settings' && page === 'radar') ? ' on' : '')} style={{ '--cor': `var(--${p.cor})` }}>
              <Icon name={p.ic} size={20} /> {p.label}
              {contagem[k] > 0 && <b className="badge">{contagem[k]}</b>}
            </a>
          ))}
          <button type="button" className="side-link" onClick={abrirMagia}>
            <Icon name="lupa" size={20} /> Buscar
          </button>
        </aside>
        <main className={'content tela-' + page}>
          <Page key={page} paginas={paginas} contagem={contagem} onBuscar={abrirMagia} />
        </main>
        {magia && <Magia paginas={paginas} textoInicial={magia.texto} onClose={() => setMagia(null)} />}
        {anotando && <Anotar tela={page} onClose={() => setAnotando(false)} onFalar={abrirMagia} />}
        <AnuncioTela />
        <Toaster />
        <nav className="bottom-nav" aria-label="Menu principal">
          {MENU.map(([k], i) => {
            const p = PAGES[k] || MAIS
            const on = noMenu(page) === k
            return (
              <Fragment key={k}>
                {i === 2 && (
                  <button type="button" className="nav-criar" onClick={() => setAnotando(true)} aria-label="Anotar">
                    <Icon name="plus" size={26} stroke={2.4} />
                  </button>
                )}
                <a href={'#' + k} className={on ? 'on' : ''} aria-current={page === k ? 'page' : undefined}>
                  <span className="nav-ic">
                    <Icon name={p.ic} size={26} stroke={on ? 2.3 : 1.9} />
                    {k === 'more' && unread > 0 && <i className="nav-ponto" aria-label={`${unread} ${unread === 1 ? 'mensagem nova' : 'mensagens novas'}`} />}
                  </span>
                  {p.label}
                </a>
              </Fragment>
            )
          })}
        </nav>
      </div>
    </Assunto.Provider>
  )
}

function More({ paginas, contagem, onBuscar }) {
  return (
    <div className="page">
      <PageHeader title="Mais">
        <button type="button" className="faixa-bt" onClick={onBuscar} aria-label="Buscar em tudo">
          <Icon name="lupa" size={24} />
        </button>
        <NotifBell />
      </PageHeader>
      <div className="mais-grade">
        {EM_MAIS.map((k) => (
          <a key={k} href={'#' + k} style={{ '--cor': `var(--${paginas[k].cor})` }}>
            <span className="mais-ic">
              <Icon name={paginas[k].ic} size={28} stroke={1.9} />
              {contagem[k] > 0 && <b className="badge">{contagem[k]}</b>}
            </span>
            {paginas[k].label}
          </a>
        ))}
      </div>
    </div>
  )
}

function Welcome() {
  const auth = useAuth()
  const [cfg, setCfg] = useState(null)
  useEffect(() => {
    loadConfig().then(setCfg)
  }, [])
  const [mode, setMode] = useState(null)
  const [famName, setFamName] = useState('')
  const [name, setName] = useState('')
  const [code, setCode] = useState('')

  const create = (e) => {
    e.preventDefault()
    joinFamily(familyCode(), { create: !!auth.token }) // conectado: a família já nasce protegida pela conta
    save('family', { id: 'family', name: famName.trim() || 'Minha família' })
    const m = save('member', { name: name.trim(), color: COLORS[0], emoji: AVATARS[0], role: 'admin' })
    setMe(m.id)
    for (const [title, icon] of [['Compras', '🛒'], ['Afazeres da casa', '🧹']]) save('list', { title, icon })
  }
  const join = (e) => {
    e.preventDefault()
    joinFamily(code.trim().toUpperCase())
  }

  if (mode === 'conta') return <Login intro="Entre ou crie a sua conta." onVoltar={() => setMode(null)} onFeito={() => setMode(null)} />
  if (cfg?.requireAccount && !auth.token) return <Login intro={location.hash === '#cadastro' ? 'Crie a sua conta para começar o teste grátis.' : 'Para começar, entre ou crie a sua conta.'} modoInicial={location.hash === '#cadastro' ? 'criar' : 'entrar'} />

  return (
    <div className="welcome">
      <img src="/icon.svg" alt="" className="welcome-logo" />
      <h1>Nosso Lar</h1>
      <p className="muted">Agenda, listas, tarefas, chat e fotos da família num só lugar.</p>
      {!mode && (
        <div className="welcome-actions">
          <button className="btn primary big" onClick={() => setMode('create')}>Criar a minha família</button>
          <button className="btn big" onClick={() => setMode('join')}>Entrar com um código</button>
          {auth.token ? (
            <p className="muted small">
              Conectado como {auth.email}.{' '}
              <button type="button" className="link" onClick={() => sair()}>
                Sair
              </button>
            </p>
          ) : (
            <button type="button" className="link" onClick={() => setMode('conta')}>
              Tenho uma conta
            </button>
          )}
        </div>
      )}
      {mode === 'create' && (
        <form className="card form" onSubmit={create}>
          <Field label="Nome da família">
            <input value={famName} onChange={(e) => setFamName(e.target.value)} placeholder="Família Silva" autoFocus />
          </Field>
          <Field label="Seu nome">
            <input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="off" placeholder="Como a família te chama" />
          </Field>
          <button className="btn primary">Começar</button>
          <button type="button" className="btn ghost" onClick={() => setMode(null)}>Voltar</button>
        </form>
      )}
      {mode === 'join' && (
        <form className="card form" onSubmit={join}>
          <Field label="Código da família (está em Configurações → Convidar, no aparelho de quem criou)">
            <input value={code} onChange={(e) => setCode(e.target.value)} required placeholder="ABCD-1234" autoFocus style={{ textTransform: 'uppercase' }} />
          </Field>
          <button className="btn primary">Entrar</button>
          <button type="button" className="btn ghost" onClick={() => setMode(null)}>Voltar</button>
        </form>
      )}
      <p className="muted small">
        <a href="/termos" target="_blank" rel="noreferrer" className="link">
          Termos de Uso
        </a>{' · '}
        <a href="/privacidade" target="_blank" rel="noreferrer" className="link">
          Política de Privacidade
        </a>
      </p>
    </div>
  )
}

function PickMe() {
  const st = useStore()
  const status = useSyncStatus()
  const members = list(st, 'member')
  const family = byId(st, 'family')
  const [name, setName] = useState('')
  const add = (e) => {
    e.preventDefault()
    const m = save('member', { name: name.trim(), color: COLORS[members.length % COLORS.length], emoji: AVATARS[members.length % AVATARS.length] })
    setMe(m.id)
  }
  // O servidor respondeu e não há nada com esse código: provavelmente foi digitado errado.
  const notFound = status === 'online' && !family && members.length === 0
  const waiting = !family && members.length === 0 && !notFound
  const back = () => resetAll()

  return (
    <div className="welcome">
      <h1>Quem é você?</h1>
      <p className="muted">
        Código: <b>{st.family}</b>
        {family && <> · {family.name}</>}
      </p>
      {waiting && (
        <div className="card">
          {status === 'error' ? (
            <p className="late">Não consegui falar com o servidor. Tentando de novo…</p>
          ) : status === 'offline' ? (
            <p className="late">Sem internet. Conecte-se para buscar a família.</p>
          ) : (
            <p>Buscando a família… Se o servidor estava dormindo, isso pode levar até 1 minuto.</p>
          )}
        </div>
      )}
      {notFound && (
        <div className="card">
          <p className="late">Não encontrei nenhuma família com o código {st.family}.</p>
          <p className="muted small">Confira o código em Configurações → Convidar, no aparelho onde a família foi criada.</p>
        </div>
      )}
      {members.length > 0 && <p className="muted">Toque no seu nome:</p>}
      <div className="pick-list">
        {members.map((m) => (
          <button key={m.id} className="pick" onClick={() => setMe(m.id)}>
            <Avatar member={m} size={56} />
            {m.name}
          </button>
        ))}
      </div>
      {family && (
        <form className="card form" onSubmit={add}>
          <Field label="Não está na lista? Digite seu nome">
            <input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="off" />
          </Field>
          <button className="btn primary">Entrar como novo membro</button>
        </form>
      )}
      <button className="btn ghost" onClick={back}>
        Voltar e digitar outro código
      </button>
    </div>
  )
}
