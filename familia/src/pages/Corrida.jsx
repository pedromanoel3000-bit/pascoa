import { useState } from 'react'
import { byId, getState, save, update, useStore } from '../store.js'
import { addDays, fmtDate, joinPt, today } from '../utils.js'
import { Field, Modal } from '../ui.jsx'
import { Icon } from '../icons.jsx'
import { toast, vibrate } from '../toast.jsx'
import * as C from '../corrida.js'
import * as D from '../dieta.js'
import { Marca, useDieta } from './Dieta.jsx'

// Plano de corrida, dentro da dieta (ver src/corrida.js).

/** Marca (ou desmarca) a corrida deste dia para estas pessoas. */
export function marcarCorrida(p, dia, pessoas, ok) {
  vibrate()
  for (const x of pessoas) {
    const id = D.idMarca(p, dia, x.chave)
    save('dietaMarca', { ...byId(getState(), id), id, grupo: p.grupo, para: p.para, date: dia, pessoa: x.chave, memberId: x.membro, corrida: ok })
  }
}
export const correu = (st, p, dia, x) => !!byId(st, D.idMarca(p, dia, x.chave))?.corrida

/** Um treino: título, quem já correu e, aberto, o passo a passo. */
export function CartaoCorrida({ p, treino, comData, comecaAberto, soEu }) {
  const st = useStore()
  const [aberto, setAberto] = useState(comecaAberto)
  const quem = C.quemCorre(p).filter((x) => !soEu || x.membro === st.me)
  if (!quem.length) return null
  const quando = comData ? (treino.dia === today() ? 'Hoje' : fmtDate(treino.dia, { weekday: 'long', day: 'numeric', month: 'short' }).replace(/\.$/, '')) : `Corrida, semana ${treino.semana}`
  const duracao = C.total(treino.partes)
  return (
    <section className="card ref">
      <div className="ref-topo">
        <button type="button" className="ref-abrir" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
          <span className="bola" style={{ '--cor': 'var(--azul)' }}>
            <Icon name="corrida" size={24} />
          </span>
          <span className="grow">
            <small className="corrida-quando">{quando}</small>
            <b>{C.resumo(treino.partes)}</b>
          </span>
        </button>
        {quem.map((x) => {
          const ok = correu(st, p, treino.dia, x)
          return <Marca key={x.chave} pessoa={x} membro={byId(st, x.membro)} ligada={ok} rotulo={`${x.nome} correu: ${quando.toLowerCase()}`} onClick={() => marcarCorrida(p, treino.dia, [x], !ok)} />
        })}
      </div>
      {aberto && (
        <div className="ref-corpo">
          <ol className="corrida-passos">
            {C.linhas(treino.partes).map(([vezes, texto], i) => (
              <li key={i}>
                {vezes && <b>{vezes}: </b>}
                {texto}
              </li>
            ))}
          </ol>
          <p className="muted">Total: {duracao}</p>
        </div>
      )}
    </section>
  )
}

export default function Corrida({ p, soEu }) {
  const c = p.corrida
  const fim = c.semanas.length
  const atual = C.semanaDoPlano(c, today())
  const [n, setN] = useState(Math.min(fim, Math.max(1, atual)))
  const treinos = C.treinosDaSemana(c, n)
  const st = useStore()
  const quem = C.quemCorre(p)
  const alterar = (campos) => update(p.id, { corrida: { ...c, ...campos } })
  const daVez = treinos.find((t) => t.dia >= today() && !quem.every((x) => correu(st, p, t.dia, x)))
  const mudarSemana = (v) => {
    alterar({ inicio: C.inicioPara(today(), v) })
    setN(v)
    toast(`Vocês estão na semana ${v}`)
  }
  return (
    <>
      <div className="cal-nav">
        <button type="button" className="icon-btn" disabled={n <= 1} onClick={() => setN(n - 1)} aria-label="Semana anterior">
          <Icon name="esquerda" />
        </button>
        <h2>
          Semana {n} de {fim}
          <small className="corrida-esta">{n === atual ? 'esta semana' : `${fmtDate(C.segundaDe(treinos[0].dia), { day: 'numeric', month: 'short' }).replace(/\.$/, '')} a ${fmtDate(addDays(C.segundaDe(treinos[0].dia), 6), { day: 'numeric', month: 'short' }).replace(/\.$/, '')}`}</small>
        </h2>
        <button type="button" className="icon-btn" disabled={n >= fim} onClick={() => setN(n + 1)} aria-label="Próxima semana">
          <Icon name="direita" />
        </button>
      </div>
      {atual > fim && <p className="card">Vocês terminaram o plano. Para recomeçar, escolha a semana em “Mudar o plano”.</p>}
      {treinos.map((t) => (
        <CartaoCorrida key={t.dia + n} p={p} treino={t} comData comecaAberto={t === daVez} soEu={soEu} />
      ))}
      <details className="card dobra">
        <summary>Mudar o plano</summary>
        <div className="form">
          <Field label="Em que semana vocês estão?">
            <select value={atual >= 1 && atual <= fim ? atual : ''} onChange={(e) => mudarSemana(Number(e.target.value))}>
              {(atual < 1 || atual > fim) && <option value="">Escolher…</option>}
              {c.semanas.map((_, i) => (
                <option key={i} value={i + 1}>
                  Semana {i + 1}
                </option>
              ))}
            </select>
          </Field>
          {p.pessoas.length > 1 && <QuemCorre pessoas={p.pessoas} quem={c.quem} onMudar={(q) => q.length && alterar({ quem: q })} />}
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              if (!confirm('Tirar o plano de corrida? O que já foi marcado fica guardado.')) return
              update(p.id, { corrida: null })
              toast('Plano de corrida retirado', { label: 'Desfazer', run: () => update(p.id, { corrida: c }) })
            }}
          >
            Tirar o plano de corrida
          </button>
          <p className="muted small">{[c.nome, c.fonte].filter(Boolean).join('. ')}.</p>
        </div>
      </details>
    </>
  )
}

function QuemCorre({ pessoas, quem, onMudar }) {
  return (
    <div className="field">
      <span>Quem corre</span>
      {pessoas.map((x) => (
        <label key={x.chave} className="check">
          <input type="checkbox" checked={quem.includes(x.chave)} onChange={() => onMudar(quem.includes(x.chave) ? quem.filter((k) => k !== x.chave) : [...quem, x.chave])} />
          {x.nome}
        </label>
      ))}
    </div>
  )
}

/** Configurações → Restaurar backup, com um arquivo de plano de corrida. */
export function ImportarCorrida({ texto, onClose }) {
  const p = useDieta()
  const { corrida, erro } = C.lerCorrida(texto)
  const [semana, setSemana] = useState(() => (corrida?.inicio ? Math.min(corrida.semanas.length, Math.max(1, C.semanaDoPlano(corrida, today()))) : 1))
  const [quem, setQuem] = useState(() => p?.pessoas.map((x) => x.chave) || [])
  const motivo = erro || (!p && 'A corrida entra no plano de dieta, e você ainda não tem um. Importe primeiro o arquivo da dieta, aqui mesmo, e depois este.')
  if (motivo) {
    return (
      <Modal title="Plano de corrida" onClose={onClose}>
        <p>{motivo}</p>
      </Modal>
    )
  }
  const usar = (e) => {
    e.preventDefault()
    update(p.id, { corrida: { ...corrida, inicio: C.inicioPara(today(), semana), quem } })
    onClose()
    location.hash = 'meals/corrida'
    toast('Plano de corrida na dieta')
  }
  return (
    <Modal title="Plano de corrida" onClose={onClose}>
      <form className="form" onSubmit={usar}>
        <p>
          <b>{corrida.nome}</b>, com corrida {joinPt(C.treinosDaSemana({ ...corrida, inicio: '2026-12-14' }, 1).map((t) => fmtDate(t.dia, { weekday: 'long' }).replace('-feira', '')))}.{p.corrida && ' Entra no lugar do plano de corrida atual.'}
        </p>
        <Field label="Em que semana vocês estão?">
          <select value={semana} onChange={(e) => setSemana(Number(e.target.value))}>
            {corrida.semanas.map((_, i) => (
              <option key={i} value={i + 1}>
                Semana {i + 1}
              </option>
            ))}
          </select>
        </Field>
        {p.pessoas.length > 1 && <QuemCorre pessoas={p.pessoas} quem={quem} onMudar={setQuem} />}
        <button className="btn primary big" disabled={!quem.length}>
          Usar este plano
        </button>
      </form>
    </Modal>
  )
}
