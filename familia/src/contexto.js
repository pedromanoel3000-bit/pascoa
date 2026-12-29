// O que uma tela conta para a outra sem passar pelo endereço: o dia escolhido na Agenda e
// o texto já digitado em "Anotar" quando a pessoa abre o formulário completo.
export const contexto = { dia: null, rascunho: null }

export function pegarRascunho() {
  const r = contexto.rascunho || {}
  contexto.rascunho = null
  return r
}
