import { useState } from 'react'
import { byId, save, useStore } from '../store.js'
import { Modal, PageHeader } from '../ui.jsx'
import { Icon } from '../icons.jsx'
import { vibrate } from '../toast.jsx'
import { lerMais, LUGARES, TELAS_MAIS } from '../mais.js'
import { NotifBell } from './Notifications.jsx'
import { idInicio } from './Personalizar.jsx'

export const useMais = () => {
  const st = useStore()
  return lerMais(byId(st, idInicio(st.me)))
}

export default function Mais({ paginas, contagem, onBuscar }) {
  const lugar = useMais()
  const [organizando, setOrganizando] = useState(false)
  const em = (l) => TELAS_MAIS.filter((k) => lugar[k] === l)
  const item = (k) => (
    <a key={k} href={'#' + k} style={{ '--cor': `var(--${paginas[k].cor})` }}>
      <span className="mais-ic">
        <Icon name={paginas[k].ic} size={28} stroke={1.9} />
        {contagem[k] > 0 && <b className="badge">{contagem[k]}</b>}
      </span>
      {paginas[k].label}
    </a>
  )
  return (
    <div className="page">
      <PageHeader title="Mais">
        <button type="button" className="faixa-bt" onClick={onBuscar} aria-label="Buscar em tudo">
          <Icon name="lupa" size={24} />
        </button>
        <NotifBell />
      </PageHeader>
      {em('cima').length > 0 && <div className="mais-grade">{em('cima').map(item)}</div>}
      {em('baixo').length > 0 && <div className="card mais-lista">{em('baixo').map(item)}</div>}
      <button type="button" className="link centro" onClick={() => setOrganizando(true)}>
        Organizar esta tela
      </button>
      {organizando && <OrganizarMais paginas={paginas} onClose={() => setOrganizando(false)} />}
    </div>
  )
}

// Cada mudança já vale na hora, em todos os aparelhos da pessoa.
function OrganizarMais({ paginas, onClose }) {
  const st = useStore()
  const id = idInicio(st.me)
  const guardado = byId(st, id)
  const lugar = lerMais(guardado)
  const gravar = (mais) => {
    vibrate()
    save('inicioPref', { ...guardado, id, mais })
  }
  return (
    <Modal title="Organizar a tela Mais" onClose={onClose}>
      <p className="muted">Deixe em cima o que você usa mais e esconda o que não usa. Nada é apagado. Vale só para você.</p>
      <div className="mais-org">
        {TELAS_MAIS.map((k) => (
          <label key={k}>
            <span className="bola" style={{ '--cor': `var(--${paginas[k].cor})` }}>
              <Icon name={paginas[k].ic} size={22} />
            </span>
            <b className="grow">{paginas[k].label}</b>
            <select value={lugar[k]} onChange={(e) => gravar({ ...lugar, [k]: e.target.value })}>
              {Object.entries(LUGARES)
                .filter(([l]) => l !== 'fora' || k !== 'settings')
                .map(([l, nome]) => (
                  <option key={l} value={l}>
                    {nome}
                  </option>
                ))}
            </select>
          </label>
        ))}
      </div>
      <div className="row">
        <button type="button" className="btn ghost" onClick={() => gravar(null)}>
          Voltar ao padrão
        </button>
        <span className="grow" />
        <button type="button" className="btn primary" onClick={onClose}>
          Pronto
        </button>
      </div>
    </Modal>
  )
}
