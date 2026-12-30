// Übungen suchen, nach Muskel filtern, eigene anlegen
import { speicher } from '../speicher.js'
import { suche } from '../suche.js'
import { ARTEN, GERAETE, MUSKELN, UEBUNGEN } from '../uebungen.js'

const feld = (id) => document.getElementById(id)
const gleich = (a, b) => a.localeCompare(b, 'de', { sensitivity: 'accent' }) === 0

function fuelle(auswahl, werte) {
  for (const [wert, text] of Object.entries(werte)) auswahl.add(new Option(text, wert))
}

export function uebungswahl() {
  const text = feld('suchtext')
  const muskel = feld('suchmuskel')
  const zahl = feld('trefferzahl')
  const formular = feld('neu')
  const fehler = feld('neu-fehler')
  const speicherfehler = feld('speicherfehler')
  let eigene = []
  let zuletzt = []

  const finde = (nurMuskel = muskel.value) =>
    suche([...UEBUNGEN, ...eigene], text.value, { muskel: nurMuskel, zuletzt, geraete: GERAETE })

  function zeile(uebung) {
    const name = document.createElement('b')
    name.textContent = uebung.name
    const angaben = document.createElement('span')
    const teile = [MUSKELN[uebung.muskel], GERAETE[uebung.geraet]]
    if (uebung.geraet === 'kurzhantel' && uebung.art === 'gewicht') teile.push('Gewicht einer Hantel')
    if (eigene.includes(uebung)) teile.push('Eigene')
    angaben.textContent = teile.join(' · ')
    const li = document.createElement('li')
    li.append(name, angaben)
    return li
  }

  function nichtsGefunden() {
    return muskel.value && finde('').length
      ? `Nichts gefunden bei „${MUSKELN[muskel.value]}“. Stell den Muskel auf „Alle“.`
      : 'Nichts gefunden. Leg die Übung selbst an.'
  }

  function zeige() {
    const treffer = finde()
    zahl.textContent = treffer.length === 0 ? nichtsGefunden() : treffer.length === 1 ? '1 Übung' : `${treffer.length} Übungen`
    feld('treffer').replaceChildren(...treffer.map(zeile))
  }

  // Auch nach dem Übernehmen von einem anderen Fenster aufrufen, dort kann etwas dazugekommen sein.
  async function lade() {
    fehler.textContent = ''
    try {
      const [uebungen, fertige] = await Promise.all([speicher.leseUebungen(), speicher.leseFertige()])
      eigene = uebungen
      zuletzt = [...new Set(fertige.flatMap((training) => training.uebungen.map((u) => u.uebungId)))]
      speicherfehler.textContent = ''
      zeige()
    } catch (grund) {
      speicherfehler.textContent = grund.message
    }
  }

  function lehneAb(grund, ziel) {
    fehler.textContent = grund
    ziel?.focus()
  }

  async function speichere(ereignis) {
    ereignis.preventDefault()
    const { name, muskel: haupt, geraet, art } = Object.fromEntries(new FormData(formular))
    const sauber = name.trim()
    const schonDa = [...UEBUNGEN, ...eigene].find((u) => !u.archiviert && gleich(u.name, sauber))
    fehler.textContent = ''
    if (!sauber) return lehneAb('Gib der Übung einen Namen.', formular.name)
    if (schonDa) return lehneAb(`„${schonDa.name}“ gibt es schon.`, formular.name)
    if (!haupt) return lehneAb('Wähle den Muskel aus.', formular.muskel)
    const taste = formular.querySelector('button')
    taste.disabled = true
    try {
      eigene.push(await speicher.legeUebungAn({ name: sauber, muskel: haupt, geraet, art }))
      formular.reset()
      text.value = sauber
      muskel.value = ''
      zeige()
      // Ersetzt das Formular im Verlauf, damit „Zurück“ nicht wieder dorthin führt.
      location.replace('#uebungen')
    } catch (grund) {
      lehneAb(grund.message)
    } finally {
      taste.disabled = false
    }
  }

  fuelle(muskel, MUSKELN)
  fuelle(formular.muskel, MUSKELN)
  fuelle(formular.geraet, GERAETE)
  fuelle(formular.art, ARTEN)
  text.addEventListener('input', zeige)
  muskel.addEventListener('input', zeige)
  formular.addEventListener('submit', speichere)
  feld('neu-oeffnen').addEventListener('click', () => {
    fehler.textContent = ''
    if (finde().length === 0) formular.name.value = text.value.trim()
  })
  zeige()
  return { lade }
}
