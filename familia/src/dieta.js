// Dieta: um plano com a porção de cada pessoa, no lugar do cardápio livre da tela Refeições.
// O plano inteiro (nomes, porções, receitas e metas) vem de um arquivo .json que a pessoa importa e fica
// só nos dados da família: nada disso é escrito no código. Só funções puras (sem React), usadas pela tela.
//
// Tipos guardados (todos com `para`: quem pode ver, conferido no servidor por privacidade.js):
//   dietaPlano   o plano ativo                      dietaDia    escolhas do dia (café, jantar, fruta)
//   dietaMarca   o que cada pessoa já comeu no dia  dietaPeso   uma pesagem de uma pessoa
import { addDays, parseYmd } from './utils.js'

export const APP_PLANO = 'nosso-lar-dieta'
const ZERO = [0, 0, 0, 0] // kcal, proteína, carbo, gordura
const obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x)
const num = (x) => typeof x === 'number' && Number.isFinite(x)

// ---------- plano: ler o arquivo e achar o ativo ----------
export function ehPlano(texto) {
  try {
    return JSON.parse(texto)?.app === APP_PLANO
  } catch {
    return false
  }
}

/** Confere o arquivo do plano. Devolve { plano } ou { erro } com o motivo em palavras simples. */
export function lerPlano(texto) {
  let p
  try {
    p = JSON.parse(texto)
  } catch {
    return { erro: 'O arquivo está incompleto ou não é um plano de dieta.' }
  }
  if (p?.app !== APP_PLANO) return { erro: 'Esse arquivo não é um plano de dieta do Nosso Lar.' }
  if (p.versao !== 1) return { erro: 'Esse plano foi feito para outra versão do app.' }
  const pessoas = Array.isArray(p.pessoas) ? p.pessoas.filter((x) => obj(x) && x.chave && x.nome) : []
  if (!pessoas.length || pessoas.length > 2) return { erro: 'O plano precisa ter as porções de 1 ou 2 pessoas.' }
  if (!Array.isArray(p.semana) || p.semana.length !== 7) return { erro: 'O plano não tem os 7 dias da semana.' }
  if (!Array.isArray(p.refeicoes) || !p.refeicoes.length || !p.refeicoes.every((r) => r?.id && Array.isArray(r.itens))) return { erro: 'O plano não tem as refeições.' }
  if (!obj(p.alimentos) || !Object.values(p.alimentos).every((v) => Array.isArray(v) && v.length === 4 && v.every(num))) return { erro: 'Faltam os valores dos alimentos no plano.' }
  // Última conferência: calcula uma semana inteira. Um plano mal montado para aqui, e não na tela da família.
  const plano = { ...p, pessoas }
  try {
    const dias = Array.from({ length: 7 }, (_, i) => doDia(plano, addDays('2027-01-03', i), null))
    comprasDaSemana(plano)
    if (!dias.every((d) => d.pessoas.every((x) => x.total[0] > 0))) throw new Error('dia vazio')
  } catch {
    return { erro: 'Não consegui calcular as porções desse plano. Peça um arquivo novo.' }
  }
  return { plano }
}

/** O plano que vale para esta pessoa: o mais recente em que ela está. */
export const planoAtivo = (itens, eu) =>
  itens.filter((i) => i.type === 'dietaPlano' && !i.deleted && Array.isArray(i.para) && i.para.includes(eu)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0] || null

/**
 * O plano do arquivo com as pessoas da família. `quem`: { chave: idDoMembro }.
 * Se as mesmas pessoas já tiveram uma dieta, o grupo é o mesmo e o histórico (marcas e pesos) continua.
 */
export function ligarPlano({ app, versao, pesos, ...plano }, quem, antigos, novoGrupo, planos = []) {
  const para = plano.pessoas.map((x) => quem[x.chave])
  const mesmo = antigos.find((i) => i.grupo && Array.isArray(i.para) && i.para.length === para.length && i.para.every((m, n) => m === para[n]))
  const grupo = mesmo?.grupo || novoGrupo
  const antes = planos.find((i) => i.grupo === grupo && i.corrida) // o plano de corrida continua quando a dieta é trocada
  return { ...plano, id: `dieta-plano-${grupo}`, grupo, para, pessoas: plano.pessoas.map((x) => ({ ...x, membro: quem[x.chave] })), semanaOriginal: plano.semana, ...(antes?.corrida && { corrida: antes.corrida }) }
}

/** O plano sem uma pessoa que saiu do app (null se não sobrar ninguém). */
export function semPessoa(p, membro) {
  const pessoas = p.pessoas.filter((x) => x.membro !== membro)
  return pessoas.length ? { ...p, pessoas, para: p.para.filter((m) => m !== membro) } : null
}

export const idDia = (p, dia) => `dieta-dia-${p.grupo}-${dia}`
export const idMarca = (p, dia, chave) => `dieta-marca-${p.grupo}-${dia}-${chave}`
export const idPeso = (p, dia, chave) => `dieta-peso-${p.grupo}-${dia}-${chave}`

// ---------- contas ----------
export const soma = (...v) => v.reduce((s, x) => s.map((n, i) => n + (x[i] || 0)), ZERO)
const porGramas = (p, alimento, g) => (p.alimentos[alimento] || ZERO).map((x) => (x * g) / 100)

/** Valor de 1 pedaço (ou porção) de uma receita que é feita inteira e dividida. */
export function valorDoPedaco(p, id) {
  const r = p.receitas?.[id]
  if (!r?.pedacos) return ZERO
  return soma(...r.ingredientes.map((i) => (i.f ? porGramas(p, i.f, i.q) : ZERO))).map((x) => x / r.pedacos)
}

const valorDoItem = (p, it, q) => {
  if (!q) return ZERO
  const vezes = num(q) ? q : 1
  if (it.receita) return valorDoPedaco(p, it.receita).map((x) => x * vezes)
  if (it.v) return it.v.map((x) => x * (it.fruta ? 1 : vezes))
  return it.f && num(q) ? porGramas(p, it.f, q * (it.g || 1)) : ZERO
}

/** Valor de uma opção inteira de refeição (ex.: o jantar de lasanha), na porção da primeira pessoa do plano. */
export const valorDaOpcao = (p, refeicao, op) => soma(...refeicao.itens.filter((i) => i.op === op).map((i) => valorDoItem(p, i, i.q?.[p.pessoas[0].chave])))

const fimDeSemana = (dia) => [0, 6].includes(parseYmd(dia).getDay())
export const semanaDe = (dia) => addDays(dia, -parseYmd(dia).getDay()) // domingo
const bool = (x, padrao) => (typeof x === 'boolean' ? x : padrao)

/** O padrão de um dia da semana (0 = domingo): opções de cada refeição e quem tem o extra do treino. */
export function padraoDoDia(p, w) {
  const s = p.semana[w] || {}
  const op = {}
  for (const r of p.refeicoes) if (r.escolha) op[r.id] = r.escolha.opcoes.some(([k]) => k === s.op?.[r.id]) ? s.op[r.id] : r.escolha.opcoes[0][0]
  return { op, treino: Object.fromEntries(p.pessoas.map((x) => [x.chave, !!s.treino?.[x.chave]])) }
}

/**
 * Tudo o que a tela precisa de um dia: refeições com a porção de cada um, valores e o que já foi feito.
 * `escolhas` é o dietaDia (ou null); `marcas` é { chave: dietaMarca }.
 */
export function doDia(p, dia, escolhas, marcas = {}) {
  const base = padraoDoDia(p, parseYmd(dia).getDay())
  const treino = Object.fromEntries(p.pessoas.map(({ chave }) => [chave, bool(marcas[chave]?.treino, base.treino[chave])]))
  const casa = fimDeSemana(dia)
  const frutas = p.frutas?.opcoes || []
  const fruta = frutas.find(([k]) => k === escolhas?.fruta) || frutas[0]
  const algumTreina = Object.values(treino).some(Boolean)
  const refeicoes = p.refeicoes.map((r) => {
    const op = r.escolha ? (r.escolha.opcoes.some(([k]) => k === escolhas?.op?.[r.id]) ? escolhas.op[r.id] : base.op[r.id]) : null
    const itens = r.itens
      .filter((i) => (!i.op || i.op === op) && (i.casa === undefined || i.casa === casa))
      .map((i) => {
        const f = i.fruta && fruta ? { n: fruta[1], v: p.frutas.valor } : null
        const q = Object.fromEntries(p.pessoas.map(({ chave }) => {
          if (r.soTreino && !treino[chave]) return [chave, 0]
          if (f) return [chave, fruta[2]]
          const b = i.q?.[chave]
          return [chave, num(b) ? b + (treino[chave] ? i.mais || 0 : 0) : b || 0]
        }))
        return { ...i, ...f, q, s: i.mais && algumTreina ? i.sTreino || i.s : i.s }
      })
    const valor = Object.fromEntries(p.pessoas.map(({ chave }) => [chave, soma(...itens.map((i) => valorDoItem(p, i, i.q[chave])))]))
    const nota = r.notaOp?.[op]?.[parseYmd(dia).getDay()] || (casa && r.notaCasa) || r.nota || ''
    return { ...r, op, itens, valor, nota }
  })
  const pessoas = p.pessoas.map((x) => {
    const minhas = refeicoes.filter((r) => r.valor[x.chave][0] > 0)
    const feitas = minhas.filter((r) => marcas[x.chave]?.ok?.[r.id])
    const fatias = minhas.map((r) => ({ id: r.id, nome: r.nome, kcal: r.valor[x.chave][0], ok: feitas.includes(r) }))
    return { ...x, treina: treino[x.chave], fatias, total: soma(...minhas.map((r) => r.valor[x.chave])), feito: soma(...feitas.map((r) => r.valor[x.chave])) }
  })
  return { dia, casa, treino, fruta: fruta?.[0], refeicoes, pessoas }
}

/**
 * A refeição para deixar aberta: a próxima que falta. `hora` (só para hoje) evita voltar para uma
 * que passou há mais de 3 horas e ninguém marcou.
 */
export function refeicaoDaVez(d, chaves, hora = null) {
  const faltam = d.refeicoes.filter((r) => d.pessoas.some((x) => chaves.includes(x.chave) && x.fatias.some((f) => f.id === r.id && !f.ok)))
  return ((hora == null ? faltam[0] : faltam.find((r) => !num(r.h) || r.h >= hora - 3)) || faltam.at(-1))?.id || null
}

/** "Café: Carne · Jantar: Lasanha", para o Início. */
export const resumoDoDia = (p, dia, escolhas) =>
  doDia(p, dia, escolhas)
    .refeicoes.filter((r) => r.escolha)
    .map((r) => `${r.nome}: ${r.escolha.opcoes.find(([k]) => k === r.op)[1]}`)
    .join(' · ')

// ---------- quantidades em texto ----------
const br = (x, c = 2) => x.toLocaleString('pt-BR', { maximumFractionDigits: c })
export const dez = (x) => (Math.round(x / 10) * 10).toLocaleString('pt-BR')
export function peso(g) {
  return g >= 1000 ? `${br((Math.round(g / 50) * 50) / 1000)} kg` : `${br(Math.round(g / 10) * 10 || Math.round(g))} g`
}
const quantia = (x, un) => {
  const [um, varios] = Array.isArray(un) ? un : [un, un]
  if (um === 'g') return peso(x)
  if (um === 'ml') return `${Math.round(x / 10) * 10} ml`
  return um ? `${br(x, 1)} ${x === 1 ? um : varios}` : br(x, 1)
}

/** Quanto vai cru para a panela quando todos comem juntos. */
export function naPanela(p, refeicao) {
  return refeicao.itens
    .filter((i) => i.panela)
    .map((i) => {
      const q = p.pessoas.reduce((s, x) => s + (num(i.q[x.chave]) ? i.q[x.chave] : 0), 0) * (i.panela.x || 1)
      return q ? `${i.u === 'g' ? peso(q) : br(q, 1)} ${q === 1 ? i.panela.um || i.panela.t : i.panela.t}` : null
    })
    .filter(Boolean)
}

// ---------- compras da semana, pelo padrão da semana ----------
export function comprasDaSemana(p) {
  const total = {}
  const pedacos = {}
  const por = (k, v) => (total[k] = (total[k] || 0) + v)
  for (let w = 0; w < 7; w++) {
    const { op, treino } = padraoDoDia(p, w)
    for (const r of p.refeicoes) {
      if (r.fora?.includes(w)) continue // comida fora de casa (refeitório)
      const casa = w === 0 || w === 6
      for (const i of r.itens) {
        if ((i.op && i.op !== op[r.id]) || (i.casa !== undefined && i.casa !== casa)) continue
        for (const { chave } of p.pessoas) {
          if (r.soTreino && !treino[chave]) continue
          const b = i.q?.[chave]
          if (!i.fruta && !b) continue
          const q = num(b) ? b + (treino[chave] ? i.mais || 0 : 0) : 1
          if (i.receita) pedacos[i.receita] = (pedacos[i.receita] || 0) + q
          for (const [k, x] of i.c || []) por(k, i.fruta ? x : q * x)
        }
      }
    }
  }
  const receitas = Object.entries(pedacos).map(([id, n]) => {
    const r = p.receitas[id]
    const vezes = Math.ceil(n / r.pedacos)
    for (const i of r.ingredientes) if (i.c) por(i.c[0], (i.c[1] ?? i.q) * vezes)
    return { id, nome: r.nome, vezes, sobra: vezes * r.pedacos - n }
  })
  const grupos = (p.mercado || [])
    .map(([nome, itens]) => ({ nome, itens: itens.filter(([k]) => total[k]).map(([k, n, un]) => ({ k, nome: n, qtd: quantia(total[k], un) })).map((i) => ({ ...i, titulo: `${i.nome} (${i.qtd})` })) }))
    .filter((g) => g.itens.length)
  return { grupos, receitas }
}

// ---------- peso: média da semana contra 4 semanas antes ----------
export function analisarPeso(pessoa, pesagens, hoje, [minimo, maximo] = [1, 2.5]) {
  const l = pesagens.filter((x) => x.pessoa === pessoa.chave && x.kg > 30 && x.kg < 250).sort((a, b) => a.date.localeCompare(b.date))
  const fim = l.at(-1)?.date || hoje
  const media = (de, ate) => {
    const x = l.filter((i) => i.date >= addDays(fim, de) && i.date <= addDays(fim, ate))
    return x.length ? x.reduce((s, i) => s + i.kg, 0) / x.length : null
  }
  const atual = media(-6, 0)
  const antes = media(-31, -25)
  const perda = atual != null && antes != null ? antes - atual : null
  const situacao = !l.length ? 'vazio' : perda == null ? 'cedo' : perda < minimo ? 'devagar' : perda <= maximo ? 'certo' : 'rapido'
  return { lista: l, fim, atual, antes, perda, situacao }
}
