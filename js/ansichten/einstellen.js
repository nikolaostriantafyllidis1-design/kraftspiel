// Pause, Gewichtsschritt und Notiz (Regel 18) je Übung. Alles gilt sofort und auch beim nächsten Training.
import { alsUhr, stellePause } from '../pausenuhr.js'
import { zahlText } from './teile.js'

export const SCHRITTE_KG = [0.5, 1, 1.25, 2, 2.5, 5, 10]

export function einstellenansicht({ aktuelles, nenne, werte, merke, ton, setzeTon }) {
  const feld = (id) => document.getElementById(id)
  const fehler = feld('einstellen-fehler')
  const kasten = feld('pausenton')
  const notizfeld = feld('notiz')
  const id = () => aktuelles().gewaehlteUebung()

  function zeichne() {
    const { pauseSek, schrittKg, notiz = '' } = werte(id())
    if (document.activeElement !== notizfeld) notizfeld.value = notiz
    feld('einstellen-uebung').textContent = nenne(id())
    feld('pause-wert').textContent = pauseSek ? alsUhr(pauseSek) : 'Keine'
    feld('pause-weniger').disabled = pauseSek <= 0
    feld('pause-mehr').disabled = pauseSek >= 600
    feld('schritt-zeile').hidden = !aktuelles().hatGewicht(id())
    feld('schritt-wert').textContent = `${zahlText(schrittKg)} kg`
    feld('schritt-weniger').disabled = schrittKg <= SCHRITTE_KG[0]
    feld('schritt-mehr').disabled = schrittKg >= SCHRITTE_KG.at(-1)
    kasten.checked = ton()
  }

  async function tue(vorgang) {
    fehler.textContent = ''
    const gespeichert = vorgang()
    zeichne()
    try {
      await gespeichert
    } catch (grund) {
      fehler.textContent = `Nicht gespeichert. ${grund.message}`
    }
  }

  const pause = (um) => () => tue(() => merke(id(), { pauseSek: stellePause(werte(id()).pauseSek, um) }))
  const schritt = (um) => () => tue(() => {
    const jetzt = werte(id()).schrittKg
    const neu = um > 0 ? SCHRITTE_KG.find((s) => s > jetzt) : SCHRITTE_KG.findLast((s) => s < jetzt)
    return merke(id(), { schrittKg: neu ?? jetzt })
  })
  feld('pause-weniger').addEventListener('click', pause(-1))
  feld('pause-mehr').addEventListener('click', pause(1))
  feld('schritt-weniger').addEventListener('click', schritt(-1))
  feld('schritt-mehr').addEventListener('click', schritt(1))
  notizfeld.addEventListener('input', () => tue(() => merke(id(), { notiz: notizfeld.value.trim() })))
  notizfeld.addEventListener('keydown', (ereignis) => { if (ereignis.key === 'Enter') notizfeld.blur() })
  kasten.addEventListener('change', () => tue(() => setzeTon(kasten.checked)))

  return {
    zeige(adresse) {
      if (adresse !== '#einstellen' || !aktuelles()) return
      if (!id()) return location.replace('#training')
      fehler.textContent = ''
      zeichne()
    },
  }
}
