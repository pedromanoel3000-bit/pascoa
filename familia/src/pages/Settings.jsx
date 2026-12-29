import { useState } from 'react'
import { byId, exportBackup, getState, importBackup, remove, resetAll, save, setMe, syncNow, useStore } from '../store.js'
import { AVATARS, COLORS, resizeImage } from '../utils.js'
import { Avatar, Field, Modal, PageHeader, useMembers } from '../ui.jsx'
import { toast } from '../toast.jsx'
import { aplicarTema, TEMAS, temaAtual } from '../tema.js'
import PushSettings, { ServerWarning } from './PushSettings.jsx'
import { ImportarDieta } from './Dieta.jsx'
import { ehPlano } from '../dieta.js'
import { ImportarCorrida } from './Corrida.jsx'
import { ehCorrida } from '../corrida.js'
import Conta from './Conta.jsx'
import Personalizar from './Personalizar.jsx'
import { useAuth } from '../auth.js'
import { Icon } from '../icons.jsx'

function Grupo({ ic, titulo, aberto = false, children }) {
  return (
    <details className="card dobra grupo-config" open={aberto || undefined}>
      <summary>
        <Icon name={ic} /> <b className="grow">{titulo}</b>
      </summary>
      <div className="grupo-corpo">{children}</div>
    </details>
  )
}

export default function Settings() {
  const st = useStore()
  const members = useMembers()
  const family = byId(st, 'family')
  const [editing, setEditing] = useState(null)
  const [plano, setPlano] = useState(null) // texto de um plano de dieta ou de corrida escolhido em Restaurar backup
  const [tema, setTema] = useState(temaAtual)
  const [famName, setFamName] = useState(family?.name || '')
  const [personalizando, setPersonalizando] = useState(false)
  const { billing } = useAuth()
  const contaAberta = !!billing && !['ativa', 'desligada', 'cortesia'].includes(billing.estado) // quem veio de “Ver planos” já encontra os planos
  const pendentes = Object.keys(getState().pending).length

  const share = async () => {
    const text = `Entre na nossa família no Nosso Lar!\nAbra ${location.origin} e use o código ${st.family}`
    if (navigator.share) navigator.share({ title: 'Nosso Lar', text }).catch(() => {})
    else {
      await navigator.clipboard?.writeText(text)
      toast('Convite copiado! Cole no WhatsApp.')
    }
  }
  const download = () => {
    const blob = new Blob([exportBackup()], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `nosso-lar-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
  }
  const upload = (e) => {
    const f = e.target.files[0]
    if (!f) return
    e.target.value = '' // deixa escolher o mesmo arquivo de novo
    f.text().then((t) => {
      if (ehPlano(t) || ehCorrida(t)) return setPlano(t)
      try {
        importBackup(t)
        toast('Backup importado')
      } catch (err) {
        toast('Não foi possível importar: ' + err.message)
      }
    })
  }

  return (
    <div className="page">
      <PageHeader title="Configurações" />
      <ServerWarning />

      <section className="card lista">
        <h2>Família</h2>
      {members.map((m) => (
        <button key={m.id} type="button" className="lanc" onClick={() => setEditing(m)}>
          <Avatar member={m} size={44} />
          <div className="grow">
            <b>{m.name}</b>
            {(m.id === st.me || m.birthday) && <div className="muted small">{m.id === st.me ? 'Você' : `Aniversário ${m.birthday.split('-').reverse().slice(0, 2).join('/')}`}</div>}
          </div>
          <Icon name="editar" size={20} />
        </button>
      ))}
      <button className="btn ghost" onClick={() => setEditing({})}>
        <Icon name="plus" size={18} /> Adicionar pessoa
      </button>
      </section>

      <div className="grupos">
        <Grupo ic="enviar" titulo="Convidar alguém">
          <p className="muted small">Quem abrir o app e digitar este código entra na família. Trate como uma senha.</p>
        <div className="code">{st.family}</div>
        <button className="btn primary" onClick={share}>
          Enviar convite
        </button>
        </Grupo>
        <button type="button" className="card grupo-link" onClick={() => setPersonalizando(true)}>
          <Icon name="home" /> <b className="grow">Personalizar o Início</b> <Icon name="direita" size={18} />
        </button>
        <a href="#more" className="card grupo-link">
          <Icon name="mais" /> <b className="grow">Organizar a tela Mais</b> <Icon name="direita" size={18} />
        </a>
        <Grupo ic="bell" titulo="Notificações">
          <PushSettings />
        </Grupo>
        <a href="#radar" className="card grupo-link">
          <Icon name="spark" /> <b className="grow">Radar</b> <Icon name="direita" size={18} />
        </a>
        <Grupo ic="photos" titulo="Aparência">
          <p className="muted small">Vale só para este aparelho.</p>
        <div className="temas">
          {TEMAS.map((t) => (
            <button type="button" key={t.id} className={'tema-op' + (tema === t.id ? ' on' : '')} aria-pressed={tema === t.id} onClick={() => setTema(aplicarTema(t.id))}>
              <span className="tema-amostra">
                {t.cores.map((c, i) => (
                  <i key={i} style={{ background: c }} />
                ))}
              </span>
              <b>{t.nome}</b>
              <small>{t.desc}</small>
            </button>
          ))}
        </div>
          {tema === 'classico' && (
        <Field label="Cor (muda para todos da família)">
          <div className="emoji-row">
            {COLORS.map((c) => (
              <button
                type="button"
                key={c}
                className={'swatch' + ((family?.color || COLORS[0]) === c ? ' on' : '')}
                style={{ background: c }}
                onClick={() => save('family', { ...family, id: 'family', color: c })}
                aria-label={'Cor ' + c}
              />
            ))}
          </div>
        </Field>
          )}
        </Grupo>
        <Grupo ic="cadeado" titulo="Conta e segurança" aberto={contaAberta}>
          <Conta />
        </Grupo>
        <Grupo ic="ajustes" titulo="Família e aparelho">
        <Field label="Nome da família">
          <input value={famName} onChange={(e) => setFamName(e.target.value)} onBlur={() => famName.trim() && famName.trim() !== family?.name && save('family', { ...family, id: 'family', name: famName.trim() })} />
        </Field>
        <div className="stack">
        <button className="btn ghost" onClick={() => setMe(null)}>
          Trocar de usuário neste aparelho
        </button>
        <button className="btn ghost" onClick={syncNow}>
          Sincronizar agora
        </button>
        <button className="btn ghost" onClick={download}>
          Baixar backup (.json)
        </button>
        <label className="btn ghost">
          Restaurar backup
          <input type="file" accept=".json,application/json" hidden onChange={upload} />
        </label>
        <button
          className="btn danger"
          onClick={() => {
            if (confirm('Sair da família neste aparelho? Os dados continuam no servidor para os outros membros.')) resetAll()
          }}
        >
          Sair da família neste aparelho
        </button>
        </div>
        {pendentes > 0 && <p className="muted small center">{pendentes === 1 ? '1 mudança esperando internet' : `${pendentes} mudanças esperando internet`}</p>}
        </Grupo>
      </div>
      {personalizando && <Personalizar onClose={() => setPersonalizando(false)} />}
      {editing && <MemberForm initial={editing} onClose={() => setEditing(null)} />}
      {plano && (ehCorrida(plano) ? <ImportarCorrida texto={plano} onClose={() => setPlano(null)} /> : <ImportarDieta texto={plano} onClose={() => setPlano(null)} />)}
    </div>
  )
}

function MemberForm({ initial, onClose }) {
  const st = useStore()
  const [m, setM] = useState({ name: '', color: COLORS[1], emoji: AVATARS[2], birthday: '', phone: '', ...initial })
  const set = (k) => (e) => setM({ ...m, [k]: e.target.value })
  const photo = async (e) => {
    const f = e.target.files[0]
    if (f) setM({ ...m, photo: await resizeImage(f, 256) })
  }
  return (
    <Modal title={m.id ? m.name : 'Novo membro'} onClose={onClose}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          save('member', m)
          onClose()
        }}
      >
        <div className="center">
          <Avatar member={m} size={72} />
        </div>
        <Field label="Nome">
          <input value={m.name} onChange={set('name')} required autoFocus />
        </Field>
        <Field label="Cor">
          <div className="emoji-row">
            {COLORS.map((c) => (
              <button type="button" key={c} className={'swatch' + (m.color === c ? ' on' : '')} style={{ background: c }} onClick={() => setM({ ...m, color: c })} aria-label={c} />
            ))}
          </div>
        </Field>
        <Field label="Rosto (aparece na janela da casa)">
          <div className="emoji-row">
            {AVATARS.map((a) => (
              <button type="button" key={a} className={'emoji' + (m.emoji === a && !m.photo ? ' on' : '')} onClick={() => setM({ ...m, emoji: a, photo: null })}>
                {a}
              </button>
            ))}
            <label className="emoji">
              <Icon name="photos" size={22} />
              <input type="file" accept="image/*" hidden onChange={photo} />
            </label>
          </div>
        </Field>
        <div className="row2">
          <Field label="Aniversário">
            <input type="date" value={m.birthday} onChange={set('birthday')} />
          </Field>
          <Field label="Telefone">
            <input type="tel" value={m.phone} onChange={set('phone')} />
          </Field>
        </div>
        <div className="row">
          {m.id && m.id !== st.me && (
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                if (confirm(`Remover ${m.name} da família?`)) {
                  remove(m.id)
                  onClose()
                }
              }}
            >
              Remover
            </button>
          )}
          <span className="grow" />
          <button className="btn primary">Salvar</button>
        </div>
      </form>
    </Modal>
  )
}
