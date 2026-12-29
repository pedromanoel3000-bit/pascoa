import { LINK } from "./link"

export type Luz = { id: string; nome: string; acesa: boolean; online: boolean }
/** O que fica guardado no iPhone: a última resposta do Nosso Lar. */
export type Casa = { luzes: Luz[]; quando: number; olhou: number; aviso: string | null }

const CHAVE = "casa"
const PAGINA = "pagina"

export function ler(): Casa {
  return Storage.get<Casa>(CHAVE) ?? { luzes: [], quando: 0, olhou: 0, aviso: null }
}

/** Sem `pedido` só olha; com ele, muda antes. Nunca falha: o que der errado vira aviso. */
export async function falar(pedido?: { luzes: string[] | "todas"; acesa: boolean }, segundos = 25): Promise<Casa> {
  const antes = ler()
  let depois: Casa
  try {
    const r = await fetch(LINK + "/painel", {
      method: pedido ? "POST" : "GET",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: pedido ? JSON.stringify(pedido) : undefined,
      timeout: segundos,
    })
    const j = await r.json()
    if (j.erro) depois = { ...antes, luzes: j.sem_acesso ? [] : antes.luzes, aviso: j.erro }
    else depois = { luzes: j.luzes, quando: Date.now(), olhou: 0, aviso: j.falhas ? (j.falhas === 1 ? "1 luz não respondeu" : `${j.falhas} luzes não responderam`) : null }
  } catch {
    // O servidor grátis dorme e leva até um minuto para acordar; o iPhone não espera tanto.
    depois = { ...antes, aviso: pedido ? "Tente em 1 minuto" : antes.quando ? antes.aviso : "Tente em 1 minuto" }
  }
  depois.olhou = Date.now()
  Storage.set(CHAVE, depois)
  return depois
}

export const pagina = () => Storage.get<number>(PAGINA) ?? 0
export const virar = () => Storage.set(PAGINA, pagina() + 1)

export function resumo(c: Casa): string {
  if (c.aviso) return c.aviso
  if (!c.quando) return ""
  const n = c.luzes.filter((l) => l.online && l.acesa).length
  const d = new Date(c.quando)
  const hora = `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`
  return `${n === 0 ? "Apagadas" : n === 1 ? "1 acesa" : `${n} acesas`} às ${hora}`
}
