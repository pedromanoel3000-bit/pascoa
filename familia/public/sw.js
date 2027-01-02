// Roda em segundo plano: abre o app na hora (com o que já está no aparelho) e mostra as notificações.
const CACHE = 'nosso-lar-v5'
const FONTES = 'nosso-lar-fontes'
const EXTRAS = ['/icon.svg', '/icon-192.png', '/manifest.webmanifest']
const ehHtml = (res) => (res.headers.get('content-type') || '').includes('text/html')

/**
 * Busca a página no servidor e guarda junto com os arquivos dela. A página só é trocada quando tudo chegou,
 * para nunca ficar uma página nova sem os arquivos. Devolve true se havia outra versão guardada.
 */
async function atualizar() {
  const res = await fetch('/', { cache: 'no-cache' })
  if (!res.ok || !ehHtml(res)) throw new Error('servidor fora do ar')
  const html = await res.clone().text()
  const c = await caches.open(CACHE)
  const antes = await c.match('/').then((r) => r && r.text())
  if (antes === html) return false
  const arquivos = [...new Set(html.match(/\/assets\/[\w.-]+/g) || [])]
  // Página sem os arquivos do app (aviso de manutenção da hospedagem, por exemplo): fica a que já temos.
  if (!arquivos.length) throw new Error('não é a página do app')
  await Promise.all(
    arquivos.map(async (a) => {
      if (await c.match(a)) return
      const r = await fetch(a)
      if (!r.ok || ehHtml(r)) throw new Error('arquivo da versão nova ainda não chegou')
      await c.put(a, r)
    })
  )
  await c.put('/', res)
  for (const k of await c.keys()) {
    const p = new URL(k.url).pathname
    if (p.startsWith('/assets/') && !arquivos.includes(p)) await c.delete(k)
  }
  return antes !== undefined
}

async function atualizarEAvisar() {
  try {
    if (!(await atualizar())) return
    for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ type: 'versao-nova' })
  } catch {
    // sem internet ou servidor fora do ar: segue com a versão guardada
  }
}

async function guardar(cache, req, res) {
  await (await caches.open(cache)).put(req, res)
}

self.addEventListener('install', (e) => {
  e.waitUntil(Promise.all([atualizar(), caches.open(CACHE).then((c) => c.addAll(EXTRAS))]))
  self.skipWaiting()
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== FONTES).map((k) => caches.delete(k)))))
  self.clients.claim()
})
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  // Letras: as do aparelho primeiro; a lista delas se renova em segundo plano.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.match(req).then((guardada) => {
        if (guardada && url.hostname === 'fonts.gstatic.com') return guardada
        const nova = fetch(req).then((res) => {
          if (res.ok || res.type === 'opaque') e.waitUntil(guardar(FONTES, req, res.clone()))
          return res
        })
        if (!guardada) return nova
        e.waitUntil(nova.catch(() => {}))
        return guardada
      })
    )
    return
  }
  if (url.origin !== location.origin || url.pathname.startsWith('/api')) return

  // O app: abre o que está guardado sem esperar o servidor e confere se há versão nova.
  if (req.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    e.respondWith(
      caches.match('/').then((guardada) => {
        if (!guardada) return fetch(req)
        e.waitUntil(atualizarEAvisar())
        return guardada
      })
    )
    return
  }
  // Arquivos do app nunca mudam de conteúdo (o nome muda a cada versão).
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(req).then((r) => r || fetch(req)))
    return
  }
  // O resto (ícones, termos, página de apresentação): servidor primeiro, guardado se faltar internet.
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) e.waitUntil(guardar(CACHE, req, res.clone()))
        return res
      })
      .catch(() => caches.match(req).then((r) => r || (req.mode === 'navigate' ? caches.match('/') : Response.error())))
  )
})

// ---------- notificações ----------
self.addEventListener('push', (e) => {
  let data = {}
  try {
    data = e.data ? e.data.json() : {}
  } catch {
    data = { body: e.data && e.data.text() }
  }
  e.waitUntil(
    self.registration.showNotification(data.title || 'Nosso Lar', {
      body: data.body || '',
      icon: '/icon-192.png',
      badge: '/badge-96.png',
      tag: data.tag,
      renotify: Boolean(data.tag),
      data: { url: data.url || '/', nid: data.nid || null },
    })
  )
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const nid = e.notification.data?.nid
  const target = new URL(e.notification.data?.url || '/', self.location.origin)
  // ?n=<id> avisa o app qual item do histórico marcar como lido.
  if (nid) target.search = '?n=' + encodeURIComponent(nid)
  const url = target.href
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      const win = wins.find((w) => new URL(w.url).origin === self.location.origin)
      if (win) {
        win.postMessage({ type: 'open', hash: target.hash, nid })
        return win.focus()
      }
      return self.clients.openWindow(url)
    })
  )
})
