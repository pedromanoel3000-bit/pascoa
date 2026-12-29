// A tela Mais: o que cada pessoa usa muito fica em cima, o resto embaixo, e dá para esconder.
export const TELAS_MAIS = ['tasks', 'budget', 'treino', 'chat', 'mural', 'photos', 'luzes', 'notes', 'contacts', 'projetos', 'wishes', 'locator', 'settings']
const EM_CIMA = ['tasks', 'budget', 'treino', 'chat', 'mural', 'photos']
export const LUGARES = { cima: 'Em cima', baixo: 'Embaixo', fora: 'Escondida' }

/** Onde fica cada tela, a partir das preferências guardadas (`item.mais`). Configurações nunca some. */
export function lerMais(item) {
  const guardado = item?.mais || {}
  return Object.fromEntries(
    TELAS_MAIS.map((k) => {
      const lugar = Object.hasOwn(LUGARES, guardado[k]) ? guardado[k] : EM_CIMA.includes(k) ? 'cima' : 'baixo'
      return [k, k === 'settings' && lugar === 'fora' ? 'baixo' : lugar]
    })
  )
}
