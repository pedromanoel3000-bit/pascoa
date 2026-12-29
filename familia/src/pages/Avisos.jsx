import { useEffect, useState } from 'react'
import { useSyncStatus } from '../store.js'
import { AvisoAssinatura } from './Assinatura.jsx'

// Só aparece quando algo precisa ser dito: sem internet há alguns segundos ou assinatura acabando.
function AvisoSync() {
  const s = useSyncStatus()
  const ruim = s === 'offline' || s === 'error'
  const [demorou, setDemorou] = useState(false)
  useEffect(() => {
    if (!ruim) return setDemorou(false)
    const t = setTimeout(() => setDemorou(true), 8000)
    return () => clearTimeout(t)
  }, [ruim])
  if (!ruim || !demorou) return null
  return (
    <p className="aviso-sync" role="status">
      {s === 'offline' ? 'Sem internet. O que você fizer fica salvo no aparelho.' : 'Sem contato com o servidor. O que você fizer fica salvo no aparelho.'}
    </p>
  )
}

export const Avisos = () => (
  <>
    <AvisoSync />
    <AvisoAssinatura />
  </>
)
