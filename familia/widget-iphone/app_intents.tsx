import { AppIntentManager, AppIntentProtocol, Widget } from "scripting"
import { falar, virar } from "./casa"

/** Um toque numa luz, ou em "Apagar tudo". Pede o estado certo, e não "inverter": tocar duas vezes não atrapalha. */
export const Mudar = AppIntentManager.register({
  name: "Mudar",
  protocol: AppIntentProtocol.AppIntent,
  perform: async (p: { luz: string; acesa: boolean }) => {
    await falar({ luzes: p.luz === "todas" ? "todas" : [p.luz], acesa: p.acesa })
    Widget.reloadAll()
  },
})

export const Atualizar = AppIntentManager.register({
  name: "Atualizar",
  protocol: AppIntentProtocol.AppIntent,
  perform: async () => {
    await falar()
    Widget.reloadAll()
  },
})

/** As próximas luzes: um widget do iPhone não rola. */
export const VerMais = AppIntentManager.register({
  name: "VerMais",
  protocol: AppIntentProtocol.AppIntent,
  perform: async () => {
    virar()
    Widget.reloadAll()
  },
})
