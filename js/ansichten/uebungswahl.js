// Übungen suchen, nach Muskel filtern, eigene anlegen, umbenennen und ausblenden.
// Dieselbe Liste dient unter „Mehr“ zum Ansehen, im Training, im Verlauf und für Workouts zum Auswählen.
import { speicher } from '../speicher.js'
import { aehnliche, suche } from '../suche.js'
import { ARTEN, BEREICHE, GERAETE, MUSKELN, UEBUNGEN } from '../uebungen.js'
import { bau } from './teile.js'
import { zeigeUebung } from './uebungsseite.js'

const feld = (id) => document.getElementById(id)
const gleich = (a, b) => a.localeCompare(b, 'de', { sensitivity: 'accent' }) === 0

function fuelle(auswahl, werte) {
  for (const [wert, text] of Object.entries(werte)) auswahl.add(new Option(text, wert))
}

// Wofür die Liste da ist, steht in der Adresse. So stimmt es auch nach dem Neuladen.
const zweckVon = (adresse) => (adresse === '#uebung-dazu' ? 'training' : adresse.startsWith('#uebung-tauschen/') ? 'tausch' : /^#(verlauf|workout)-uebung\//.exec(adresse)?.[1] ?? '')
const REITER = { training: 'training', tausch: 'training', workout: 'training', verlauf: 'verlauf' }

export function uebungswahl({ beiWahl, imTraining }) {
  const text = feld('suchtext')
  const zahl = feld('trefferzahl')
  const formular = feld('neu')
  const fehler = feld('neu-fehler')
  const umbenennen = feld('umbenennen')
  const namensfehler = feld('name-fehler')
  const speicherfehler = feld('speicherfehler')
  const hinweis = feld('ausgeblendet')
  let auswahl = '' // 'training', 'tausch', 'verlauf' oder 'workout': Tippen wählt die Übung dafür
  let zurueckZurListe = '' // Adresse der Auswahl, bei Verlauf und Workout samt Kennung
  let eigene = []
  let zuletzt = []
  let gewaehlt = null // die eigene Übung, die gerade geändert wird
  let bereich = '' // Kennung aus BEREICHE, leer heißt alle
  let offen = null // Kennung der Übung, deren Seite zu sehen ist
  let stelle = 0 // wo die Liste stand, bevor eine Seite aufging

  const finde = (wo = bereich) =>
    suche([...UEBUNGEN, ...eigene], text.value, { muskel: BEREICHE[wo]?.muskeln, zuletzt, geraete: GERAETE })
  const nachKennung = (id) => [...UEBUNGEN, ...eigene].find((u) => u.id === id)

  // Die Übung, die beim Tauschen Platz macht. Ihre Kennung steht in der Adresse.
  function getauschte() {
    try { return auswahl === 'tausch' ? decodeURIComponent(zurueckZurListe.split('/')[1]) : null } catch { return null }
  }

  function zeile(uebung, mitMuskel) {
    const teile = [GERAETE[uebung.geraet]]
    if (mitMuskel) teile.unshift(MUSKELN[uebung.muskel])
    if (eigene.includes(uebung)) teile.push('Eigene')
    const inhalt = [bau('b', { textContent: uebung.name }), bau('span', { textContent: teile.join(' · ') })]
    const ansehen = bau('a', { href: `#uebung/${encodeURIComponent(uebung.id)}`, onclick() { stelle = scrollY } })
    if (!auswahl) {
      ansehen.append(...inhalt)
      return bau('li', {}, ansehen)
    }
    // Beim Auswählen nimmt der Tipp die Übung auf. Das „i“ daneben zeigt sie nur.
    const taste = bau('button', { type: 'button', onclick: () => beiWahl(uebung.id, auswahl) }, ...inhalt)
    taste.dataset.id = uebung.id
    ansehen.className = 'info'
    ansehen.setAttribute('aria-label', `${uebung.name} ansehen`)
    return bau('li', { className: 'mit-info' }, taste, ansehen)
  }

  function nichtsGefunden() {
    return bereich && finde('').length
      ? `Nichts gefunden bei „${BEREICHE[bereich].name}“. Tipp oben auf „Alle“.`
      : 'Nichts gefunden. Leg die Übung selbst an.'
  }

  // Beim Suchen zählt die beste Übereinstimmung, sonst ordnen die Muskeln die Liste.
  function gruppen(treffer) {
    if (text.value.trim()) return [['', treffer, true]]
    const nur = BEREICHE[bereich]?.muskeln
    const alle = (nur ?? Object.keys(MUSKELN)).map((m) => [MUSKELN[m], treffer.filter((u) => u.muskel === m), false])
    if (nur) alle.push([BEREICHE[bereich].helfend, treffer.filter((u) => !nur.includes(u.muskel)), true])
    else if (auswahl === 'tausch') {
      const alte = nachKennung(getauschte())
      if (alte) alle.unshift([`Ähnlich wie ${alte.name}`, aehnliche(alte, treffer, { ausser: imTraining(), zuletzt }).slice(0, 6), false])
    } else alle.unshift(['Zuletzt benutzt', treffer.filter((u) => zuletzt.includes(u.id)).slice(0, 5), true])
    return alle.filter(([, uebungen]) => uebungen.length)
  }

  function zeige() {
    const treffer = finde()
    zahl.textContent = treffer.length === 0 ? nichtsGefunden() : treffer.length === 1 ? '1 Übung' : `${treffer.length} Übungen`
    feld('treffer').replaceChildren(...gruppen(treffer).flatMap(([name, uebungen, mitMuskel]) => [
      ...(name ? [bau('h2', { textContent: name })] : []),
      bau('ul', { className: 'liste' }, ...uebungen.map((u) => zeile(u, mitMuskel)))]))
    for (const taste of feld('muskelwahl').children) taste.setAttribute('aria-pressed', String(taste.value === bereich))
  }

  const waehleBereich = (neuer) => {
    bereich = neuer
    zeige()
  }

  // --- Seite einer Übung -----------------------------------------------------------
  function oeffneSeite(adresse) {
    const [seite, ...kennungen] = adresse.split('/')
    const kennung = kennungen.at(-1)
    offen = null
    if (!kennung || !['#uebung', '#training-uebung', '#workout-anleitung'].includes(seite)) return
    try { offen = decodeURIComponent(kennung) } catch { offen = '' }
    // Aus dem Training oder einem Workout heraus wird nur nachgesehen, nichts gewählt.
    const [ziel, wohin] = { '#training-uebung': ['#training', '‹ Training'], '#workout-anleitung': [`#workout/${kennungen[0]}`, '‹ Workout'] }[seite]
      ?? [auswahl ? zurueckZurListe : '#uebungen', '‹ Übungen']
    feld('uebung').dataset.reiter = seite === '#uebung' ? REITER[auswahl] ?? 'mehr' : 'training'
    const raus = document.querySelector('#uebung .zurueck')
    raus.href = ziel
    raus.textContent = wohin
    zeichneSeite()
  }

  function zeichneSeite() {
    const uebung = nachKennung(offen)
    feld('titel-uebung').textContent = uebung?.name ?? 'Übung'
    const inhalt = feld('uebung-inhalt')
    if (!uebung) return inhalt.replaceChildren(bau('p', { textContent: 'Diese Übung gibt es nicht.' }))
    const unten = []
    if (feld('uebung').dataset.reiter === 'mehr' && eigene.includes(uebung) && !uebung.archiviert) {
      unten.push(bau('a', { className: 'neben', id: 'uebung-aendern', href: '#uebung-name', textContent: 'Name ändern oder ausblenden', onclick() {
        gewaehlt = uebung
        namensfehler.textContent = ''
        umbenennen.elements.name.value = uebung.name
      } }))
    }
    if (auswahl) {
      unten.push(bau('button', { type: 'button', className: 'haupt', id: 'uebung-nehmen', textContent: auswahl === 'tausch' ? 'Dagegen tauschen' : 'Hinzufügen', onclick: () => beiWahl(uebung.id, auswahl) }))
    }
    zeigeUebung(inhalt, uebung, ...unten)
  }

  function stelleEin(adresse) {
    const zweck = zweckVon(adresse)
    if (zweck) zurueckZurListe = adresse
    // „Eigene Übung“ und die Seite einer Übung gehören zu der Auswahl, aus der sie kommen.
    const jetzt = adresse === '#uebung-neu' || adresse.startsWith('#uebung/') ? auswahl : zweck
    if (jetzt === auswahl) return oeffneSeite(adresse)
    auswahl = jetzt
    text.value = ''
    bereich = ''
    hinweis.textContent = ''
    for (const id of ['uebungen', 'uebung-neu']) feld(id).dataset.reiter = REITER[auswahl] ?? 'mehr'
    feld('titel-uebungen').textContent = auswahl === 'tausch' ? 'Übung tauschen' : auswahl ? 'Übung hinzufügen' : 'Übungen'
    const raus = document.querySelector('#uebungen .zurueck')
    raus.href = { training: '#training', tausch: '#ordnen', verlauf: zurueckZurListe.replace('-uebung/', '-training/'), workout: zurueckZurListe.replace('-uebung/', '/') }[auswahl] ?? '#mehr'
    raus.textContent = { training: '‹ Training', tausch: '‹ Übersicht', verlauf: '‹ Verlauf', workout: '‹ Workout' }[auswahl] ?? '‹ Mehr'
    document.querySelector('#uebung-neu .zurueck').href = auswahl ? zurueckZurListe : '#uebungen'
    zeige()
    oeffneSeite(adresse)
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
      if (offen !== null) zeichneSeite()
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
      bereich = ''
      zeige()
      // Ersetzt das Formular im Verlauf, damit „Zurück“ nicht wieder dorthin führt.
      location.replace('#uebungen')
    } catch (grund) {
      lehneAb(grund.message)
    } finally {
      taste.disabled = false
    }
  }

  feld('muskelwahl').replaceChildren(...[['', { name: 'Alle' }], ...Object.entries(BEREICHE)].map(([kennung, { name }]) =>
    bau('button', { type: 'button', value: kennung, textContent: name, onclick: () => waehleBereich(kennung) })))
  fuelle(formular.muskel, MUSKELN)
  fuelle(formular.geraet, GERAETE)
  fuelle(formular.art, ARTEN)
  text.addEventListener('input', zeige)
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
  return { lade, stelleEin, zeige, getauschte, waehltAus: () => auswahl, finde: nachKennung,
    // Von der Seite einer Übung geht es an dieselbe Stelle der Liste zurück.
    nimmStelle(adresse) {
      const wohin = adresse === '#uebungen' || zweckVon(adresse) ? stelle : 0
      if (!adresse.startsWith('#uebung/')) stelle = 0
      return wohin
    } }
}
