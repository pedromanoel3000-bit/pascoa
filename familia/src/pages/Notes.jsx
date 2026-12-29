import { useState } from 'react'
import { list, remove, save, useStore } from '../store.js'
import { Empty, Field, Modal, Novo, PageHeader, useNewIntent } from '../ui.jsx'
import { Icon } from '../icons.jsx'
import { toast } from '../toast.jsx'
import { baixarFoto, Foto, novoArquivo } from '../fotos.jsx'

// Notas e documentos importantes: senha do Wi-Fi, plano de saúde, documentos escaneados…
export default function Notes() {
  const st = useStore()
  const [editing, setEditing] = useState(null)
  useNewIntent(() => setEditing({}))
  const notes = list(st, 'note').sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updatedAt - a.updatedAt)
  return (
    <div className="page">
      <PageHeader title="Notas">
        <Novo onClick={() => setEditing({})}>Nota</Novo>
      </PageHeader>
      {notes.length === 0 && <Empty icon="📝" text="Senha do Wi-Fi, carteirinha do plano de saúde, documentos das crianças…" />}
      <div className="notes-grid">
        {notes.map((n) => (
          <button key={n.id} className="card note" onClick={() => setEditing(n)}>
            <b>
              <span className="grow">{n.title}</span>
              {n.pinned && <Icon name="pin" size={18} />}
            </b>
            {n.arquivo ? (
              n.arquivoTipo === 'image' ? (
                <Foto id={n.mini || n.arquivo} />
              ) : (
                <span className="anexo"><Icon name="clipe" size={18} /> {n.arquivoNome}</span>
              )
            ) : (
              n.file && (n.file.startsWith('data:image') ? <img src={n.file} alt="" /> : <span className="anexo"><Icon name="clipe" size={18} /> {n.fileName}</span>)
            )}
            {n.body && <p>{n.body}</p>}
          </button>
        ))}
      </div>
      {editing && <NoteForm initial={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function NoteForm({ initial, onClose }) {
  const [n, setN] = useState({ title: '', body: '', pinned: false, ...initial })
  const [enviando, setEnviando] = useState(false)
  const attach = async (e) => {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    setEnviando(true)
    try {
      setN({ ...n, ...(await novoArquivo(f)), file: null, fileName: null })
    } catch (err) {
      toast(err.message)
    }
    setEnviando(false)
  }
  const temAnexo = !!(n.arquivo || n.file)
  return (
    <Modal title={n.id ? 'Editar nota' : 'Nova nota'} onClose={onClose}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          save('note', n)
          onClose()
        }}
      >
        <Field label="Título">
          <input value={n.title} onChange={(e) => setN({ ...n, title: e.target.value })} required autoFocus />
        </Field>
        <Field label="Texto">
          <textarea value={n.body} onChange={(e) => setN({ ...n, body: e.target.value })} rows={6} />
        </Field>
        <div className="row">
          <label className="btn ghost">
            <Icon name="clipe" size={18} /> {enviando ? 'Preparando…' : temAnexo ? 'Trocar anexo' : 'Anexar arquivo'}
            <input type="file" hidden onChange={attach} disabled={enviando} />
          </label>
          {n.arquivo ? (
            <button type="button" className="btn ghost" onClick={() => baixarFoto(n.arquivo, n.arquivoNome || 'anexo').catch((e) => toast(e.message))}>
              Abrir {n.arquivoNome}
            </button>
          ) : (
            n.file && (
              <a className="btn ghost" href={n.file} download={n.fileName}>
                Abrir {n.fileName}
              </a>
            )
          )}
        </div>
        <label className="check">
          <input type="checkbox" checked={n.pinned} onChange={(e) => setN({ ...n, pinned: e.target.checked })} /> Fixar no topo
        </label>
        <div className="row">
          {n.id && (
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                remove(n.id)
                onClose()
              }}
            >
              Apagar
            </button>
          )}
          <span className="grow" />
          <button className="btn primary">Salvar</button>
        </div>
      </form>
    </Modal>
  )
}
