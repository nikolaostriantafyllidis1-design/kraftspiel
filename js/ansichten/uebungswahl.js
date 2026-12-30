// Übungen suchen, nach Muskel filtern, eigene anlegen, umbenennen und ausblenden.
// Dieselbe Liste dient unter „Mehr“ zum Ansehen und im Training zum Auswählen.
import { speicher } from '../speicher.js'
import { suche } from '../suche.js'
import { ARTEN, GERAETE, MUSKELN, UEBUNGEN } from '../uebungen.js'

const feld = (id) => document.getElementById(id)
const gleich = (a, b) => a.localeCompare(b, 'de', { sensitivity: 'accent' }) === 0

function fuelle(auswahl, werte) {
  for (const [wert, text] of Object.entries(werte)) auswahl.add(new Option(text, wert))
}

export function uebungswahl({ beiWahl }) {
  const text = feld('suchtext')
  const muskel = feld('suchmuskel')
  const zahl = feld('trefferzahl')
  const formular = feld('neu')
  const fehler = feld('neu-fehler')
  const umbenennen = feld('umbenennen')
  const namensfehler = feld('name-fehler')
  const speicherfehler = feld('speicherfehler')
  const hinweis = feld('ausgeblendet')
  let auswahl = '' // 'training' oder 'verlauf': Tippen wählt die Übung dafür
  let zurueckZurListe = '' // Adresse der Auswahl aus dem Verlauf, samt Kennung des Trainings
  let eigene = []
  let zuletzt = []
  let gewaehlt = null // die eigene Übung, die gerade geändert wird

  const finde = (nurMuskel = muskel.value) =>
    suche([...UEBUNGEN, ...eigene], text.value, { muskel: nurMuskel, zuletzt, geraete: GERAETE })

  function zeile(uebung) {
    const name = document.createElement('b')
    name.textContent = uebung.name
    const angaben = document.createElement('span')
    const teile = [MUSKELN[uebung.muskel], GERAETE[uebung.geraet]]
    if (uebung.geraet === 'kurzhantel' && uebung.art === 'gewicht') teile.push('Gewicht einer Hantel')
    const li = document.createElement('li')
    if (eigene.includes(uebung)) teile.push('Eigene')
    if (auswahl) {
      const taste = document.createElement('button')
      taste.type = 'button'
      taste.dataset.id = uebung.id
      taste.append(name, angaben)
      taste.addEventListener('click', () => beiWahl(uebung.id, auswahl))
      li.append(taste)
    } else if (eigene.includes(uebung)) {
      // Nur eigene lassen sich ändern, darum sind nur sie antippbar.
      const link = document.createElement('a')
      link.href = '#uebung-name'
      link.append(name, angaben)
      link.addEventListener('click', () => {
        gewaehlt = uebung
        namensfehler.textContent = ''
        umbenennen.elements.name.value = uebung.name
      })
      li.append(link)
    } else li.append(name, angaben)
    angaben.textContent = teile.join(' · ')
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

  // Die Adresse entscheidet, wofür die Liste da ist. So stimmt es auch nach dem Neuladen.
  function stelleEin(adresse) {
    const jetzt = adresse === '#uebung-dazu' ? 'training' : adresse.startsWith('#verlauf-uebung/') ? 'verlauf' : adresse === '#uebung-neu' ? auswahl : ''
    if (auswahl === 'verlauf' || jetzt === 'verlauf') zurueckZurListe = jetzt === 'verlauf' && adresse !== '#uebung-neu' ? adresse : zurueckZurListe
    if (jetzt === auswahl) return
    auswahl = jetzt
    text.value = ''
    muskel.value = ''
    hinweis.textContent = ''
    for (const id of ['uebungen', 'uebung-neu']) feld(id).dataset.reiter = auswahl || 'mehr'
    feld('titel-uebungen').textContent = auswahl ? 'Übung hinzufügen' : 'Übungen'
    const raus = document.querySelector('#uebungen .zurueck')
    raus.href = { training: '#training', verlauf: zurueckZurListe.replace('-uebung/', '-training/') }[auswahl] ?? '#mehr'
    raus.textContent = { training: '‹ Training', verlauf: '‹ Verlauf' }[auswahl] ?? '‹ Mehr'
    document.querySelector('#uebung-neu .zurueck').href = { training: '#uebung-dazu', verlauf: zurueckZurListe }[auswahl] ?? '#uebungen'
    zeige()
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

  function lehneAb(grund, ziel, wohin = fehler) {
    wohin.textContent = grund
    ziel?.focus()
  }

  // Was gegen den Namen spricht, sonst nichts. `ausser`: die Übung, die ihn schon trägt.
  function einwand(name, ausser) {
    if (!name) return 'Gib der Übung einen Namen.'
    const schonDa = [...UEBUNGEN, ...eigene].find((u) => !u.archiviert && u.id !== ausser && gleich(u.name, name))
    return schonDa && `„${schonDa.name}“ gibt es schon.`
  }

  async function benenneUm(ereignis) {
    ereignis.preventDefault()
    const eingabe = umbenennen.elements.name
    const sauber = eingabe.value.trim()
    const grund = einwand(sauber, gewaehlt.id)
    namensfehler.textContent = ''
    if (grund) return lehneAb(grund, eingabe, namensfehler)
    const taste = umbenennen.querySelector('.haupt')
    taste.disabled = true
    try {
      const neu = await speicher.benenneUebungUm(gewaehlt.id, sauber)
      eigene = eigene.map((u) => (u.id === neu.id ? neu : u))
      // Passt die Suche nicht mehr zum neuen Namen, wäre die Übung sonst verschwunden.
      if (!finde().includes(neu)) text.value = sauber
      zeige()
      location.replace('#uebungen')
    } catch (problem) {
      lehneAb(problem.message, null, namensfehler)
    } finally {
      taste.disabled = false
    }
  }

  async function setzeArchiviert(uebung, archiviert) {
    await speicher.archiviereUebung(uebung.id, archiviert)
    eigene = eigene.map((u) => (u.id === uebung.id ? { ...u, archiviert } : u))
    zeige()
  }

  async function blendeAus() {
    const uebung = gewaehlt
    const taste = feld('ausblenden')
    namensfehler.textContent = ''
    taste.disabled = true
    try {
      await setzeArchiviert(uebung, true)
      const zurueck = document.createElement('button')
      zurueck.type = 'button'
      zurueck.textContent = 'Rückgängig'
      zurueck.addEventListener('click', async () => {
        try {
          await setzeArchiviert(uebung, false)
          hinweis.textContent = `„${uebung.name}“ ist wieder da.`
          feld('titel-uebungen').focus({ preventScroll: true })
        } catch (problem) {
          hinweis.replaceChildren(problem.message, zurueck)
        }
      })
      hinweis.replaceChildren(`„${uebung.name}“ ist ausgeblendet.`, zurueck)
      location.replace('#uebungen')
    } catch (problem) {
      lehneAb(problem.message, null, namensfehler)
    } finally {
      taste.disabled = false
    }
  }

  async function speichere(ereignis) {
    ereignis.preventDefault()
    const { name, muskel: haupt, geraet, art } = Object.fromEntries(new FormData(formular))
    const sauber = name.trim()
    const grund = einwand(sauber)
    fehler.textContent = ''
    if (grund) return lehneAb(grund, formular.name)
    if (!haupt) return lehneAb('Wähle den Muskel aus.', formular.muskel)
    const taste = formular.querySelector('button')
    taste.disabled = true
    try {
      // Ausgeblendet und sonst gleich: wieder zeigen, damit der alte Verlauf dazugehört.
      const alte = eigene.find((u) => u.archiviert && gleich(u.name, sauber) && u.muskel === haupt && u.geraet === geraet && u.art === art)
      if (alte) await setzeArchiviert(alte, false)
      const neue = alte ?? await speicher.legeUebungAn({ name: sauber, muskel: haupt, geraet, art })
      if (!alte) eigene.push(neue)
      hinweis.textContent = alte ? `„${alte.name}“ war ausgeblendet und ist wieder da.` : ''
      formular.reset()
      if (auswahl) return beiWahl(neue.id, auswahl)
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
  umbenennen.addEventListener('submit', benenneUm)
  feld('ausblenden').addEventListener('click', blendeAus)
  // Nach dem Neuladen ist keine Übung mehr gewählt.
  if (location.hash === '#uebung-name') location.replace('#uebungen')
  feld('neu-oeffnen').addEventListener('click', () => {
    fehler.textContent = ''
    if (finde().length === 0) formular.name.value = text.value.trim()
  })
  zeige()
  return { lade, stelleEin, waehltAus: () => auswahl, finde: (id) => [...UEBUNGEN, ...eigene].find((u) => u.id === id) }
}
