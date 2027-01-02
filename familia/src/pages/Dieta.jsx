import { useEffect, useState } from 'react'
import { byId, getState, list, remove, save, uid, update, useStore } from '../store.js'
import { addDays, fmtDate, joinPt, parseYmd, today, WEEKDAYS, WEEKDAYS_LONG } from '../utils.js'
import { Field, Modal, useMembers } from '../ui.jsx'
import { Icon } from '../icons.jsx'
import { toast, vibrate } from '../toast.jsx'
import { useAuth } from '../auth.js'
import * as D from '../dieta.js'
import { jaNaLista, ModoCozinha, paraCompras } from './Receitas.jsx'
import Meals from './Meals.jsx'
import { TopoComida } from './Comida.jsx'
import { icDaRefeicao } from './Dia.jsx'
import Corrida, { CartaoCorrida } from './Corrida.jsx'
import { corridaDoDia } from '../corrida.js'

// Dieta: aparece no lugar de Refeições para quem tem um plano (ver src/dieta.js). Uma folha só, com uma coluna por pessoa.

export const useDieta = () => {
  const st = useStore()
  return D.planoAtivo(list(st, 'dietaPlano'), st.me)
}

const ABAS = [['hoje', 'Hoje'], ['corrida', 'Corrida'], ['semana', 'Semana'], ['receitas', 'Receitas'], ['peso', 'Peso']]
const semQtd = (t) => t.replace(/\s*\(.*\)\s*$/, '')
const kg = (x) => x.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const dm = (d) => `${d.slice(8)}/${d.slice(5, 7)}`
const paraTodos = (p) => (p.pessoas.length === 1 ? '' : ', para os dois')
const minusculo = (t) => t.charAt(0).toLowerCase() + t.slice(1)

// "Só eu" esconde a coluna da outra pessoa. A escolha vale para o aparelho.
const CHAVE_SO_EU = 'nosso-lar-dieta-so-eu'
const lerSoEu = () => {
  try {
    return localStorage.getItem(CHAVE_SO_EU) === '1'
  } catch {
    return false
  }
}
const guardarSoEu = (v) => {
  try {
    localStorage.setItem(CHAVE_SO_EU, v ? '1' : '0')
  } catch {}
}

// O dia vira sozinho: o app pode ficar aberto de um dia para o outro.
function useAgora() {
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const ver = () => setAgora(new Date())
    const t = setInterval(ver, 60000)
    document.addEventListener('visibilitychange', ver)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', ver)
    }
  }, [])
  return agora
}

export default function Dieta() {
  const p = useDieta()
  const [escolhida, setAba] = useState(() => (location.hash === '#meals/corrida' ? 'corrida' : 'hoje'))
  const [outroDia, setOutroDia] = useState(null) // null = hoje
  const [receita, setReceita] = useState(null)
  const [antigo, setAntigo] = useState(false)
  const [soEu, setSoEu] = useState(lerSoEu)
  const agora = useAgora()
  if (!p) return null
  const aba = escolhida === 'corrida' && !p.corrida ? 'hoje' : escolhida

  if (antigo) {
    return (
      <>
        <div className="page dt-voltar">
          <button type="button" className="btn ghost small" onClick={() => setAntigo(false)}>
            <Icon name="esquerda" size={18} /> Voltar para a dieta
          </button>
        </div>
        <Meals />
      </>
    )
  }

  const hoje = today()
  const dia = outroDia || hoje
  return (
    <div className="page dt">
      <TopoComida aba="meals" />
      <Filtros rotulo="Partes da dieta" opcoes={ABAS.filter(([k]) => k !== 'corrida' || p.corrida)} valor={aba} onEscolher={setAba} />
      {aba === 'hoje' && (
        <Hoje
          p={p}
          dia={dia}
          hoje={hoje}
          soEu={soEu}
          mudarSoEu={() => {
            setSoEu(!soEu)
            guardarSoEu(!soEu)
          }}
          hora={agora.getHours() + agora.getMinutes() / 60}
          irPara={(d) => setOutroDia(d === hoje ? null : d)}
          onReceita={(r) => {
            setReceita(r)
            setAba('receitas')
            window.scrollTo(0, 0)
          }}
        />
      )}
      {aba === 'corrida' && <Corrida p={p} soEu={soEu} />}
      {aba === 'semana' && <Semana p={p} />}
      {aba === 'receitas' && <Receitas p={p} atual={receita} onEscolher={setReceita} onAntigo={() => setAntigo(true)} />}
      {aba === 'peso' && <Peso p={p} hoje={hoje} />}
    </div>
  )
}

// ---------- peças ----------
function Filtros({ rotulo, opcoes, valor, onEscolher }) {
  return (
    <div className="filtros" role="group" aria-label={rotulo}>
      {opcoes.map(([v, nome]) => (
        <button type="button" key={v} className={v === valor ? 'on' : ''} aria-pressed={v === valor} onClick={() => onEscolher(v)}>
          {nome}
        </button>
      ))}
    </div>
  )
}

/** Botão redondo com a letra da pessoa: vazio = falta, cheio = feito. */
export function Marca({ pessoa, membro, ligada, rotulo, onClick }) {
  return (
    <button type="button" className={'marca' + (ligada ? ' on' : '')} style={{ '--av': membro?.color || 'var(--primary)' }} aria-pressed={ligada} aria-label={rotulo} onClick={onClick}>
      {ligada ? <Icon name="check" size={18} stroke={3} /> : pessoa.nome[0].toUpperCase()}
    </button>
  )
}

function Opcoes({ rotulo, opcoes, valor, onEscolher }) {
  return (
    <div className="segmented dt-opcoes" role="group" aria-label={rotulo}>
      {opcoes.map(([v, nome]) => (
        <button type="button" key={v} className={v === valor ? 'on' : ''} aria-pressed={v === valor} onClick={() => onEscolher(v)}>
          {nome}
        </button>
      ))}
    </div>
  )
}

const cor = (st, x) => ({ '--c': byId(st, x.membro)?.color || 'var(--primary)' })

function Chave({ ligada, rotulo, onClick }) {
  return (
    <button type="button" role="switch" aria-checked={ligada} aria-label={rotulo} className="dt-chave" onClick={onClick}>
      <i />
    </button>
  )
}

function Quantidade({ nome, q, un }) {
  const numero = typeof q === 'number'
  return (
    <span className={'dt-qtd' + (q ? '' : ' nada')}>
      <span className="dt-so">{nome}: </span>
      {!q ? 'não' : numero ? <b>{q}</b> : <span className="dt-livre">{q}</span>}
      {!!q && numero && un && <small>{un}</small>}
    </span>
  )
}

// ---------- hoje ----------
function Hoje({ p, dia, hoje, hora, soEu, mudarSoEu, irPara, onReceita }) {
  const st = useStore()
  const [abertas, setAbertas] = useState({}) // o que a pessoa abriu ou fechou na mão
  const marcas = (d) => Object.fromEntries(p.pessoas.map((x) => [x.chave, byId(st, D.idMarca(p, d, x.chave)) || undefined]))
  const ler = (d) => D.doDia(p, d, byId(st, D.idDia(p, d)), marcas(d))
  const D0 = ler(dia)
  const vis = D0.pessoas.filter((x) => !soEu || x.membro === st.me)
  const chaves = vis.map((x) => x.chave)
  const daVez = D.refeicaoDaVez(D0, chaves, dia === hoje ? hora : null)
  const domingo = D.semanaDe(dia)
  const dias = Array.from({ length: 7 }, (_, i) => addDays(domingo, i))
  const w = parseYmd(dia).getDay()

  const marcar = (x, campos) => {
    const id = D.idMarca(p, dia, x.chave)
    const antes = byId(getState(), id) || {}
    save('dietaMarca', { ...antes, id, grupo: p.grupo, para: p.para, date: dia, pessoa: x.chave, memberId: x.membro, ...campos(antes) })
  }
  const comeu = (x, r) => {
    vibrate()
    marcar(x, (m) => ({ ok: { ...m.ok, [r.id]: !m.ok?.[r.id] } }))
  }
  const escolher = (campos) => {
    const id = D.idDia(p, dia)
    const antes = byId(getState(), id) || {}
    save('dietaDia', { ...antes, id, grupo: p.grupo, para: p.para, date: dia, ...campos(antes) })
  }
  const treinos = vis.filter((x) => x.treinos?.[w]).map((x) => `${x.nome}: ${minusculo(x.treinos[w])}.`)
  const nomeTreino = p.treino?.nome || 'Treino'
  const corrida = corridaDoDia(p.corrida, dia)

  return (
    <>
      {dia !== hoje && (
        <div className="dt-dia">
          <h2>{fmtDate(dia, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
          <button type="button" className="link" onClick={() => irPara(hoje)}>
            Voltar para hoje
          </button>
        </div>
      )}

      {D0.refeicoes
        .filter((r) => vis.some((x) => r.valor[x.chave][0] > 0))
        .map((r) => {
          const aberta = abertas[dia + r.id] ?? r.id === daVez
          const panela = D.naPanela(p, r)
          const prato = r.escolha?.opcoes.find(([k]) => k === r.op)[1]
          return (
            <section key={r.id} className="card ref" style={{ '--n': vis.length }}>
              <div className="ref-topo">
                <button type="button" className="ref-abrir" aria-expanded={aberta} onClick={() => setAbertas({ ...abertas, [dia + r.id]: !aberta })}>
                  <span className="bola" style={{ '--cor': 'var(--comida)' }}>
                    <Icon name={icDaRefeicao(r.nome)} size={24} />
                  </span>
                  <span className="grow">
                    <small>{prato ? `${r.nome}, ${r.hora}` : r.hora}</small>
                    <b>{prato || r.nome}</b>
                  </span>
                </button>
                {vis.map((x) => {
                  const f = x.fatias.find((y) => y.id === r.id)
                  return f && <Marca key={x.chave} pessoa={x} membro={byId(st, x.membro)} ligada={f.ok} rotulo={`${x.nome} comeu: ${minusculo(r.nome)}`} onClick={() => comeu(x, r)} />
                })}
              </div>
              {aberta && (
                <div className="ref-corpo">
                  {r.escolha && (
                    <Field label="Prato">
                      <select value={r.op} onChange={(e) => escolher((a) => ({ op: { ...a.op, [r.id]: e.target.value } }))}>
                        {r.escolha.opcoes.map(([k, nome]) => (
                          <option key={k} value={k}>
                            {nome}
                          </option>
                        ))}
                      </select>
                    </Field>
                  )}
                  <div className="ref-itens">
                    <div className="ref-linha ref-nomes" aria-hidden="true">
                      <span />
                      {vis.map((x) => (
                        <span key={x.chave}>{x.nome}</span>
                      ))}
                    </div>
                    {r.itens
                      .filter((i) => vis.some((x) => i.q[x.chave]))
                      .map((i) => (
                        <div key={i.n} className="ref-linha">
                          <span>
                            {i.fruta ? (
                              <select value={D0.fruta} aria-label="Fruta" onChange={(e) => escolher(() => ({ fruta: e.target.value }))}>
                                {p.frutas.opcoes.map(([k, nome]) => (
                                  <option key={k} value={k}>
                                    {nome}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              i.n
                            )}
                            {i.s && <small className="muted">{i.s}</small>}
                          </span>
                          {vis.map((x) => (
                            <Quantidade key={x.chave} nome={x.nome} q={i.q[x.chave]} un={i.u} />
                          ))}
                        </div>
                      ))}
                  </div>
                  {panela.length > 0 && (
                    <p className="dt-panela">
                      <b>Na panela{paraTodos(p)}:</b> {joinPt(panela)}.
                    </p>
                  )}
                  {r.nota && <p className="muted small">{r.nota}</p>}
                  {r.escolha?.receitas && p.receitas?.[r.op] && (
                    <button type="button" className="btn ghost" onClick={() => onReceita(r.op)}>
                      Ver a receita
                    </button>
                  )}
                </div>
              )}
            </section>
          )
        })}

      {corrida && <CartaoCorrida key={dia} p={p} treino={corrida} soEu={soEu} />}

      <section className="card ref">
        <div className="ref-topo">
          <span className="ref-abrir">
            <span className="bola" style={{ '--cor': 'var(--agenda)' }}>
              <Icon name="dumbbell" size={24} />
            </span>
            <span className="grow">
              <b>{nomeTreino}</b>
            </span>
          </span>
          {vis.map((x) => (
            <Marca key={x.chave} pessoa={x} membro={byId(st, x.membro)} ligada={x.treina} rotulo={`${nomeTreino}, ${x.nome}`} onClick={() => marcar(x, () => ({ treino: !x.treina }))} />
          ))}
        </div>
      </section>

      <details className="card dobra">
        <summary>Outro dia</summary>
        <nav className="semana-faixa" aria-label="Escolher o dia">
          {dias.map((d, i) => {
            const feito = ler(d).pessoas.every((x) => !chaves.includes(x.chave) || x.fatias.every((f) => f.ok))
            return (
              <button type="button" key={d} className={d === dia ? 'on' : ''} aria-pressed={d === dia} aria-label={`${WEEKDAYS_LONG[i]}, ${dm(d)}${feito ? ', tudo comido' : ''}`} onClick={() => irPara(d)}>
                <small>{d === hoje ? 'hoje' : WEEKDAYS[i].toLowerCase()}</small>
                <b>{Number(d.slice(8))}</b>
                <i className={feito ? 'tem' : ''} />
              </button>
            )
          })}
        </nav>
        <div className="row">
          <button type="button" className="btn ghost small" onClick={() => irPara(addDays(dia, -7))}>
            <Icon name="esquerda" size={16} /> Semana anterior
          </button>
          <span className="grow" />
          <button type="button" className="btn ghost small" onClick={() => irPara(addDays(dia, 7))}>
            Próxima semana <Icon name="direita" size={16} />
          </button>
        </div>
      </details>

      <details className="card dobra ref" style={{ '--n': vis.length }}>
        <summary>Calorias e nutrientes</summary>
        <div className="ref-itens">
          <div className="ref-linha ref-nomes">
            <span />
            {vis.map((x) => (
              <span key={x.chave}>{x.nome}</span>
            ))}
          </div>
          <div className="ref-linha">
            <span>Falta comer</span>
            {vis.map((x) => (
              <span key={x.chave} className="dt-qtd">
                <b>{D.dez(Math.max(0, x.total[0] - x.feito[0]))}</b>
                <small>kcal</small>
              </span>
            ))}
          </div>
          {[['Total do dia', 0, 'kcal'], ['Proteína', 1, 'g'], ['Carboidrato', 2, 'g'], ['Gordura', 3, 'g']].map(([nome, i, un]) => (
            <div key={nome} className="ref-linha">
              <span>{nome}</span>
              {vis.map((x) => (
                <span key={x.chave} className="dt-qtd">
                  <b>{i ? Math.round(x.total[i]) : D.dez(x.total[i])}</b>
                  <small>{un}</small>
                </span>
              ))}
            </div>
          ))}
        </div>
        {(p.treino?.info || treinos.length > 0) && <p className="muted small">{[p.treino?.info, ...treinos].filter(Boolean).join(' ')}</p>}
      </details>

      {p.pessoas.length > 1 && (
        <label className="card check linha-chave">
          <span className="grow">Mostrar só a minha comida</span>
          <input type="checkbox" role="switch" className="switch" checked={soEu} onChange={mudarSoEu} />
        </label>
      )}
    </>
  )
}

// ---------- semana: o padrão que se repete ----------
function Semana({ p }) {
  const st = useStore()
  const mudar = (w, campos) => {
    const atual = D.padraoDoDia(p, w)
    update(p.id, { semana: p.semana.map((s, i) => (i === w ? { ...atual, ...campos(atual) } : s)) })
  }
  const original = JSON.stringify(p.semana) === JSON.stringify(p.semanaOriginal)
  return (
    <>
      <p className="muted small">O que mudar aqui vale para todas as semanas e refaz a lista de compras. Para trocar só um dia, use Hoje.</p>
      <section className="card dt-folha" style={{ '--n': p.pessoas.length }}>
        <div className="dt-linha dt-nomes">
          <span className="muted small">{p.treino?.nome || 'Treino'}</span>
          {p.pessoas.map((x) => (
            <span key={x.chave} className="dt-eu" style={cor(st, x)}>
              <b>{x.nome}</b>
            </span>
          ))}
        </div>
        {p.semana.map((_, w) => {
          const s = D.padraoDoDia(p, w)
          return (
            <div key={w} className="dt-ref dt-padrao">
              <div className="dt-linha">
                <h3>{WEEKDAYS_LONG[w]}</h3>
                {p.pessoas.map((x) => (
                  <span key={x.chave} className="dt-eu" style={cor(st, x)}>
                    <Chave ligada={s.treino[x.chave]} rotulo={`${p.treino?.nome || 'Treino'} de ${x.nome}, ${WEEKDAYS_LONG[w]}`} onClick={() => mudar(w, (a) => ({ treino: { ...a.treino, [x.chave]: !a.treino[x.chave] } }))} />
                  </span>
                ))}
              </div>
              <div className="row2">
                {p.refeicoes
                  .filter((r) => r.escolha)
                  .map((r) => (
                    <Field key={r.id} label={r.nome}>
                      <select value={s.op[r.id]} aria-label={`${r.nome} de ${WEEKDAYS_LONG[w]}`} onChange={(e) => mudar(w, (a) => ({ op: { ...a.op, [r.id]: e.target.value } }))}>
                        {r.escolha.opcoes.map(([k, nome]) => (
                          <option key={k} value={k}>
                            {nome}
                          </option>
                        ))}
                      </select>
                    </Field>
                  ))}
              </div>
            </div>
          )
        })}
      </section>
      <div className="row">
        {!original && (
          <button
            type="button"
            className="btn ghost small"
            onClick={() => {
              const antes = p.semana
              update(p.id, { semana: p.semanaOriginal })
              toast('Semana original de volta', { label: 'Desfazer', run: () => update(p.id, { semana: antes }) })
            }}
          >
            Voltar à semana original
          </button>
        )}
        <button
          type="button"
          className="btn ghost small"
          onClick={() => {
            if (!confirm(`Desligar a dieta${p.pessoas.length > 1 ? ' dos dois' : ''}? A aba Comer volta a ser o cardápio. Os pesos e o que foi marcado ficam guardados.`)) return
            remove(p.id)
            toast('Dieta desligada', { label: 'Desfazer', run: () => save('dietaPlano', { ...p, deleted: false }) })
          }}
        >
          Desligar a dieta
        </button>
      </div>
    </>
  )
}

// ---------- compras: calcula a semana e manda para a lista da família ----------
export function ComprasDaDieta({ p, onAbrirLista }) {
  const st = useStore()
  const { grupos, receitas } = D.comprasDaSemana(p)
  const naLista = jaNaLista(st)
  const [fora, setFora] = useState(() => new Set())
  const itens = grupos.flatMap((g) => g.itens).map((i) => ({ ...i, ja: naLista(semQtd(i.titulo)) }))
  const ja = Object.fromEntries(itens.map((i) => [i.k, i.ja]))
  const escolhidos = itens.filter((i) => !i.ja && !fora.has(i.k))
  const alternar = (k) => {
    const n = new Set(fora)
    n.has(k) ? n.delete(k) : n.add(k)
    setFora(n)
  }
  const enviar = () => {
    const novos = paraCompras(st, escolhidos.map((i) => i.titulo))
    vibrate()
    toast(`${novos.length} ${novos.length === 1 ? 'item foi' : 'itens foram'} para as compras`, { label: 'Desfazer', run: () => novos.forEach((n) => remove(n.id)) })
  }
  const travessas = receitas.map((r) => `Inclui ${r.vezes === 1 ? '1 travessa' : `${r.vezes} travessas`} de ${r.nome.toLowerCase()}${r.sobra ? `, com ${r.sobra === 1 ? '1 pedaço' : `${r.sobra} pedaços`} para congelar` : ''}.`)
  return (
    <>
      <p className="muted small">{['Uma semana' + paraTodos(p) + '. Desmarque o que já tem em casa.', ...travessas, p.notaCompras].filter(Boolean).join(' ')}</p>
      <div className="dt-mercado">
        {grupos.map((g) => (
          <section key={g.nome} className="card">
            <h3>{g.nome}</h3>
            <ul className="rec-ings">
              {g.itens.map((i) => (
                <li key={i.k}>
                  <label className={ja[i.k] ? 'ja' : ''}>
                    <input type="checkbox" disabled={ja[i.k]} checked={!ja[i.k] && !fora.has(i.k)} onChange={() => alternar(i.k)} />
                    <span className="grow">{i.nome}</span>
                    {ja[i.k] ? <small className="muted">na lista</small> : <b>{i.qtd}</b>}
                  </label>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="dt-enviar">
        {escolhidos.length ? (
          <button type="button" className="btn primary" onClick={enviar}>
            Enviar {escolhidos.length} para a lista
          </button>
        ) : (
          <button type="button" className="btn primary" onClick={onAbrirLista}>
            Abrir a lista de compras
          </button>
        )}
      </div>
    </>
  )
}

// ---------- receitas ----------
function Receitas({ p, atual, onEscolher, onAntigo }) {
  const st = useStore()
  const ids = Object.keys(p.receitas || {})
  const id = p.receitas?.[atual] ? atual : ids[0]
  const r = p.receitas?.[id]
  const [vezes, setVezes] = useState(p.pessoas.length)
  const [cozinhando, setCozinhando] = useState(false)
  if (!r) return null
  const fator = r.pedacos ? 1 : vezes
  const refeicao = p.refeicoes.find((x) => x.escolha?.receitas)
  const valor = refeicao ? D.valorDaOpcao(p, refeicao, id) : null
  const qtd = (i) => (typeof i.q === 'number' ? `${i.q * fator}${i.u ? ' ' + i.u : ''}` : i.q)
  if (cozinhando) return <ModoCozinha receita={{ title: r.nome, steps: r.passos.join('\n'), ingredients: r.ingredientes.map((i) => `${i.n}: ${qtd(i)}`).join('\n'), porcoes: r.pedacos || vezes }} fator={1} porcoes={r.pedacos || vezes} onClose={() => setCozinhando(false)} />
  return (
    <>
      <section className="card dt-receita">
        <Opcoes rotulo="Receita" opcoes={ids.map((k) => [k, p.receitas[k].nome])} valor={id} onEscolher={onEscolher} />
        {valor && (
          <p>
            {r.porcao && `${r.porcao}: `}<b>{D.dez(valor[0])} kcal</b>, {Math.round(valor[1])} g de proteína, {Math.round(valor[2])} g de carboidrato e {Math.round(valor[3])} g de gordura.
          </p>
        )}
        <div className="dt-duas">
          <div>
            <div className="row">
              <h3 className="grow">{r.rende || 'Ingredientes'}</h3>
              {!r.pedacos && p.pessoas.length > 1 && <Opcoes rotulo="Para quantas pessoas" opcoes={[[1, 'Para 1'], [2, 'Para 2']]} valor={vezes} onEscolher={setVezes} />}
            </div>
            <ul className="dt-lista">
              {r.ingredientes.map((i) => (
                <li key={i.n}>
                  <span>{i.n}</span>
                  <b>{qtd(i)}</b>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Preparo</h3>
            <ol className="rec-passos">
              {r.passos.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
            <button type="button" className="btn primary dt-cozinhar" onClick={() => setCozinhando(true)}>
              Cozinhar passo a passo
            </button>
          </div>
        </div>
      </section>
      {p.trocas?.length > 0 && (
        <section className="card">
          <h3>Trocas que mantêm a conta</h3>
          <dl className="dt-trocas">
            {p.trocas.map(([de, por]) => (
              <div key={de}>
                <dt>{de}</dt>
                <dd>{typeof por === 'string' ? por : p.pessoas.map((x) => `${x.nome}: ${por[x.chave]}.`).join(' ')}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {p.frutas?.opcoes?.length > 0 && (
        <section className="card">
          <h3>1 porção de fruta</h3>
          <ul className="dt-lista dt-frutas">
            {p.frutas.opcoes.map(([k, nome, g]) => (
              <li key={k}>
                <span>{nome}</span>
                <b>{g} g</b>
              </li>
            ))}
          </ul>
        </section>
      )}
      {list(st, 'recipe').length + list(st, 'meal').length > 0 && (
        <button type="button" className="btn ghost small dt-centro" onClick={onAntigo}>
          Abrir o cardápio e as receitas da família
        </button>
      )}
    </>
  )
}

// ---------- peso ----------
function Peso({ p, hoje }) {
  const st = useStore()
  const pesagens = list(st, 'dietaPeso').filter((x) => x.grupo === p.grupo)
  const pessoas = [...p.pessoas].sort((a, b) => (b.membro === st.me) - (a.membro === st.me))
  return (
    <>
      <p className="muted small">Pese em jejum, 3 a 4 vezes por semana. O peso oscila de um dia para o outro: o que conta é a média.</p>
      <div className="dt-duas">
        {pessoas.map((x) => (
          <PesoDe key={x.chave} p={p} pessoa={x} pesagens={pesagens} hoje={hoje} />
        ))}
      </div>
      <section className="card">
        <h3>Quando mexer nas quantidades</h3>
        <ul className="dt-regras">
          {[...(p.regras || []), ...p.pessoas.flatMap((x) => (x.regras || []).map((t) => (p.pessoas.length > 1 ? `${x.nome}: ${minusculo(t)}` : t)))].map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <p className="muted small">{[...p.pessoas.filter((x) => x.dados).map((x) => `${x.nome}: ${x.dados}.`), p.rodape].filter(Boolean).join(' ')}</p>
      </section>
    </>
  )
}

function PesoDe({ p, pessoa, pesagens, hoje }) {
  const st = useStore()
  const [valor, setValor] = useState('')
  const [data, setData] = useState(null) // null = hoje
  const [erro, setErro] = useState('')
  const a = D.analisarPeso(pessoa, pesagens, hoje, p.ritmo)
  const conselho = {
    vazio: ['Salve o primeiro peso', 'Com 3 a 4 pesagens por semana, o app calcula a média e avisa se é hora de mexer nas quantidades.'],
    cedo: ['Ainda não dá para comparar', 'A primeira comparação sai depois de 4 semanas de pesagens. Até lá, siga as quantidades de Hoje.'],
    devagar: ['Abaixo do ritmo previsto', 'Confira as porções antes de mexer nas quantidades.'],
    certo: ['No ritmo previsto', 'Siga com as mesmas quantidades.'],
    rapido: ['Rápido demais', 'Vale somar um pouco de comida.'],
    ...p.conselhos,
  }[a.situacao]

  const salvar = (e) => {
    e.preventDefault()
    const n = Math.round(parseFloat(valor.replace(',', '.')) * 10) / 10
    const dia = data || hoje
    if (!(n > 30 && n < 250)) return setErro('Digite o peso em quilos, como 72,6.')
    if (dia > hoje) return setErro('Esse dia ainda não chegou. Escolha hoje ou antes.')
    setErro('')
    setValor('')
    setData(null)
    save('dietaPeso', { id: D.idPeso(p, dia, pessoa.chave), grupo: p.grupo, para: p.para, date: dia, pessoa: pessoa.chave, memberId: pessoa.membro, kg: n })
    vibrate()
    toast(`${pessoa.nome}: ${kg(n)} kg em ${dm(dia)}`)
  }
  const apagar = (x) => {
    remove(x.id)
    toast('Peso apagado', { label: 'Desfazer', run: () => save('dietaPeso', { ...x, deleted: false }) })
  }
  const campo = `dt-kg-${pessoa.chave}`
  return (
    <section className="card dt-peso dt-eu" style={cor(st, pessoa)}>
      <h2>{pessoa.nome}</h2>
      <form onSubmit={salvar} noValidate>
        <Field label="Peso (kg)">
          <input id={campo} inputMode="decimal" autoComplete="off" value={valor} onChange={(e) => setValor(e.target.value)} placeholder={kg(a.lista.at(-1)?.kg || pessoa.pesoInicial || 70)} aria-invalid={!!erro} aria-describedby={erro ? campo + '-erro' : undefined} />
        </Field>
        <Field label="Dia">
          <input type="date" value={data || hoje} max={hoje} onChange={(e) => setData(e.target.value || null)} />
        </Field>
        <button className="btn primary">Salvar</button>
      </form>
      {erro && (
        <p id={campo + '-erro'} className="late small" role="alert">
          {erro}
        </p>
      )}
      <div className="dt-conselho">
        <h3>{conselho[0]}</h3>
        <p>
          {a.perda != null && `${a.perda >= 0 ? 'Perdeu' : 'Ganhou'} ${kg(Math.abs(a.perda))} kg em 4 semanas. `}
          {conselho[1].replace('{leves}', pessoa.leves || 'leves')}
        </p>
      </div>
      <Curva p={p} pessoa={pessoa} lista={a.lista} />
      {a.atual != null && (
        <p className="muted small">
          Média até {dm(a.fim)}: {kg(a.atual)} kg{a.antes != null ? `. Quatro semanas antes: ${kg(a.antes)} kg` : ''}.
        </p>
      )}
      {a.lista.length > 0 && (
        <ul className="dt-lista">
          {a.lista
            .slice(-6)
            .reverse()
            .map((x) => (
              <li key={x.id}>
                <span>{fmtDate(x.date, { day: 'numeric', month: 'long' })}</span>
                <b>{kg(x.kg)} kg</b>
                <button type="button" className="icon-btn small" onClick={() => apagar(x)} aria-label={`Apagar o peso de ${dm(x.date)}`}>
                  <Icon name="x" size={18} />
                </button>
              </li>
            ))}
        </ul>
      )}
    </section>
  )
}

// Os pesos sobre a faixa prevista, do começo ao fim do plano.
function Curva({ p, pessoa, lista }) {
  if (!p.inicio || !p.fim || !pessoa.meta || !pessoa.pesoInicial) return null
  const dias = (d) => Math.round((parseYmd(d) - parseYmd(p.inicio)) / 864e5)
  const pontos = lista.filter((x) => x.date >= p.inicio)
  const [min, max] = pessoa.meta
  const fim = Math.max(dias(p.fim), ...pontos.map((x) => dias(x.date)))
  const alto = Math.max(pessoa.pesoInicial, ...pontos.map((x) => x.kg)) + 1
  const baixo = Math.min(min, ...pontos.map((x) => x.kg)) - 1
  const X = (d) => 40 + (d / fim) * 246
  const Y = (k) => 12 + ((alto - k) / (alto - baixo)) * 116
  const mes = (d) => fmtDate(d, { month: 'short' }).replace('.', '')
  const meio = addDays(p.inicio, Math.round(dias(p.fim) / 2))
  return (
    <svg viewBox="0 0 340 158" className="dt-curva" role="img" aria-label={`Peso de ${pessoa.nome} sobre a faixa prevista: de ${pessoa.pesoInicial} kg para ${min} a ${max} kg até ${fmtDate(p.fim, { month: 'long', year: 'numeric' })}`}>
      <path d={`M${X(0)} ${Y(pessoa.pesoInicial)}L${X(dias(p.fim))} ${Y(max)}V${Y(min)}Z`} className="faixa" />
      <line x1="40" x2="286" y1="134" y2="134" />
      <text x="0" y={Y(pessoa.pesoInicial) + 4}>{pessoa.pesoInicial} kg</text>
      <text x="292" y={Y(max) + 4}>{max} kg</text>
      <text x="292" y={Y(min) + 4}>{min} kg</text>
      <text x="40" y="152">{mes(p.inicio)}</text>
      <text x={X(dias(meio))} y="152" textAnchor="middle">
        {mes(meio)}
      </text>
      <text x="286" y="152" textAnchor="end">
        {mes(p.fim)}
      </text>
      {pontos.length > 1 && <polyline points={pontos.map((x) => `${X(dias(x.date))},${Y(x.kg)}`).join(' ')} />}
      {pontos.map((x) => (
        <circle key={x.id} cx={X(dias(x.date))} cy={Y(x.kg)} r={pontos.length > 12 ? 2.4 : 4} />
      ))}
    </svg>
  )
}

// ---------- importar o plano (Configurações → Restaurar backup) ----------
const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export function ImportarDieta({ texto, onClose }) {
  const st = useStore()
  const { token } = useAuth()
  const membros = useMembers()
  const { plano, erro } = D.lerPlano(texto)
  const [quem, setQuem] = useState(() => Object.fromEntries((plano?.pessoas || []).map((x) => [x.chave, membros.find((m) => semAcento(m.name).split(' ')[0] === semAcento(x.nome).split(' ')[0])?.id || ''])))
  if (erro) {
    return (
      <Modal title="Plano de dieta" onClose={onClose}>
        <p>{erro}</p>
      </Modal>
    )
  }
  const ids = plano.pessoas.map((x) => quem[x.chave])
  const problema = ids.some((i) => !i) ? 'Escolha quem é cada pessoa.' : new Set(ids).size < ids.length ? 'Cada porção precisa ser de uma pessoa diferente.' : !ids.includes(st.me) ? 'Você precisa ser uma das pessoas do plano.' : ''
  const ligar = (e) => {
    e.preventDefault()
    const novo = D.ligarPlano(plano, quem, list(st, 'dietaPeso').concat(list(st, 'dietaMarca'), list(st, 'dietaPlano')), uid(), list(st, 'dietaPlano'))
    save('dietaPlano', novo)
    for (const x of plano.pesos || []) {
      const id = D.idPeso(novo, x.date, x.pessoa)
      if (!byId(getState(), id)) save('dietaPeso', { id, grupo: novo.grupo, para: novo.para, date: x.date, pessoa: x.pessoa, memberId: quem[x.pessoa], kg: x.kg })
    }
    onClose()
    location.hash = 'meals'
    toast('A aba Refeições agora é Dieta')
  }
  return (
    <Modal title="Plano de dieta" onClose={onClose}>
      <form className="form" onSubmit={ligar}>
        <p>
          Este plano tem porções para {joinPt(plano.pessoas.map((x) => x.nome))}. Diga quem é cada um na família.
          {token && ' Só vocês vão ver a dieta e os pesos.'}
        </p>
        {plano.pessoas.map((x) => (
          <Field key={x.chave} label={`Porções de ${x.nome}`}>
            <select value={quem[x.chave]} onChange={(e) => setQuem({ ...quem, [x.chave]: e.target.value })}>
              <option value="">Escolher…</option>
              {membros.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>
        ))}
        <p className="muted small">{problema || 'A aba Refeições vira Dieta para as pessoas do plano. O cardápio e as receitas que já existem continuam guardados.'}</p>
        <button className="btn primary" disabled={!!problema}>
          Usar esta dieta
        </button>
      </form>
    </Modal>
  )
}
