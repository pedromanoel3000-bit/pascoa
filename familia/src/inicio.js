// Personalização do Início: quais atalhos aparecem e quais blocos, em que ordem. Uma escolha por pessoa.

// id → [destino, ícone, nome, cor, grupo]
export const ATALHOS = {
  evento: ['#calendar/new', 'calendar', 'Evento', '#3e63dd', 'Criar'],
  tarefa: ['#tasks/new', 'tasks', 'Tarefa', '#46a758', 'Criar'],
  compras: ['#lists/new', 'list', 'Compras', '#12a594', 'Criar'],
  gasto: ['#budget/new', 'budget', 'Gasto', '#18794e', 'Criar'],
  nota: ['#notes/new', 'notes', 'Nota', '#ad7f00', 'Criar'],
  magia: ['magia', 'mic', 'Falar', '#8e4ec6', 'Criar'],
  mensagem: ['#chat', 'chat', 'Mensagem', '#0090ff', 'Abrir'],
  agenda: ['#calendar', 'calendar', 'Agenda', '#3e63dd', 'Abrir'],
  listas: ['#lists', 'list', 'Listas', '#12a594', 'Abrir'],
  tarefas: ['#tasks', 'tasks', 'Tarefas', '#46a758', 'Abrir'],
  mural: ['#mural', 'pin', 'Mural', '#d6409f', 'Abrir'],
  treino: ['#treino', 'dumbbell', 'Treino', '#e54d2e', 'Abrir'],
  refeicoes: ['#meals', 'meals', 'Comida', '#f76b15', 'Abrir'],
  fotos: ['#photos', 'photos', 'Fotos', '#d6409f', 'Abrir'],
  radar: ['#radar', 'spark', 'Radar', '#8e4ec6', 'Abrir'],
  desejos: ['#wishes', 'wishes', 'Desejos', '#e5484d', 'Abrir'],
  contatos: ['#contacts', 'contacts', 'Contatos', '#8e4ec6', 'Abrir'],
  orcamento: ['#budget', 'budget', 'Contas', '#18794e', 'Abrir'],
  localizacao: ['#locator', 'locator', 'Localização', '#e5484d', 'Abrir'],
  notas: ['#notes', 'notes', 'Notas', '#ad7f00', 'Abrir'],
  familia: ['#settings', 'ajustes', 'Configurações', '#6e6c80', 'Abrir'],
  luzes: ['#luzes', 'luz', 'Luzes', '#ad7f00', 'Abrir'],
  avisos: ['#notifications', 'bell', 'Notificações', '#f76b15', 'Abrir'],
}
export const ATALHOS_PADRAO = ['evento', 'tarefa', 'compras', 'mensagem', 'gasto']
export const MAX_ATALHOS = 10

// O Início é sempre a casa, o dia de hoje e os quatro blocos. Estes são os extras, que vêm desligados.
// id → [nome, o que é]
export const SECOES = {
  luzes: ['Luzes', 'Apagar tudo e acender ou apagar cada luz'],
  tarefas: ['Suas tarefas', 'O que está com você, para marcar como feito'],
  radar: ['Radar', 'O que merece atenção'],
  semana: ['Semana', 'Os próximos 7 dias'],
  contagens: ['Contagens regressivas', 'Quantos dias faltam para aniversários e eventos'],
  compras: ['Compras', 'A lista, com campo para adicionar'],
  mural: ['Mural da família', 'Os recados mais recentes, resumidos'],
  magia: ['Escrever ou falar', 'A barra que entende o que você escreve'],
  atalhos: ['Atalhos rápidos', 'Os botões que você escolher'],
}
export const SECOES_PADRAO = Object.keys(SECOES)
export const VERSAO = 2 // preferências gravadas antes do Início atual não têm versão: delas só valem os atalhos

// Lê o que foi guardado, descartando o que não existe mais e incluindo blocos novos no fim (desligados).
export function lerInicio(item) {
  const atalhos = Array.isArray(item?.atalhos) ? [...new Set(item.atalhos)].filter((a) => ATALHOS[a]).slice(0, MAX_ATALHOS) : ATALHOS_PADRAO
  const atual = item?.v === VERSAO
  const guardadas = atual && Array.isArray(item.secoes) ? [...new Set(item.secoes)].filter((s) => SECOES[s]) : []
  const novas = SECOES_PADRAO.filter((s) => !guardadas.includes(s))
  const ocultas = atual && Array.isArray(item.ocultas) ? [...new Set([...item.ocultas.filter((s) => SECOES[s]), ...(guardadas.length ? novas : [])])] : SECOES_PADRAO
  return { v: VERSAO, atalhos, secoes: [...guardadas, ...novas], ocultas }
}

export const mover = (lista, i, passo) => {
  const j = i + passo
  if (j < 0 || j >= lista.length) return lista
  const nova = [...lista]
  ;[nova[i], nova[j]] = [nova[j], nova[i]]
  return nova
}
