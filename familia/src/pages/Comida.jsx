import { PageHeader } from '../ui.jsx'

/** Topo de Comida: a mesma faixa e as duas abas para o cardápio (ou dieta) e as listas. */
export function TopoComida({ aba, children }) {
  return (
    <>
      <PageHeader title="Comida" ic="meals">
        {children}
      </PageHeader>
      <nav className="segmented abas-comida" aria-label="Partes de Comida">
        {[['meals', 'Comer'], ['lists', 'Comprar']].map(([k, nome]) => (
          <a key={k} href={'#' + k} className={k === aba ? 'on' : ''} aria-current={k === aba ? 'page' : undefined}>
            {nome}
          </a>
        ))}
      </nav>
    </>
  )
}
