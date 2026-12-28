import { useState } from 'react'
import { byId, exportBackup, getState, importBackup, remove, resetAll, save, setMe, syncNow, useStore } from '../store.js'
import { AVATARS, COLORS, resizeImage } from '../utils.js'
import { Avatar, Field, Modal, PageHeader, useMembers } from '../ui.jsx'
import { toast } from '../toast.jsx'
import { aplicarTema, TEMAS, temaAtual } from '../tema.js'
import PushSettings, { ServerWarning } from './PushSettings.jsx'
import { ImportarDieta } from './Dieta.jsx'
import { ehPlano } from '../dieta.js'
import Conta from './Conta.jsx'
import { Icon } from '../icons.jsx'

export default function Settings() {
  const st = useStore()
  const members = useMembers()
  const family = byId(st, 'family')
  const [editing, setEditing] = useState(null)
  const [plano, setPlano] = useState(null) // texto de um plano de dieta escolhido em Restaurar backup
  const [tema, setTema] = useState(temaAtual)
  const [famName, setFamName] = useState(family?.name || '')
  const invite = `${location.origin}/  —  código: ${st.family}`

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
      if (ehPlano(t)) return setPlano(t)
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

      <div className="config-atalhos">
        <a href="#radar" className="more-tile" style={{ '--t': '#8e4ec6' }}>
          <span className="tile-ic">
            <Icon name="spark" size={24} />
          </span>
          Radar
        </a>
        <a href="#locator" className="more-tile" style={{ '--t': '#e5484d' }}>
          <span className="tile-ic">
            <Icon name="locator" size={24} />
          </span>
          Localização
        </a>
      </div>

      <div className="card form">
        <Field label="Nome da família">
          <input value={famName} onChange={(e) => setFamName(e.target.value)} onBlur={() => famName.trim() && famName.trim() !== family?.name && save('family', { ...family, id: 'family', name: famName.trim() })} />
        </Field>
        <Field label="Cor do app (muda para todos da família)">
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
      </div>

      <div className="card">
        <h3>Aparência</h3>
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
      </div>

      <div className="card">
        <h3>Convidar</h3>
        <p className="muted small">Quem abrir o app e digitar este código entra na família. Trate como uma senha.</p>
        <div className="code">{st.family}</div>
        <p className="muted small">{invite}</p>
        <button className="btn primary" onClick={share}>
          Enviar convite
        </button>
      </div>

      <Conta />

      <PushSettings />

      <h3 className="section-title">Membros</h3>
      {members.map((m) => (
        <button key={m.id} className="card event-row" onClick={() => setEditing(m)}>
          <Avatar member={m} />
          <div className="grow">
            <b>{m.name}</b> {m.id === st.me && <span className="muted small">(você)</span>}
            <div className="muted small">{m.birthday ? `🎂 ${m.birthday.split('-').reverse().join('/')}` : ''}</div>
          </div>
          ✏️
        </button>
      ))}
      <button className="btn ghost" onClick={() => setEditing({})}>
        + Adicionar membro (ex.: criança sem celular)
      </button>

      <h3 className="section-title">Aparelho</h3>
      <div className="card stack">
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
      <p className="muted small center">
        {Object.keys(getState().pending).length} alteração(ões) aguardando envio
      </p>
      {editing && <MemberForm initial={editing} onClose={() => setEditing(null)} />}
      {plano && <ImportarDieta texto={plano} onClose={() => setPlano(null)} />}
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
        <Field label="Avatar">
          <div className="emoji-row">
            {AVATARS.map((a) => (
              <button type="button" key={a} className={'emoji' + (m.emoji === a && !m.photo ? ' on' : '')} onClick={() => setM({ ...m, emoji: a, photo: null })}>
                {a}
              </button>
            ))}
            <label className="emoji">
              📷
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
