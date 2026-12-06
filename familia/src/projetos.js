// Projetos: métricas de progresso. Funções puras (sem store nem navegador) para poder testar sozinhas.
// Um projeto (`project`) junta etapas, que são tarefas comuns com `projetoId`: aparecem na agenda,
// têm responsáveis, prazo e pontos. Gastos (`expense`) com `projetoId` contam no orçamento do projeto.
import { addDays, daysUntil, quemGanhaPontos } from './utils.js'

export const EMOJIS_PROJETO = ['🏠', '🛠️', '✈️', '🎉', '📚', '💰', '🚗', '🌱', '🎨', '🏋️', '👶', '🐶', '💍', '🎄', '📦', '⭐']

const DIA_MS = 86400000
const JANELA_RITMO = 21 // dias usados para medir o ritmo

export const etapasDe = (projeto, tarefas) => tarefas.filter((t) => t.projetoId === projeto.id && !t.deleted)
export const gastosDe = (projeto, gastos) => gastos.filter((g) => g.projetoId === projeto.id && !g.deleted && g.kind !== 'in')

/**
 * Tudo o que a tela mostra sobre um projeto.
 * `hoje`: AAAA-MM-DD; `agora`: milissegundos (para medir o ritmo pelas conclusões recentes).
 */
export function metricas(projeto, tarefas = [], gastos = [], { hoje, agora = Date.now() } = {}) {
  const etapas = etapasDe(projeto, tarefas)
  const total = etapas.length
  const feitas = etapas.filter((t) => t.done).length
  const restantes = total - feitas
  const pct = total ? Math.round((feitas / total) * 100) : 0
  const atrasadas = etapas.filter((t) => !t.done && t.due && t.due < hoje)
  const prazo = projeto.prazo || null
  const diasParaPrazo = prazo ? daysUntil(prazo, hoje) : null

  // Ritmo: etapas concluídas por semana, olhando as últimas 3 semanas (ou desde o início do projeto, se for mais novo).
  const inicioMs = Math.max(projeto.createdAt || agora, agora - JANELA_RITMO * DIA_MS)
  const diasObservados = Math.max(7, (agora - inicioMs) / DIA_MS)
  const recentes = etapas.filter((t) => t.done && t.doneAt && t.doneAt >= agora - JANELA_RITMO * DIA_MS).length
  const porSemana = recentes ? (recentes / diasObservados) * 7 : 0
  const previsao = restantes > 0 && porSemana > 0 ? addDays(hoje, Math.ceil((restantes / porSemana) * 7)) : null

  // Situação, da pior para a melhor.
  const concluido = projeto.status === 'concluido' || (total > 0 && restantes === 0)
  let situacao
  if (concluido) situacao = 'pronto'
  else if (projeto.status === 'pausado') situacao = 'pausado'
  else if (!total) situacao = 'vazio'
  else if (prazo && prazo < hoje) situacao = 'atrasado'
  else if (prazo && previsao && previsao > prazo) situacao = 'atencao'
  else if (prazo && !porSemana && diasParaPrazo <= 14) situacao = 'atencao'
  else if (atrasadas.length) situacao = 'atencao'
  else situacao = prazo ? 'no-prazo' : 'andamento'

  // Evolução: etapas concluídas em cada uma das últimas 8 semanas (a última termina hoje).
  const semanas = Array.from({ length: 8 }, (_, k) => {
    const fim = addDays(hoje, -7 * (7 - k))
    const ini = addDays(fim, -6)
    return { ini, fim, n: 0 }
  })
  const fimDoDia = new Date(`${hoje}T23:59:59`).getTime()
  for (const t of etapas) {
    if (!t.done || !t.doneAt) continue
    const k = 7 - Math.floor((fimDoDia - t.doneAt) / (7 * DIA_MS))
    if (k >= 0 && k < 8) semanas[k].n++
  }

  // Quem está fazendo: etapas concluídas por pessoa (os responsáveis; sem responsável, quem concluiu).
  const conta = new Map()
  for (const t of etapas.filter((t) => t.done)) for (const id of quemGanhaPontos(t)) conta.set(id, (conta.get(id) || 0) + 1)
  const porPessoa = [...conta].map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n)

  const gasto = gastosDe(projeto, gastos).reduce((s, g) => s + (Number(g.amount) || 0), 0)
  const orcamento = Number(projeto.orcamento) || 0

  return {
    total,
    feitas,
    restantes,
    pct,
    atrasadas: atrasadas.length,
    prazo,
    diasParaPrazo,
    porSemana: Math.round(porSemana * 10) / 10,
    previsao,
    situacao,
    semanas,
    porPessoa,
    gasto,
    orcamento,
    pctGasto: orcamento ? Math.round((gasto / orcamento) * 100) : null,
  }
}

export const SITUACOES = {
  pronto: { rotulo: 'Concluído', cor: 'ok' },
  'no-prazo': { rotulo: 'No prazo', cor: 'ok' },
  andamento: { rotulo: 'Em andamento', cor: 'neutro' },
  atencao: { rotulo: 'Atenção', cor: 'alerta' },
  atrasado: { rotulo: 'Atrasado', cor: 'perigo' },
  pausado: { rotulo: 'Pausado', cor: 'neutro' },
  vazio: { rotulo: 'Sem etapas', cor: 'neutro' },
}

/** Frase curta explicando a situação (para o cartão do projeto). */
export function resumoDaSituacao(m, fmt) {
  if (m.situacao === 'pronto') return 'Todas as etapas concluídas 🎉'
  if (m.situacao === 'pausado') return 'Projeto pausado'
  if (m.situacao === 'vazio') return 'Adicione as etapas para medir o progresso'
  if (m.situacao === 'atrasado') return `O prazo era ${fmt(m.prazo)} e faltam ${m.restantes} ${m.restantes === 1 ? 'etapa' : 'etapas'}`
  if (m.prazo && m.previsao && m.previsao > m.prazo) return `No ritmo atual termina em ${fmt(m.previsao)}, depois do prazo`
  if (m.prazo && !m.porSemana) return `Prazo em ${m.diasParaPrazo === 0 ? 'hoje' : m.diasParaPrazo === 1 ? '1 dia' : m.diasParaPrazo + ' dias'} e nenhuma etapa concluída nas últimas semanas`
  if (m.atrasadas) return `${m.atrasadas} ${m.atrasadas === 1 ? 'etapa atrasada' : 'etapas atrasadas'}`
  if (m.previsao) return `No ritmo atual termina em ${fmt(m.previsao)}`
  if (m.prazo) return `Prazo em ${m.diasParaPrazo === 0 ? 'hoje' : m.diasParaPrazo === 1 ? '1 dia' : m.diasParaPrazo + ' dias'}`
  return `${m.restantes} ${m.restantes === 1 ? 'etapa falta' : 'etapas faltam'}`
}
