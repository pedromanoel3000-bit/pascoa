import { Button, HStack, Image, Spacer, Text, VStack, Widget } from "scripting"
import { Atualizar, Mudar, VerMais } from "./app_intents"
import { Casa, falar, ler, Luz, pagina, resumo } from "./casa"

const FUNDO = { light: "#fff2e8", dark: "#1f1519" }
const CARTAO = { light: "#ffffff", dark: "#35262d" }
const TEXTO = { light: "#43202f", dark: "#fbede6" }
const SUAVE = { light: "#7d5f6a", dark: "#c4a9ae" }
const FORTE = { light: "#43202f", dark: "#fbe3d6" }
const NO_FORTE = { light: "#ffffff", dark: "#43202f" }
const ACESO = { light: "#ffd873", dark: "#e8b94a" }
const NO_ACESO = { light: "#43202f", dark: "#2b1420" }

const BORDA = 12
const VAO = 6
const TOPO = 36
const { width: L, height: A } = Widget.displaySize
const fundo = (style: any, cornerRadius: number): any => ({ style, shape: { type: "rect", cornerRadius, style: "continuous" } })

function ApagarTudo({ largura, altura }: { largura: number; altura: number }) {
  return (
    <Button intent={Mudar({ luz: "todas", acesa: false })} buttonStyle="plain">
      <Text font={14} fontWeight="semibold" foregroundStyle={NO_FORTE} lineLimit={1} minScaleFactor={0.8} frame={{ width: largura, height: altura }} contentShape="rect" widgetBackground={fundo(FORTE, 18)}>
        Apagar tudo
      </Text>
    </Button>
  )
}

function Topo({ casa, botao }: { casa: Casa; botao: boolean }) {
  const apertado = !botao && casa.luzes.length > 0 && !!casa.aviso // tamanho pequeno: o aviso toma o lugar do título
  return (
    <HStack spacing={VAO} frame={{ width: L - 2 * BORDA, height: TOPO }}>
      <VStack alignment="leading" spacing={1} padding={{ leading: 4 }}>
        {apertado ? null : (
          <Text font={17} fontWeight="bold" foregroundStyle={TEXTO} lineLimit={1}>
            Luzes
          </Text>
        )}
        <Text font={12} foregroundStyle={SUAVE} lineLimit={apertado ? 2 : 1} minScaleFactor={0.75}>
          {casa.luzes.length ? resumo(casa) : ""}
        </Text>
      </VStack>
      <Spacer />
      {botao ? <ApagarTudo largura={108} altura={TOPO} /> : null}
      <Button intent={Atualizar(undefined)} buttonStyle="plain">
        <Image systemName="arrow.clockwise" font={14} fontWeight="semibold" foregroundStyle={TEXTO} frame={{ width: TOPO, height: TOPO }} contentShape="rect" widgetBackground={fundo(CARTAO, 18)} accessibilityLabel="Atualizar as luzes" />
      </Button>
    </HStack>
  )
}

function Celula({ luz, largura, altura }: { luz: Luz; largura: number; altura: number }) {
  const acesa = luz.online && luz.acesa
  const estado = !luz.online ? "Sem conexão" : acesa ? "Acesa" : "Apagada"
  const cor = acesa ? NO_ACESO : SUAVE
  const dentro = (
    <HStack spacing={6} padding={{ horizontal: 9 }} frame={{ width: largura, height: altura, alignment: "leading" }} contentShape="rect" widgetBackground={fundo(acesa ? ACESO : CARTAO, 14)} opacity={luz.online ? 1 : 0.55} accessibilityLabel={`${luz.nome}, ${estado}`}>
      {/* Em três colunas não sobra espaço para a lâmpada: ficam a cor e a palavra. */}
      {largura >= 130 ? <Image systemName={!luz.online ? "lightbulb.slash" : acesa ? "lightbulb.fill" : "lightbulb"} font={15} foregroundStyle={cor} frame={{ width: 18 }} /> : null}
      <VStack alignment="leading" spacing={0}>
        <Text font={14} fontWeight="semibold" foregroundStyle={acesa ? NO_ACESO : TEXTO} lineLimit={1} minScaleFactor={0.7}>
          {luz.nome}
        </Text>
        {altura >= 38 ? (
          <Text font={11} foregroundStyle={cor} lineLimit={1}>
            {estado}
          </Text>
        ) : null}
      </VStack>
      <Spacer minLength={0} />
    </HStack>
  )
  if (!luz.online) return dentro
  return (
    <Button intent={Mudar({ luz: luz.id, acesa: !acesa })} buttonStyle="plain">
      {dentro}
    </Button>
  )
}

function Grade({ luzes, linhas }: { luzes: Luz[]; linhas: number }) {
  const colunas = linhas === 2 && luzes.length > 4 ? 3 : 2
  const cabem = colunas * linhas
  const sobra = luzes.length > cabem
  const porVez = sobra ? cabem - 1 : cabem
  const de = (pagina() % Math.ceil(luzes.length / porVez)) * porVez
  const vez = luzes.slice(de, de + porVez)
  const largura = Math.floor((L - 2 * BORDA - (colunas - 1) * VAO) / colunas)
  const altura = Math.min(56, Math.floor((A - 2 * BORDA - TOPO - 8 - (linhas - 1) * VAO) / linhas))
  const celulas = vez.map((l) => <Celula luz={l} largura={largura} altura={altura} />)
  if (sobra)
    celulas.push(
      <Button intent={VerMais(undefined)} buttonStyle="plain">
        <Text font={14} fontWeight="semibold" foregroundStyle={TEXTO} frame={{ width: largura, height: altura }} contentShape="rect">
          Ver mais
        </Text>
      </Button>
    )
  const fileiras = []
  for (let i = 0; i < celulas.length; i += colunas) fileiras.push(<HStack spacing={VAO}>{celulas.slice(i, i + colunas)}</HStack>)
  return (
    <VStack alignment="leading" spacing={VAO}>
      {fileiras}
    </VStack>
  )
}

function Tela({ casa }: { casa: Casa }) {
  const pequeno = Widget.family === "systemSmall"
  if (Widget.family.startsWith("accessory")) return <Text>{resumo(casa) || "Luzes"}</Text>
  const linhas = Widget.family === "systemMedium" ? 2 : Math.max(2, Math.floor((A - 2 * BORDA - TOPO - 8 + VAO) / (52 + VAO)))
  return (
    <VStack alignment="leading" spacing={8} padding={BORDA} frame={{ width: L, height: A, alignment: "topLeading" }} widgetBackground={FUNDO}>
      <Topo casa={casa} botao={!pequeno && casa.luzes.length > 0} />
      {!casa.luzes.length ? (
        <Text font={14} foregroundStyle={TEXTO} multilineTextAlignment="center" frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          {casa.aviso ?? (casa.quando ? "Nenhuma luz escolhida" : "Buscando as luzes…")}
        </Text>
      ) : pequeno ? (
        <ApagarTudo largura={L - 2 * BORDA} altura={A - 2 * BORDA - TOPO - 8} />
      ) : (
        <Grade luzes={casa.luzes} linhas={linhas} />
      )}
    </VStack>
  )
}

async function mostrar() {
  // Depois de um toque a resposta acabou de chegar: não pergunta de novo.
  const guardada = ler()
  const casa = Date.now() - guardada.olhou < 20_000 ? guardada : await falar(undefined, 10)
  Widget.present(<Tela casa={casa} />, { reloadPolicy: { policy: "after", date: new Date(Date.now() + 30 * 60_000) } })
}

mostrar()
