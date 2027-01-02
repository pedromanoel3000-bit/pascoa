// O pacote do widget do iPhone: os arquivos de widget-iphone/ com o link secreto de quem pediu, num .zip sem compressão.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const PASTA = path.join(path.dirname(fileURLToPath(import.meta.url)), 'widget-iphone')

const TABELA = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n >>> 0
})
const crc32 = (b) => {
  let c = 0xffffffff
  for (const x of b) c = TABELA[(c ^ x) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

export function zip(arquivos) {
  const partes = []
  const indice = []
  let onde = 0
  for (const [nome, dados] of arquivos) {
    const n = Buffer.from(nome)
    const c = Buffer.alloc(26) // o trecho comum aos dois cabeçalhos
    c.writeUInt16LE(20, 0)
    c.writeUInt16LE(0x800, 2) // nomes em UTF-8
    c.writeUInt16LE(0x21, 8) // 1/1/1980
    c.writeUInt32LE(crc32(dados), 10)
    c.writeUInt32LE(dados.length, 14)
    c.writeUInt32LE(dados.length, 18)
    c.writeUInt16LE(n.length, 22)
    const fim = Buffer.alloc(14)
    fim.writeUInt32LE(onde, 10)
    partes.push(Buffer.from('PK\x03\x04'), c, n, dados)
    indice.push(Buffer.from('PK\x01\x02\x14\x00'), c, fim, n)
    onde += 30 + n.length + dados.length
  }
  const i = Buffer.concat(indice)
  const f = Buffer.alloc(18)
  f.writeUInt16LE(arquivos.length, 4)
  f.writeUInt16LE(arquivos.length, 6)
  f.writeUInt32LE(i.length, 8)
  f.writeUInt32LE(onde, 12)
  return Buffer.concat([...partes, i, Buffer.from('PK\x05\x06'), f])
}

export const pacoteIphone = (link) =>
  zip(fs.readdirSync(PASTA).sort().map((nome) => [nome, nome === 'link.ts' ? Buffer.from(`export const LINK = ${JSON.stringify(link)}\n`) : fs.readFileSync(path.join(PASTA, nome))]))
