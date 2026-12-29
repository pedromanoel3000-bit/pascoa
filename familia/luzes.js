// Luzes da casa: interruptores e lâmpadas ligados ao app Smart Life ou Tuya, pela API de nuvem da Tuya.
// As chaves são de cada família, ficam só no servidor (nunca voltam para o aparelho) e só o dono as troca.
import crypto from 'node:crypto'

// O Brasil passou da central "Western America" para "Eastern America" no fim de 2025, e há contas nas duas: tentamos ambas.
export const CENTRAIS = ['https://openapi-ueaz.tuyaus.com', 'https://openapi.tuyaus.com']
const VALE_MS = 15_000 // tocar várias vezes não gasta a cota gratuita da Tuya
const VALE_INICIO_MS = 120_000 // o Início abre muito mais vezes que a tela Luzes
const MAX_LUZES = 200
const CODIGO = /^(switch(_\d{1,2})?|switch_led(_\d)?)$/
// Categorias da Tuya que costumam ser luz. As outras (tomadas, ar, cortinas) só entram se a pessoa escolher.
const DE_LUZ = new Set(['kg', 'tdq', 'dj', 'dd', 'dc', 'xdd', 'fwd', 'tgq', 'tgkg'])

export class LuzError extends Error {
  constructor(code, status = 400) {
    super(code)
    this.code = code
    this.status = status
  }
}

/** Assina um pedido como a Tuya pede. Devolve { alvo, headers }. */
export function assinar({ id, segredo, token = '', agora, metodo, caminho, busca = {}, corpo }) {
  const chaves = Object.keys(busca).sort()
  const q = (f) => (chaves.length ? '?' + chaves.map((k) => `${f(k)}=${f(busca[k])}`).join('&') : '')
  const sha = crypto.createHash('sha256').update(corpo ?? '').digest('hex')
  const texto = id + token + agora + [metodo, sha, '', caminho + q(String)].join('\n')
  const sign = crypto.createHmac('sha256', segredo).update(texto).digest('hex').toUpperCase()
  return { alvo: caminho + q(encodeURIComponent), headers: { client_id: id, sign, sign_method: 'HMAC-SHA256', t: String(agora), ...(token && { access_token: token }), ...(corpo !== undefined && { 'Content-Type': 'application/json' }) } }
}

// O código de erro da Tuya em um dos nossos motivos.
function motivo(code) {
  const c = String(code)
  if (['1004', '1005', '2009', '1001'].includes(c)) return 'chave'
  if (['1106', '1114'].includes(c)) return 'permissao'
  if (c === '28841002') return 'vencida'
  if (c === '28841004') return 'cota'
  if (['28841101', '28841105', '28841106', '28841107'].includes(c)) return 'servico'
  if (c === '2007' || c === '2017') return 'central'
  return 'tuya'
}

const sha = (t) => crypto.createHash('sha256').update(t).digest('hex')
/** Nome curto de uma luz nos links. */
const curto = (id) => sha(id).slice(0, 10)
/** O app de Android pede um UUID por botão; sendo sempre o mesmo, importar de novo atualiza em vez de repetir. */
const uuid = (t) => sha(t).replace(/^(.{8})(.{4}).(.{3}).(.{3})(.{12}).*$/, '$1-$2-4$3-8$4-$5')

export function createLuzes({ read, write, acesso, fetchFn = fetch, centrais = CENTRAIS, now = Date.now }) {
  const tokens = new Map() // conta da Tuya -> { token, vence }
  const cache = new Map() // família -> { em, aparelhos }
  const cfgs = new Map()

  async function cfgDe(key) {
    if (!cfgs.has(key)) cfgs.set(key, (await read('luzes-' + key)) || null)
    return cfgs.get(key)
  }
  async function gravar(key, cfg) {
    await write('luzes-' + key, cfg)
    cfgs.set(key, cfg)
    return cfg
  }

  async function pedir(conta, token, metodo, caminho, busca, dados) {
    const corpo = dados === undefined ? undefined : JSON.stringify(dados)
    const { alvo, headers } = assinar({ ...conta, token, agora: now(), metodo, caminho, busca, corpo })
    let j
    try {
      j = await (await fetchFn(conta.base + alvo, { method: metodo, headers, body: corpo, signal: AbortSignal.timeout(10_000) })).json()
    } catch {
      throw new LuzError('sem_resposta', 502)
    }
    if (j?.success) return j.result
    throw Object.assign(new LuzError(motivo(j?.code), 502), { tuya: String(j?.code || '') })
  }

  async function chamar(conta, ...pedido) {
    const nome = `${conta.base}|${conta.id}|${crypto.createHash('sha256').update(conta.segredo).digest('hex')}`
    const entrar = async () => {
      const r = await pedir(conta, '', 'GET', '/v1.0/token', { grant_type: '1' })
      const t = { token: r.access_token, vence: now() + Math.max(60, (Number(r.expire_time) || 7200) - 120) * 1000 }
      tokens.set(nome, t)
      return t
    }
    const tem = tokens.get(nome)
    const t = tem && tem.vence > now() ? tem : await entrar()
    try {
      return await pedir(conta, t.token, ...pedido)
    } catch (err) {
      if (err.tuya !== '1010') throw err // 1010: a autorização venceu antes da hora
      return pedir(conta, (await entrar()).token, ...pedido)
    }
  }

  async function buscarAparelhos(conta) {
    const lista = []
    let depois = ''
    for (let i = 0; i < 10; i++) {
      const r = await chamar(conta, 'GET', '/v1.0/iot-01/associated-users/devices', { size: '50', ...(depois && { last_row_key: depois }) })
      lista.push(...(r?.devices || []))
      if (!r?.has_more || !r.last_row_key || r.last_row_key === depois) break
      depois = r.last_row_key
    }
    const estado = {}
    for (let i = 0; i < lista.length; i += 20) {
      const r = await chamar(conta, 'GET', '/v1.0/iot-03/devices/status', { device_ids: lista.slice(i, i + 20).map((d) => d.id).join(',') })
      for (const x of r || []) estado[x.id] = x.status || []
    }
    const luzes = []
    for (const d of lista) {
      const teclas = (estado[d.id] || []).filter((s) => CODIGO.test(s.code) && typeof s.value === 'boolean')
      teclas.forEach((s, i) =>
        luzes.push({ id: `${d.id}:${s.code}`, nome: teclas.length > 1 ? `${d.name}, tecla ${i + 1}` : d.name, acesa: s.value, online: d.online !== false, luz: DE_LUZ.has(d.category) })
      )
    }
    return luzes.slice(0, MAX_LUZES)
  }

  async function aparelhos(key, cfg, novo, vale = VALE_MS) {
    const c = cache.get(key)
    if (!novo && c && now() - c.em < vale) return c.lista
    const lista = await buscarAparelhos(cfg)
    cache.set(key, { em: now(), lista })
    return lista
  }

  // Cada luz com o nome e a escolha da família. Quem não é o dono só recebe as luzes escolhidas.
  const ver = (cfg, lista, dono) =>
    lista
      .map(({ luz, ...l }) => ({ ...l, curto: curto(l.id), nome: cfg.itens?.[l.id]?.nome || l.nome, original: l.nome, usar: cfg.itens?.[l.id]?.usar ?? luz }))
      .filter((l) => dono || l.usar)

  const podeUsar = (cfg, gate) => gate.role === 'owner' || !Array.isArray(cfg.quem) || (!!gate.member && cfg.quem.includes(gate.member))
  const soDono = (gate) => {
    if (gate.role !== 'owner') throw new LuzError('so_dono', 403)
  }

  async function resposta(key, cfg, gate, novo, vale) {
    const dono = gate.role === 'owner'
    if (!cfg) return { ligada: false, dono }
    if (!podeUsar(cfg, gate)) return { ligada: true, dono, pode: false }
    return { ligada: true, dono, pode: true, luzes: ver(cfg, await aparelhos(key, cfg, novo, vale), dono), ...(dono && { quem: cfg.quem || null }) }
  }

  const esquecerAtalhos = async (cfg) => {
    for (const h of Object.values(cfg?.atalhos || {})) await write('luzatalho-' + h, null)
  }

  // De quem é o link, se ele ainda vale: a pessoa continua na família e pode mexer nas luzes.
  async function donoDoLink(segredo) {
    if (!/^[\w-]{32}$/.test(segredo)) throw new LuzError('link', 404)
    const h = sha(segredo)
    const r = await read('luzatalho-' + h)
    const cfg = r && (await cfgDe(r.key))
    const gate = cfg?.atalhos?.[r.account] === h ? await acesso(r.account, r.key) : null
    if (!gate) throw new LuzError('link', 404)
    if (!podeUsar(cfg, gate)) throw new LuzError('sem_permissao', 403)
    return { key: r.key, cfg, gate }
  }

  const acoes = {
    ver: async (key, gate, body) => resposta(key, await cfgDe(key), gate, body.novo === true, body.inicio === true ? VALE_INICIO_MS : VALE_MS),

    async conectar(key, gate, body) {
      soDono(gate)
      const id = String(body.id || '').trim()
      const segredo = String(body.segredo || '').trim()
      if (!/^[a-z0-9]{10,40}$/i.test(id) || !/^[a-z0-9]{20,64}$/i.test(segredo)) throw new LuzError('formato')
      let erro
      let vazia
      for (const base of centrais) {
        try {
          const lista = await buscarAparelhos({ id, segredo, base })
          if (!lista.length) {
            vazia = true
            continue
          }
          const antes = await cfgDe(key)
          const cfg = await gravar(key, { id, segredo, base, quem: antes?.quem || null, itens: antes?.itens || {}, atalhos: antes?.atalhos || {} })
          cache.set(key, { em: now(), lista })
          return resposta(key, cfg, gate)
        } catch (err) {
          if (!(err instanceof LuzError)) throw err
          // O motivo mais útil: a central certa reconhece a chave e reclama de outra coisa.
          if (!erro || erro.code === 'chave' || erro.code === 'central') erro = err
        }
      }
      throw vazia ? new LuzError('vazia') : erro
    },

    async mudar(key, gate, body) {
      const cfg = await cfgDe(key)
      if (!cfg) throw new LuzError('desligada', 404)
      if (!podeUsar(cfg, gate)) throw new LuzError('sem_permissao', 403)
      if (typeof body.acesa !== 'boolean' || !Array.isArray(body.luzes) || !body.luzes.length || body.luzes.length > MAX_LUZES) throw new LuzError('invalido')
      // Só as luzes escolhidas pela família: assim "apagar tudo" nunca desliga uma tomada por engano.
      const lista = await aparelhos(key, cfg)
      const usadas = new Set(ver(cfg, lista, false).map((l) => l.id))
      const ids = [...new Set(body.luzes)].filter((x) => usadas.has(x))
      if (!ids.length) throw new LuzError('invalido')
      const porAparelho = new Map()
      for (const x of ids) {
        const i = x.lastIndexOf(':')
        const d = x.slice(0, i)
        porAparelho.set(d, [...(porAparelho.get(d) || []), { code: x.slice(i + 1), value: body.acesa }])
      }
      const falhas = []
      const pedidos = [...porAparelho]
      for (let i = 0; i < pedidos.length; i += 5)
        await Promise.all(
          pedidos.slice(i, i + 5).map(async ([d, commands]) => {
            try {
              if ((await chamar(cfg, 'POST', `/v1.0/iot-03/devices/${encodeURIComponent(d)}/commands`, {}, { commands })) === false) throw new LuzError('tuya', 502)
              const feitos = new Set(commands.map((c) => `${d}:${c.code}`))
              for (const l of cache.get(key)?.lista || lista) if (feitos.has(l.id)) l.acesa = body.acesa
            } catch {
              falhas.push(...commands.map((c) => `${d}:${c.code}`))
            }
          })
        )
      return { ...(await resposta(key, cfg, gate)), falhas }
    },

    async ajustar(key, gate, body) {
      soDono(gate)
      const cfg = await cfgDe(key)
      if (!cfg) throw new LuzError('desligada', 404)
      const itens = {}
      for (const [k, v] of Object.entries(body.itens || {}).slice(0, MAX_LUZES)) if (/^[\w-]{5,64}:\w{1,20}$/.test(k)) itens[k] = { nome: String(v?.nome || '').trim().slice(0, 40), usar: v?.usar === true }
      const quem = Array.isArray(body.quem) ? body.quem.filter((x) => typeof x === 'string').slice(0, 50) : null
      return resposta(key, await gravar(key, { ...cfg, itens: { ...cfg.itens, ...itens }, quem }), gate)
    },

    // Links secretos para botões fora do app (tela principal do celular). Um conjunto por conta; criar de novo cancela o anterior.
    async atalhos(key, gate, body) {
      const cfg = await cfgDe(key)
      if (!cfg) throw new LuzError('desligada', 404)
      if (!podeUsar(cfg, gate)) throw new LuzError('sem_permissao', 403)
      const antigo = cfg.atalhos?.[gate.account]
      const { [gate.account]: _, ...outros } = cfg.atalhos || {}
      if (body.cancelar === true) {
        await gravar(key, { ...cfg, atalhos: outros })
        if (antigo) await write('luzatalho-' + antigo, null)
        return { ok: true }
      }
      const segredo = crypto.randomBytes(24).toString('base64url')
      const h = sha(segredo) // só o hash é guardado
      await write('luzatalho-' + h, { key, account: gate.account })
      await gravar(key, { ...cfg, atalhos: { ...outros, [gate.account]: h } })
      if (antigo) await write('luzatalho-' + antigo, null)
      return { segredo }
    },

    async desconectar(key, gate) {
      soDono(gate)
      await esquecerAtalhos(await cfgDe(key))
      await gravar(key, null)
      cache.delete(key)
      return { ligada: false, dono: true }
    },
  }

  return {
    /** Um toque num botão de fora do app. `liberado(key)`: confere a assinatura. Devolve a frase para mostrar. */
    async tocar(segredo, qual, liberado = async () => {}) {
      const { key, cfg, gate } = await donoDoLink(segredo)
      await liberado(key)
      if (qual === 'apagar-tudo') {
        const luzes = ver(cfg, await aparelhos(key, cfg, false, VALE_INICIO_MS), false).filter((l) => l.online).map((l) => l.id)
        const r = await acoes.mudar(key, gate, { luzes, acesa: false })
        return r.falhas.length ? `${r.falhas.length} não ${r.falhas.length === 1 ? 'respondeu' : 'responderam'}` : 'Tudo apagado'
      }
      // Para inverter é preciso saber como a luz está agora, e não há 2 minutos.
      const l = ver(cfg, await aparelhos(key, cfg, true), false).find((x) => curto(x.id) === qual)
      if (!l) throw new LuzError('luz', 404)
      if (!l.online) return `${l.nome}: sem conexão`
      const r = await acoes.mudar(key, gate, { luzes: [l.id], acesa: !l.acesa })
      return `${l.nome}: ${r.falhas.length ? 'não respondeu' : l.acesa ? 'apagada' : 'acesa'}`
    },

    /** Todos os botões no formato de importação do app HTTP Shortcuts (Android). */
    async paraAndroid(segredo, origem) {
      const { key, cfg } = await donoDoLink(segredo)
      const botao = (qual, name, iconName) => ({
        id: uuid(`${key}:${qual}`), name, iconName, executionType: 'http', method: 'POST', url: `${origem}/api/luz/${segredo}/${qual}`, timeout: 90_000,
        excludeFromHistory: true, responseHandling: { uiType: 'toast', successOutput: 'response', failureOutput: 'simple' },
      })
      const luzes = ver(cfg, await aparelhos(key, cfg, false, VALE_INICIO_MS), false)
      return {
        version: 90, compatibilityVersion: 90,
        categories: [{ id: uuid(key), name: 'Luzes da casa', layoutType: 'medium_grid', shortcuts: [botao('apagar-tudo', 'Apagar tudo', 'flat_color_power'), ...luzes.map((l) => botao(curto(l.id), l.nome, 'flat_color_lightbulb'))] }],
      }
    },

    async acao(nome, key, gate, body) {
      if (!Object.hasOwn(acoes, nome)) throw new LuzError('nao_existe', 404)
      if (!gate.account) throw new LuzError('sem_conta', 403)
      return acoes[nome](key, gate, body)
    },
    async apagarFamilia(key) {
      const cfg = await cfgDe(key)
      await esquecerAtalhos(cfg)
      if (cfg) await gravar(key, null)
      cfgs.delete(key)
      cache.delete(key)
    },
  }
}
