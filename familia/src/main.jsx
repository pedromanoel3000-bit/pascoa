import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import './temas.css'
import './aconchego.css'
import { aplicarTema } from './tema.js'
import App from './App.jsx'
import { toast } from './toast.jsx'
import { markNotifRead } from './pages/Notifications.jsx'

aplicarTema()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
  // Toque numa notificação com o app já aberto: vai direto para a tela certa.
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'versao-nova') return toast('O app foi atualizado', { label: 'Abrir a nova versão', run: () => location.reload() }, 12000)
    if (e.data?.type !== 'open') return
    if (e.data.nid) markNotifRead(e.data.nid)
    if (e.data.hash) location.hash = e.data.hash
  })
}
