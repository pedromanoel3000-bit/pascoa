// Plano de corrida: faz parte da dieta (mesmas pessoas, mesma tela). Como o plano de dieta, ele vem de um
// arquivo .json importado pela família e nunca é escrito no código. Só funções puras, usadas pelas telas.
//
// Guardado dentro do dietaPlano, em `corrida`: { nome, fonte, dias, semanas, inicio, quem }
//   dias     dias da semana dos treinos (0 = domingo)     semanas  um texto por treino, ex.: "1x 10'CL | 6x 2'MO 3'CL"
//   inicio   segunda-feira da 1ª semana                   quem     chaves de quem corre
// Quem já correu fica na dietaMarca do dia (`corrida: true`).
import { addDays, joinPt, parseYmd } from './utils.js'

export const APP_CORRIDA = 'nosso-lar-corrida'
export const RITMOS = {
  CL: 'caminhada leve',
  CM: 'caminhada',
  TR: 'trote',
  LE: 'corrida leve',
  MO: 'corrida moderada',
  FO: 'corrida forte',
  MF: 'corrida muito forte',
}
const ANDANDO = ['CL', 'CM']

/** "6x 2'MO 3'CL" → { vezes: 6, passos: [{ n: 2, un: 'min', ritmo: 'MO' }, …] }. Texto que não dá para ler → null. */
export function lerTreino(texto) {
  const partes = String(texto).split('|').map((t) => {
    const m = /^\s*(\d+)x\s+(.+?)\s*$/.exec(t)
    if (!m) return null
    const passos = [...m[2].matchAll(/(\d+(?:[.,]\d+)?)\s*('|km)\s*([A-Z]{2})/gi)].map(([, n, un, r]) => ({ n: Number(n.replace(',', '.')), un: un === "'" ? 'min' : 'km', ritmo: r.toUpperCase() }))
    const sobra = m[2].replace(/(\d+(?:[.,]\d+)?)\s*('|km)\s*([A-Z]{2})/gi, '').trim()
    return passos.length && !sobra && passos.every((p) => RITMOS[p.ritmo]) ? { vezes: Number(m[1]), passos } : null
  })
  return partes.every(Boolean) ? partes : null
}

export function ehCorrida(texto) {
  try {
    return JSON.parse(texto)?.app === APP_CORRIDA
  } catch {
    return false
  }
}

/** Confere o arquivo. Devolve { corrida } ou { erro } em palavras simples. */
export function lerCorrida(texto) {
  let c
  try {
    c = JSON.parse(texto)
  } catch {
    return { erro: 'O arquivo está incompleto ou não é um plano de corrida.' }
  }
  if (c?.app !== APP_CORRIDA) return { erro: 'Esse arquivo não é um plano de corrida do Nosso Lar.' }
  if (c.versao !== 1) return { erro: 'Esse plano foi feito para outra versão do app.' }
  const { nome, fonte, dias, semanas, inicio } = c
  const diasOk = Array.isArray(dias) && dias.length > 0 && new Set(dias).size === dias.length && dias.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)
  const semanasOk = diasOk && Array.isArray(semanas) && semanas.length > 0 && semanas.length <= 52 && semanas.every((s) => Array.isArray(s) && s.length === dias.length && s.every(lerTreino))
  if (!nome || !semanasOk) return { erro: 'Não consegui ler os treinos desse plano. Peça um arquivo novo.' }
  return { corrida: { nome: String(nome), fonte: String(fonte || ''), dias, semanas, inicio: /^\d{4}-\d\d-\d\d$/.test(inicio) ? inicio : null } }
}

export const segundaDe = (dia) => addDays(dia, -((parseYmd(dia).getDay() + 6) % 7))
/** Em que semana do plano este dia cai (1 = primeira; pode passar do fim ou ser 0 ou menos, antes do início). */
export const semanaDoPlano = (c, dia) => Math.round((parseYmd(segundaDe(dia)) - parseYmd(segundaDe(c.inicio))) / 604800000) + 1
/** O início que faz `dia` cair na semana `n`. */
export const inicioPara = (dia, n) => addDays(segundaDe(dia), -7 * (n - 1))

/** Os treinos da semana `n`, na ordem dos dias: [{ dia, semana, partes }]. */
export const treinosDaSemana = (c, n) =>
  (c.semanas[n - 1] || [])
    .map((t, i) => ({ dia: addDays(segundaDe(c.inicio), 7 * (n - 1) + ((c.dias[i] + 6) % 7)), semana: n, partes: lerTreino(t) }))
    .sort((a, b) => a.dia.localeCompare(b.dia))

/** O treino deste dia, ou null se é dia de descanso ou o plano não vale nesta data. */
export const corridaDoDia = (c, dia) => (c ? treinosDaSemana(c, semanaDoPlano(c, dia)).find((t) => t.dia === dia) || null : null)

/** Quem corre, entre as pessoas da dieta. */
export const quemCorre = (p) => p.pessoas.filter((x) => p.corrida?.quem?.includes(x.chave))

const quanto = (p) => `${String(p.n).replace('.', ',')} ${p.un}`
const passo = (p) => `${quanto(p)} de ${RITMOS[p.ritmo]}`

/** Cada linha do treino: ["6 vezes", "2 min de corrida moderada e 3 min de caminhada leve"]. */
export const linhas = (partes) => partes.map((x) => [x.vezes > 1 ? `${x.vezes} vezes` : '', joinPt(x.passos.map(passo))])

/** O treino em poucas palavras: "6 x 2 min correndo". */
export function resumo(partes) {
  const x = partes.find((y) => y.passos.some((p) => p.ritmo !== 'CL')) || partes[0]
  const [a] = x.passos
  return x.vezes > 1 ? `${x.vezes} x ${quanto(a)} ${ANDANDO.includes(a.ritmo) ? 'caminhando' : 'correndo'}` : joinPt(x.passos.map(passo))
}

/** Duração total: "50 min", ou "20 min e 3 km" quando parte é por distância. */
export function total(partes) {
  const soma = (un) => partes.reduce((s, x) => s + x.vezes * x.passos.filter((p) => p.un === un).reduce((t, p) => t + p.n, 0), 0)
  return joinPt(['min', 'km'].filter(soma).map((un) => quanto({ n: soma(un), un })))
}
