import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store.js'
import { api } from '../auth.js'
import { Field, Modal, PageHeader, useMembers } from '../ui.jsx'
import { Icon } from '../icons.jsx'
import { toast, vibrate } from '../toast.jsx'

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

export default function Luzes() {
  const pedir = usePedir()
  const [d, setD] = useState(null)
  const [erro, setErro] = useState('')
  const [indo, setIndo] = useState(() => new Set()) // luzes esperando resposta
  const [ajustando, setAjustando] = useState(false)
  const ultimo = useRef(0)

  const carregar = async (novo = false) => {
    const n = ++ultimo.current
    setErro('')
    try {
      const r = await pedir('ver', { novo })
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
  const acesas = luzes.filter((l) => l.acesa && l.online)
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
              <h2>{acesas.length === 0 ? 'Tudo apagado' : acesas.length === 1 ? '1 luz acesa' : `${acesas.length} luzes acesas`}</h2>
              <button type="button" className="btn primary big" disabled={!acesas.length || acesas.every((l) => indo.has(l.id))} onClick={() => mudar(acesas, false)}>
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
      {ajustando && d?.pode && <Ajustar d={d} onMudou={setD} onClose={() => setAjustando(false)} />}
    </div>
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
