import { useEffect, useRef, useState } from 'react'
import { byId, getState, save, useStore } from '../store.js'
import { api } from '../auth.js'
import { Field, Modal, PageHeader, useMembers } from '../ui.jsx'
import { Icon } from '../icons.jsx'
import { toast, vibrate } from '../toast.jsx'
import { lerInicio } from '../inicio.js'
import { idInicio } from './Personalizar.jsx'

// Luzes da casa, pelo app Smart Life ou Tuya. Quem fala com a Tuya é o servidor (luzes.js); aqui só ficam os botões.

const MOTIVOS = {
  network: 'Sem conexão com o servidor. Confira a internet e tente de novo.',
  sem_conta: 'Para usar as luzes, entre com a sua conta em Configurações.',
  formato: 'Confira os dois códigos: eles têm só letras e números. Copie e cole sem faltar pedaço.',
  chave: 'A Tuya não reconheceu esses códigos. Copie de novo o Access ID e o Access Secret.',
  central: 'O projeto da Tuya está em outra região. Crie o projeto na mesma região da sua conta do Smart Life.',
  permissao: 'A Tuya não deixou ver os aparelhos. No projeto, confira se o app foi ligado na aba Devices com permissão de controle.',
  servico: 'Falta liberar o serviço “IoT Core” no projeto da Tuya, na aba Service API.',
  vencida: 'O período grátis da Tuya terminou. No site da Tuya, peça a extensão do serviço “IoT Core”.',
  cota: 'O limite grátis da Tuya deste mês acabou. Ele volta no começo do mês que vem.',
  vazia: 'Os códigos funcionam, mas nenhum aparelho apareceu. No projeto da Tuya, ligue o app Smart Life na aba Devices.',
  sem_resposta: 'A Tuya não respondeu. Tente de novo daqui a pouco.',
  so_dono: 'Só o dono da família pode mudar isso.',
  sem_permissao: 'Você não tem permissão para mexer nas luzes.',
  desligada: 'As luzes foram desligadas do app.',
}
const explicar = (e) => MOTIVOS[e.code] || 'Não deu certo agora. Tente de novo daqui a pouco.'

const usePedir = () => {
  const { family } = useStore()
  return (acao, dados) => api(acao, { family, ...dados }, 'POST', '/api/luzes/')
}

// O último estado visto, para a tela já abrir com as luzes enquanto a resposta nova não chega.
let guardado = { family: '', d: null }

/** As luzes da casa. `inicio`: no Início a leitura pode ser de até 2 minutos atrás, para poupar o uso grátis da Tuya. */
function useLuzes({ inicio = false } = {}) {
  const pedir = usePedir()
  const { family } = useStore()
  const [d, porD] = useState(guardado.family === family ? guardado.d : null)
  const [erro, setErro] = useState('')
  const [indo, setIndo] = useState(() => new Set()) // luzes esperando resposta
  const ultimo = useRef(0)
  const setD = (novo) =>
    porD((antes) => {
      const v = typeof novo === 'function' ? novo(antes) : novo
      guardado = { family, d: v }
      return v
    })

  const carregar = async (novo = false) => {
    const n = ++ultimo.current
    setErro('')
    try {
      const r = await pedir('ver', { novo, inicio })
      if (n === ultimo.current) setD(r)
    } catch (e) {
      if (n === ultimo.current) setErro(explicar(e))
    }
  }
  // Ao abrir e ao voltar para o app. Não fica consultando sozinho: a Tuya limita o uso grátis.
  useEffect(() => {
    carregar()
    const voltar = () => document.visibilityState === 'visible' && carregar()
    document.addEventListener('visibilitychange', voltar)
    return () => {
      ultimo.current++
      document.removeEventListener('visibilitychange', voltar)
    }
  }, [])

  const mudar = async (luzes, acesa) => {
    vibrate()
    ultimo.current++ // uma leitura antiga não pode desfazer o que acabou de ser tocado
    const ids = luzes.map((l) => l.id)
    setIndo((s) => new Set([...s, ...ids]))
    try {
      const r = await pedir('mudar', { luzes: ids, acesa })
      // Só as luzes deste toque: outra pode estar a caminho.
      const agora = Object.fromEntries(r.luzes.map((l) => [l.id, l.acesa]))
      setD((a) => ({ ...a, luzes: a.luzes.map((l) => (ids.includes(l.id) ? { ...l, acesa: agora[l.id] ?? l.acesa } : l)) }))
      if (r.falhas.length) toast(r.falhas.length === ids.length ? 'A luz não respondeu. Tente de novo.' : `${r.falhas.length} não ${r.falhas.length === 1 ? 'respondeu' : 'responderam'}`)
      else if (ids.length > 1) toast(acesa ? 'Luzes acesas' : 'Tudo apagado')
    } catch (e) {
      toast(explicar(e))
    }
    setIndo((s) => new Set([...s].filter((x) => !ids.includes(x))))
  }

  const luzes = d?.luzes?.filter((l) => l.usar) || []
  const ligaveis = luzes.filter((l) => l.online)
  const n = ligaveis.filter((l) => l.acesa).length
  return {
    d, setD, erro, carregar, mudar, indo, luzes, n,
    resumo: n === 0 ? 'Tudo apagado' : n === 1 ? '1 luz acesa' : `${n} luzes acesas`,
    // Manda apagar todas, e não só as que parecem acesas: alguém pode ter acendido uma na parede agora há pouco.
    apagarTudo: () => mudar(ligaveis, false),
    apagando: !ligaveis.length || ligaveis.every((l) => indo.has(l.id)),
  }
}

/** Mostrar (ou tirar) as luzes no Início desta pessoa. */
function mostrarNoInicio(sim) {
  const st = getState()
  const id = idInicio(st.me)
  const antes = byId(st, id)
  const pref = lerInicio(antes)
  // Ao entrar, fica em primeiro lugar, logo depois dos quatro blocos.
  const secoes = sim ? ['luzes', ...pref.secoes.filter((s) => s !== 'luzes')] : pref.secoes
  save('inicioPref', { ...antes, id, ...pref, secoes, ocultas: sim ? pref.ocultas.filter((s) => s !== 'luzes') : [...pref.ocultas, 'luzes'] })
}

const NO_WIDGET = 6
/** As luzes no Início: apagar tudo e tocar em cada uma, sem abrir outra tela. */
export function LuzesNoInicio() {
  const { d, erro, mudar, indo, luzes, n, resumo, apagarTudo, apagando } = useLuzes({ inicio: true })
  if (d?.ligada && !d.pode) return null
  if (d && !d.ligada && !d.dono) return null
  return (
    <section className="card luz-w">
      <a href="#luzes" className="luz-w-topo">
        <span className={'bola' + (n ? '' : ' luz-off')} style={{ '--cor': 'var(--comida)' }}>
          <Icon name="luz" size={24} />
        </span>
        <span className="grow">
          <h2>Luzes</h2>
          <small className="muted">{d?.pode ? resumo : erro ? 'Sem resposta agora' : d ? 'Toque para ligar os interruptores' : 'Procurando…'}</small>
        </span>
        <Icon name="direita" size={20} stroke={2.6} />
      </a>
      {erro && <p className="muted small">{erro}</p>}
      {luzes.length > 0 && (
        <>
          <button type="button" className={'btn big ' + (n ? 'primary' : 'ghost')} disabled={apagando} onClick={apagarTudo}>
            Apagar tudo
          </button>
          <div className="luz-w-grade">
            {luzes.slice(0, NO_WIDGET).map((l) => (
              <button type="button" key={l.id} className={l.acesa && l.online ? 'on' : ''} aria-pressed={l.acesa && l.online} disabled={!l.online || indo.has(l.id)} onClick={() => mudar([l], !l.acesa)}>
                <Icon name="luz" size={20} />
                <span>
                  {l.nome}
                  <small>{!l.online ? 'Sem conexão' : l.acesa ? 'Acesa' : 'Apagada'}</small>
                </span>
              </button>
            ))}
          </div>
          {luzes.length > NO_WIDGET && (
            <a href="#luzes" className="link centro">
              Ver as {luzes.length} luzes
            </a>
          )}
        </>
      )}
    </section>
  )
}

export default function Luzes() {
  const { d, setD, erro, carregar, mudar, indo, luzes, n, resumo, apagarTudo, apagando } = useLuzes()
  const [ajustando, setAjustando] = useState(false)
  const [widget, setWidget] = useState(false)
  const st = useStore()
  const noInicio = !lerInicio(byId(st, idInicio(st.me))).ocultas.includes('luzes')
  return (
    <div className="page">
      <PageHeader title="Luzes" />
      {erro && (
        <div className="card">
          <p>{erro}</p>
          <button type="button" className="btn ghost" onClick={() => carregar(true)}>
            Tentar de novo
          </button>
        </div>
      )}
      {!d && !erro && <p className="card vazio">Procurando as luzes…</p>}
      {d && !d.ligada && (d.dono ? <Conectar onPronto={(r) => (setD(r), setAjustando(true))} /> : <p className="card vazio">As luzes ainda não foram ligadas ao app. Quem criou a família pode fazer isso nesta tela.</p>)}
      {d?.ligada && !d.pode && <p className="card vazio">{MOTIVOS.sem_permissao}</p>}
      {d?.pode && (
        <>
          {luzes.length > 0 && (
            <section className="card luz-resumo">
              <h2>{resumo}</h2>
              <button type="button" className={'btn big ' + (n ? 'primary' : 'ghost')} disabled={apagando} onClick={apagarTudo}>
                Apagar tudo
              </button>
            </section>
          )}
          {luzes.length === 0 && <p className="card vazio">Nenhuma luz escolhida ainda.</p>}
          {luzes.map((l) => (
            <label key={l.id} className="card check linha-chave">
              <span className={'bola' + (l.acesa && l.online ? '' : ' luz-off')} style={{ '--cor': 'var(--comida)' }}>
                <Icon name="luz" size={24} />
              </span>
              <span className="grow">
                {l.nome}
                {!l.online && <small className="muted luz-nota">Sem conexão</small>}
              </span>
              <input type="checkbox" role="switch" className="switch" checked={l.acesa && l.online} disabled={!l.online || indo.has(l.id)} onChange={() => mudar([l], !l.acesa)} />
            </label>
          ))}
          <label className="card check linha-chave">
            <span className="grow">Mostrar as luzes no Início</span>
            <input type="checkbox" role="switch" className="switch" checked={noInicio} onChange={() => mostrarNoInicio(!noInicio)} />
          </label>
          {luzes.length > 0 && (
            <button type="button" className="card check linha-chave luz-abrir" onClick={() => setWidget(true)}>
              <span className="grow">Luzes na tela do celular</span>
              <Icon name="direita" size={20} stroke={2.6} />
            </button>
          )}
          <div className="row">
            <button type="button" className="btn ghost" onClick={() => carregar(true)}>
              Atualizar
            </button>
            {d.dono && (
              <button type="button" className="btn ghost" onClick={() => setAjustando(true)}>
                Escolher as luzes
              </button>
            )}
          </div>
        </>
      )}
      {widget && <Widget luzes={luzes} onClose={() => setWidget(false)} />}
      {ajustando && d?.pode && <Ajustar d={d} onMudou={setD} onClose={() => setAjustando(false)} />}
    </div>
  )
}

// O segredo dos links fica só neste aparelho (o servidor guarda apenas o hash), para dar para copiar os outros botões depois.
const chaveLink = (st) => `nosso-lar-luz-link-${st.family}-${st.me}`
const lerLink = (st) => {
  try {
    return localStorage.getItem(chaveLink(st)) || ''
  } catch {
    return ''
  }
}
const guardarLink = (st, v) => {
  try {
    v ? localStorage.setItem(chaveLink(st), v) : localStorage.removeItem(chaveLink(st))
  } catch {
    // sem armazenamento: os links valem enquanto a janela estiver aberta
  }
}
// O endereço "intent" só abre no nosso aplicativo; sem ele instalado, o celular volta para o Nosso Lar em vez da Play Store.
const ligarWidget = (link) =>
  `intent://ligar?u=${encodeURIComponent(link.replace(/\/$/, ''))}#Intent;scheme=nossolar-luzes;package=br.com.nossolar.luzes;S.browser_fallback_url=${encodeURIComponent(location.origin + '/#luzes')};end`

/** Botões das luzes na tela principal: no Android, o nosso widget (widget-android/); no iPhone, o nosso script (widget-iphone/) no app Scripting, ou o app Atalhos. */
function Widget({ luzes, onClose }) {
  const st = useStore()
  const pedir = usePedir()
  const [segredo, setSegredo] = useState(() => lerLink(st))
  const [cel, setCel] = useState(/android/i.test(navigator.userAgent) ? 'android' : 'iphone')
  const [indo, setIndo] = useState(false)
  const link = (qual) => `${location.origin}/api/luz/${segredo}/${qual}`
  const criar = async (cancelar = false) => {
    setIndo(true)
    try {
      const r = await pedir('atalhos', { cancelar })
      guardarLink(st, r.segredo)
      setSegredo(r.segredo || '')
      if (cancelar) toast('O acesso do celular foi cancelado')
    } catch (e) {
      toast(explicar(e))
    }
    setIndo(false)
  }
  const copiar = async (nome, qual) => {
    try {
      await navigator.clipboard.writeText(link(qual))
      toast(`Link copiado: ${nome}`)
    } catch {
      prompt('Copie o link:', link(qual))
    }
  }
  return (
    <Modal title="Luzes na tela do celular" onClose={onClose}>
      <div className="form">
        {!segredo ? (
          <>
            <p>Apague tudo ou mexa em cada luz direto da tela principal do celular, sem abrir o app.</p>
            <p className="muted">Faça isto no próprio celular. Cada pessoa cria o seu. Se você já tinha criado em outro aparelho, o de lá para de funcionar.</p>
            <button type="button" className="btn primary big" disabled={indo} onClick={() => criar()}>
              Começar
            </button>
          </>
        ) : (
          <>
            <div className="segmented" role="group" aria-label="Celular">
              {[['iphone', 'iPhone'], ['android', 'Android']].map(([v, nome]) => (
                <button type="button" key={v} className={cel === v ? 'on' : ''} aria-pressed={cel === v} onClick={() => setCel(v)}>
                  {nome}
                </button>
              ))}
            </div>
            {cel === 'android' ? (
              <>
                <p>Um widget só, com “Apagar tudo” e a lista das luzes. Ele ocupa 2 por 4 espaços e dá para mudar o tamanho.</p>
                <ol className="corrida-passos">
                  <li>
                    Baixe o widget, abra o arquivo e toque em Instalar. O Android vai avisar que ele não veio da Play Store e pedir a sua permissão.
                  </li>
                  <li>
                    Volte aqui e toque em <b>Ligar o widget</b>.
                  </li>
                  <li>
                    No aplicativo que abrir, toque em <b>Colocar na tela principal</b>.
                  </li>
                </ol>
                <a className="btn ghost big" href="/nosso-lar-luzes.apk" download>
                  Baixar o widget
                </a>
                <a className="btn primary big" href={ligarWidget(link(''))}>
                  Ligar o widget
                </a>
              </>
            ) : (
              <>
                <p>Um widget só, com “Apagar tudo” e as suas luzes. No iPhone ele fica deitado: 4 de largura por 2 de altura.</p>
                <ol className="corrida-passos">
                  <li>
                    Instale o app grátis{' '}
                    <a href="https://apps.apple.com/app/id6479691128" target="_blank" rel="noreferrer">
                      Scripting
                    </a>{' '}
                    e abra uma vez.
                  </li>
                  <li>
                    Volte aqui, toque em <b>Levar o widget</b> e confirme a importação.
                  </li>
                  <li>
                    Na tela principal, segure o dedo num espaço vazio e adicione o widget <b>Scripting</b>, no tamanho médio.
                  </li>
                  <li>
                    Segure o dedo no widget, toque em <b>Editar Widget</b> e escolha <b>Luzes do Nosso Lar</b>.
                  </li>
                </ol>
                <a className="btn primary big" href={`scripting://import_scripts?urls=${encodeURIComponent(JSON.stringify([link('iphone.scripting')]))}`}>
                  Levar o widget
                </a>
                <details className="luz-atalhos">
                  <summary>Prefiro o app Atalhos</summary>
                  <ol className="corrida-passos">
                    <li>Copie abaixo o link de um botão.</li>
                    <li>
                      Abra o app <b>Atalhos</b>, toque em <b>+</b> e adicione a ação <b>Obter conteúdo de URL</b>. Cole o link no campo URL.
                    </li>
                    <li>Dê um nome ao atalho, como “Apagar tudo”, e toque em OK. Repita para cada luz que quiser.</li>
                    <li>Na tela principal, segure o dedo num espaço vazio, adicione um widget e escolha Atalhos.</li>
                  </ol>
                  {[{ nome: 'Apagar tudo', curto: 'apagar-tudo' }, ...luzes].map((l) => (
                    <div key={l.curto} className="luz-item">
                      <b className="grow">{l.nome}</b>
                      <button type="button" className="btn ghost" aria-label={`Copiar o link: ${l.nome}`} onClick={() => copiar(l.nome, l.curto)}>
                        Copiar link
                      </button>
                    </div>
                  ))}
                </details>
              </>
            )}
            <p className="muted small">{cel === 'android' ? 'Quem estiver com o seu celular consegue mexer nas luzes pelo widget.' : 'Quem tiver o widget ou um destes links consegue mexer nas luzes. Não compartilhe com ninguém.'} Se perder o celular, abra esta tela em outro aparelho e toque em Começar: o acesso do perdido para na hora.</p>
            <button type="button" className="btn ghost" disabled={indo} onClick={() => confirm('Cancelar? O que está na tela principal do celular para de funcionar.') && criar(true)}>
              Cancelar o acesso deste celular
            </button>
          </>
        )}
      </div>
    </Modal>
  )
}

function Conectar({ onPronto }) {
  const pedir = usePedir()
  const [id, setId] = useState('')
  const [segredo, setSegredo] = useState('')
  const [estado, setEstado] = useState(null) // 'indo' | mensagem
  const enviar = async (e) => {
    e.preventDefault()
    setEstado('indo')
    try {
      onPronto(await pedir('conectar', { id, segredo }))
    } catch (err) {
      setEstado(explicar(err))
    }
  }
  return (
    <>
      <section className="card">
        <h2>Ligar as luzes da casa</h2>
        <p>Serve para interruptores e lâmpadas que já funcionam no app Smart Life ou Tuya. É feito uma vez só, de preferência no computador.</p>
        <ol className="corrida-passos luz-passos">
          <li>
            Crie uma conta grátis em <b>platform.tuya.com</b>.
          </li>
          <li>
            Em <b>Cloud</b>, toque em <b>Create Cloud Project</b>. Em Development Method, escolha <b>Smart Home</b>. Em Data Center, escolha <b>Eastern America</b>.
          </li>
          <li>
            Autorize o serviço <b>IoT Core</b>.
          </li>
          <li>
            Na aba <b>Devices</b>, toque em <b>Link App Account</b> e leia o código QR com o app Smart Life. Se pedir a permissão, escolha a de controlar.
          </li>
          <li>
            Na aba <b>Overview</b>, copie o <b>Access ID</b> e o <b>Access Secret</b> para os campos abaixo.
          </li>
        </ol>
        <p className="muted small">Se a Tuya não aceitar a sua conta no passo 4, crie outro projeto com o Data Center Western America.</p>
      </section>
      <form className="card form" onSubmit={enviar}>
        <Field label="Access ID">
          <input value={id} onChange={(e) => setId(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} required />
        </Field>
        <Field label="Access Secret">
          <input type="password" value={segredo} onChange={(e) => setSegredo(e.target.value)} autoComplete="new-password" required />
        </Field>
        <p className="muted small">Estes códigos controlam os aparelhos da casa. Eles ficam guardados no servidor do app e não aparecem para ninguém, nem para você.</p>
        {estado && estado !== 'indo' && <p role="alert">{estado}</p>}
        <button className="btn primary big" disabled={estado === 'indo'}>
          {estado === 'indo' ? 'Procurando as luzes…' : 'Ligar as luzes'}
        </button>
      </form>
    </>
  )
}

function Ajustar({ d, onMudou, onClose }) {
  const pedir = usePedir()
  const membros = useMembers()
  const { me } = useStore()
  const [itens, setItens] = useState(() => Object.fromEntries(d.luzes.map((l) => [l.id, { nome: l.nome, usar: l.usar }])))
  const [quem, setQuem] = useState(d.quem)
  const [indo, setIndo] = useState(false)
  const outros = membros.filter((m) => m.id !== me)
  const mudar = (id, campos) => setItens({ ...itens, [id]: { ...itens[id], ...campos } })
  const enviar = async (acao, dados) => {
    setIndo(true)
    try {
      onMudou(await pedir(acao, dados))
      onClose()
    } catch (e) {
      toast(explicar(e))
      setIndo(false)
    }
  }
  return (
    <Modal title="Escolher as luzes" onClose={onClose}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          enviar('ajustar', { itens, quem })
        }}
      >
        <p className="muted">Marque só o que é luz. O “Apagar tudo” desliga tudo o que estiver marcado, então deixe de fora tomadas de geladeira, internet e outros aparelhos.</p>
        {d.luzes.map((l) => (
          <div key={l.id} className="luz-item">
            <input type="checkbox" checked={itens[l.id].usar} aria-label={`Usar ${l.original}`} onChange={(e) => mudar(l.id, { usar: e.target.checked })} />
            <input value={itens[l.id].nome} maxLength={40} aria-label={`Nome de ${l.original}`} onChange={(e) => mudar(l.id, { nome: e.target.value })} />
          </div>
        ))}
        {outros.length > 0 && (
          <div className="field">
            <span>Quem mais pode mexer</span>
            {outros.map((m) => (
              <label key={m.id} className="check">
                <input
                  type="checkbox"
                  checked={!quem || quem.includes(m.id)}
                  onChange={(e) => {
                    const atual = quem || outros.map((x) => x.id)
                    const novo = e.target.checked ? [...atual, m.id] : atual.filter((x) => x !== m.id)
                    setQuem(outros.every((x) => novo.includes(x.id)) ? null : novo)
                  }}
                />
                {m.name}
              </label>
            ))}
          </div>
        )}
        <button className="btn primary big" disabled={indo}>
          Salvar
        </button>
        <button type="button" className="btn ghost" disabled={indo} onClick={() => confirm('Desligar as luzes do app? Os códigos da Tuya são apagados daqui. Os interruptores continuam funcionando normalmente.') && enviar('desconectar')}>
          Tirar as luzes do app
        </button>
      </form>
    </Modal>
  )
}
