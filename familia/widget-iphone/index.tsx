import { Button, List, Navigation, NavigationStack, Script, Section, Text, useEffect, useState, Widget } from "scripting"
import { falar, ler, resumo } from "./casa"

function Tela() {
  const fechar = Navigation.useDismiss()
  const [casa, setCasa] = useState(ler())
  const [indo, setIndo] = useState(false)
  const olhar = async () => {
    setIndo(true)
    // Aqui dá para esperar o servidor acordar.
    setCasa(await falar(undefined, 90))
    setIndo(false)
    Widget.reloadAll()
  }
  useEffect(() => {
    olhar()
  }, [])
  return (
    <NavigationStack>
      <List navigationTitle="Luzes do Nosso Lar" toolbar={{ cancellationAction: <Button title="Fechar" action={fechar} /> }}>
        <Section>
          <Text>{indo ? "Falando com o Nosso Lar…" : casa.luzes.length ? `${casa.luzes.length} luzes. ${resumo(casa)}` : casa.aviso ?? "Nenhuma luz escolhida"}</Text>
          <Button title="Atualizar" action={olhar} />
        </Section>
        <Section header={<Text>Colocar na tela principal</Text>}>
          <Text>1. Segure o dedo num espaço vazio da tela principal e adicione um widget.</Text>
          <Text>2. Escolha Scripting, no tamanho médio (4 de largura por 2 de altura).</Text>
          <Text>3. Segure o dedo no widget, toque em Editar Widget e escolha Luzes do Nosso Lar.</Text>
        </Section>
      </List>
    </NavigationStack>
  )
}

async function abrir() {
  await Navigation.present({ element: <Tela /> })
  Script.exit()
}

abrir()
