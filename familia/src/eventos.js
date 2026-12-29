// Concluir eventos. Evento que se repete: conclui cada dia separado. Evento único (mesmo de vários dias): conclui de uma vez.
import { update } from './store.js'
import { toast, vibrate } from './toast.jsx'

export const repete = (e) => e.repeat && e.repeat !== 'none'
export const chave = (e, d) => (repete(e) ? d : e.date)
export const feito = (e, d) => (e.concluidos || []).includes(chave(e, d))

export function concluirEvento(e, dias) {
  const antes = e.concluidos || []
  update(e.id, { concluidos: [...new Set([...antes, ...dias.map((d) => chave(e, d))])].sort() })
  vibrate()
  toast(`“${e.title}” concluído`, { label: 'Desfazer', run: () => update(e.id, { concluidos: antes }) })
}
export function reabrirEvento(e, d) {
  update(e.id, { concluidos: (e.concluidos || []).filter((x) => x !== chave(e, d)) })
}
