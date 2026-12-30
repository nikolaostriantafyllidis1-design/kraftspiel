// Jeder Weg aus einem Training heraus: beenden, verwerfen, vergessenes Training.
// Regelnummern beziehen sich auf Abschnitt 5 im Umsetzungsplan.
import { abschluss, beende, endeVon, mussFragen, zaehleMit } from '../ablauf-regeln.js'
import { letzterHaken } from '../rechnen.js'
import { speicher } from '../speicher.js'
import { bau, dauerText, saetzeText, uhrText, wannText } from './teile.js'

const feld = (id) => document.getElementById(id)
// Auf diesen Tasten lag eben noch eine andere. Ein Doppeltipp darf hier nichts auslösen.
const BEDENKZEIT_MS = 500

// `aktuelles()` liefert das laufende Training aus der Trainingsansicht oder null.
export function abschlussansicht({ aktuelles, nenne, beiEnde }) {
  const formular = feld('beenden-form')
  const name = feld('trainingsname')
  const nachtrag = feld('nachtrag')
  const fehler = feld('beenden-fehler')
  const speichern = feld('beenden-speichern')
  const verwerfen = feld('verwerfen-ja')
  let fortgesetztUm = null
  let gezeigtUm = -Infinity
  let eingetippte = []
  const zaehltNicht = new Set()

  const zuSchnell = () => performance.now() - gezeigtUm < BEDENKZEIT_MS
  const ende = (training) => endeVon(training, Date.now(), fortgesetztUm)

  // --- Vergessenes Training (Regel 13) --------------------------------------
  function vergessen() {
    const training = aktuelles()?.training
    if (!training || !mussFragen(training, Date.now(), fortgesetztUm)) return false
    const haken = letzterHaken(training)
    const jetzt = Date.now()
    feld('vergessen-text').textContent = haken === null
      ? `Du hast ${wannText(training.start, jetzt)} angefangen und noch keinen Satz abgehakt.`
      : `Dein letzter Haken war ${wannText(haken, jetzt)}. Beim Beenden gilt diese Zeit als Ende.`
    feld('vergessen-beenden').textContent = haken === null ? 'Training beenden' : `Um ${uhrText(haken)} beenden`
    return true
  }

  // --- Beenden (Regel 12) ---------------------------------------------------
  // Das Training, wie es gespeichert würde: mit den eingetippten Sätzen, die mitzählen sollen.
  function mitNachtrag(training, um) {
    const werte = new Map(eingetippte.filter((s) => s.werte && !zaehltNicht.has(s.satzId)).map((s) => [s.satzId, s.werte]))
    return zaehleMit(training, werte, um)
  }

  function zeigeBeenden() {
    const lauf = aktuelles()
    fehler.textContent = ''
    if (document.activeElement !== name) name.value = lauf.training.name
    eingetippte = lauf.eingetippte()
    const ganze = eingetippte.filter((s) => s.werte)
    const halbe = eingetippte.filter((s) => !s.werte)
    nachtrag.hidden = !ganze.length
    nachtrag.replaceChildren(
      bau('legend', { textContent: ganze.length === 1 ? 'Eingetippt, aber nicht abgehakt. Zählt der Satz mit?' : 'Eingetippt, aber nicht abgehakt. Welche Sätze zählen mit?' }),
      ...ganze.map((satz) => {
        const kasten = bau('input', { type: 'checkbox', checked: !zaehltNicht.has(satz.satzId) })
        kasten.onchange = () => {
          if (kasten.checked) zaehltNicht.delete(satz.satzId)
          else zaehltNicht.add(satz.satzId)
          zeichneZahlen()
        }
        return bau('label', {}, kasten, bau('span', {}, bau('b', { textContent: satz.wert }), satz.ort))
      }))
    feld('unvollstaendig').textContent = halbe.length
      ? `Hier fehlt noch eine Zahl: ${halbe.map((s) => s.ort).join('; ')}. Trag sie vorher ein, sonst fällt der Satz weg.` : ''
    zeichneZahlen()
  }

  function zeichneZahlen() {
    const { training } = aktuelles()
    const um = ende(training)
    const a = abschluss(mitNachtrag(training, um), um)
    const vergangen = mussFragen(training, Date.now(), fortgesetztUm)
    feld('ende-dauer').textContent = dauerText(a.dauerMs)
    feld('ende-wann').textContent = vergangen ? `Dauer, Ende ${wannText(um, Date.now())}` : 'Dauer'
    feld('ende-saetze').textContent = saetzeText(a.fertige)
    feld('ende-aufwaermen').textContent = a.davonAufwaermen ? `fertig, davon ${a.davonAufwaermen} zum Aufwärmen` : 'fertig'
    feld('offene').hidden = !a.speicherbar || !a.offeneZahl
    feld('offene').replaceChildren(
      bau('b', { textContent: a.offeneZahl === 1 ? '1 offener Satz fällt weg' : `${a.offeneZahl} offene Sätze fallen weg` }),
      bau('ul', {}, ...a.offene.filter((o) => o.anzahl).map((o) => bau('li', {
        textContent: `${nenne(o.uebungId)}: ${saetzeText(o.anzahl)}${o.uebungFaelltWeg ? ', damit die ganze Übung' : ''}`,
      }))))
    feld('nichts-fertig').hidden = a.speicherbar
    speichern.textContent = a.speicherbar ? 'Beenden und speichern' : 'Weiter trainieren'
  }

  async function speichere(ereignis) {
    ereignis.preventDefault()
    const lauf = aktuelles()
    if (!lauf || zuSchnell()) return
    const um = ende(lauf.training)
    const ergebnis = beende(mitNachtrag(lauf.training, um), um, name.value)
    if (!ergebnis.ok) return location.replace('#training')
    await schliesseAb(speichern, fehler, () => speicher.beendeTraining(ergebnis.training), () => {
      const a = abschluss(ergebnis.training, ergebnis.training.ende)
      return `Gespeichert: ${a.name}, ${saetzeText(a.fertige)} in ${dauerText(a.dauerMs)}`
    }, ergebnis.training)
  }

  // Klappt das Speichern nicht, bleibt das Training, wie es ist.
  async function schliesseAb(taste, wohin, tun, meldung, gespeichert = null) {
    taste.disabled = true
    wohin.textContent = ''
    try {
      await tun()
      vergiss()
      await beiEnde(meldung(), gespeichert)
      location.replace('#training')
    } catch (grund) {
      wohin.textContent = grund.message
    } finally {
      taste.disabled = false
    }
  }

  function vergiss() {
    fortgesetztUm = null
    zaehltNicht.clear()
  }

  // --- Verwerfen (Regel 14) -------------------------------------------------
  function zeigeVerwerfen() {
    const { fertige } = abschluss(aktuelles().training, 0)
    feld('verwerfen-fehler').textContent = ''
    feld('verwerfen-text').textContent = `${fertige === 0 ? 'Noch ist kein Satz abgehakt.'
      : fertige === 1 ? '1 fertiger Satz geht verloren.' : `${fertige} fertige Sätze gehen verloren.`} Das lässt sich nicht rückgängig machen.`
  }

  formular.addEventListener('submit', speichere)
  name.addEventListener('input', async () => {
    const lauf = aktuelles()
    fehler.textContent = await lauf.ersetze({ ...lauf.training, name: name.value })
  })
  // „Fertig“ auf der Tastatur schließt nur die Tastatur, nicht das Training.
  name.addEventListener('keydown', (ereignis) => {
    if (ereignis.key !== 'Enter') return
    ereignis.preventDefault()
    name.blur()
  })
  verwerfen.addEventListener('click', () => {
    const lauf = aktuelles()
    if (!lauf || zuSchnell()) return
    schliesseAb(verwerfen, feld('verwerfen-fehler'), () => speicher.verwerfeLaufendes(lauf.training.id), () => 'Training verworfen')
  })

  return {
    vergessen,
    setzeFort() { fortgesetztUm = Date.now() },
    vergiss,
    zeige(adresse) {
      if (!aktuelles() || !['#beenden', '#verwerfen'].includes(adresse)) return
      gezeigtUm = performance.now()
      if (adresse === '#beenden') zeigeBeenden()
      else zeigeVerwerfen()
    },
  }
}
