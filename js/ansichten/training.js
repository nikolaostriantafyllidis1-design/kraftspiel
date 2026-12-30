// Ansicht des laufenden Trainings: immer genau ein Satz groß im Bild.
// Regelnummern beziehen sich auf Abschnitt 5 im Umsetzungsplan.
import { anzahlSaetze, leseKg, leseSek, leseWdh, letztesMal, vorschlag } from '../rechnen.js'
import { neueId, speicher } from '../speicher.js'
import { GERAETE } from '../uebungen.js'

const FELDER = {
  kg: { lese: leseKg, tastatur: 'decimal', schritt: 2.5, von: 0, name: 'Gewicht', hilfe: 'Nur Zahlen wie 82,5' },
  wdh: { lese: leseWdh, tastatur: 'numeric', schritt: 1, von: 1, name: 'Wiederholungen', hilfe: 'Ganze Zahl von 1 bis 999' },
  sek: { lese: leseSek, tastatur: 'numeric', schritt: 5, von: 1, name: 'Sekunden', hilfe: 'Ganze Zahl von 1 bis 3600' },
}
const FELDER_JE_ART = { gewicht: ['kg', 'wdh'], koerpergewicht: ['kg', 'wdh'], zeit: ['sek'] }
const PFLICHT_JE_ART = { gewicht: ['kg', 'wdh'], koerpergewicht: ['wdh'], zeit: ['sek'] }
const SPERRE_MS = 500

const zahlText = (wert) => (wert === null || wert === undefined ? '' : String(wert).replace('.', ','))
const istKurzhantel = (uebung) => uebung.geraet === 'kurzhantel'

function bau(art, eigenschaften = {}, ...kinder) {
  const element = Object.assign(document.createElement(art), eigenschaften)
  element.append(...kinder)
  return element
}

// Der Reiter „Training“: ohne laufendes Training die Taste zum Starten, sonst die Sätze.
// `oeffneWahl` zeigt die Übungsliste, die gewählte Übung kommt über `nimmUebungAuf` zurück.
export function trainingsansicht({ findeUebung, oeffneWahl, beiStart }) {
  const ruhe = document.getElementById('kein-training')
  const behaelter = document.getElementById('laufendes')
  const ueberschrift = document.getElementById('titel-training')
  const starten = document.getElementById('training-starten')
  const startfehler = document.getElementById('start-fehler')
  let ansicht = null
  let letztesLaden = 0

  async function lade() {
    const nr = ++letztesLaden
    let training = null
    let fertige = []
    try {
      [training, fertige] = await Promise.all([speicher.leseLaufendes(), speicher.leseFertige()])
    } catch {
      // Den Grund zeigt schon die Übungsliste, für alle Bereiche sichtbar. Ein Training bleibt dabei stehen.
      if (ansicht) return
    }
    if (nr !== letztesLaden) return
    ansicht?.schliesse()
    ansicht = training && zeigeTraining({ behaelter, training, fertige, findeUebung, oeffneWahl })
    ruhe.hidden = Boolean(training)
    // Während des Trainings zählt jede Zeile auf dem Schirm.
    ueberschrift.classList.toggle('nur-vorlesen', Boolean(training))
  }

  starten.addEventListener('click', async () => {
    starten.disabled = true
    startfehler.textContent = ''
    try {
      await speicher.starteTraining({
        id: neueId(), name: '', planId: null, start: Date.now(), ende: null, status: 'laeuft', notiz: '', uebungen: [],
      })
      await lade()
      behaelter.querySelector('.haupt')?.focus()
      beiStart()
    } catch (fehler) {
      startfehler.textContent = fehler.message
    } finally {
      starten.disabled = false
    }
  })

  return {
    lade,
    laeuft: () => Boolean(ansicht),
    nimmUebungAuf: (id) => ansicht?.nimmUebungAuf(id),
    // Alte Werte und Übungsnamen können sich in den anderen Reitern geändert haben.
    auffrischen: () => ansicht?.auffrischen(),
  }
}

function zeigeTraining({
  behaelter, training, fertige, findeUebung, oeffneWahl,
  beiHaken = () => {}, beiHakenZurueck = () => {}, jetzt = Date.now, // Anschluss für Paket 9
}) {
  let a = 0 // gewählte Übung
  let b = 0 // gewählter Satz
  let gesperrtBis = 0
  let artGesperrtBis = 0
  let gemerkt = null // Haken, der beim Leeren wegfiel und beim Neufüllen zurückkommt
  let letzteSicherung = 0
  const ungueltig = new Map() // Satz und Feld -> Text, der keine gültige Zahl ist
  const markiert = new Set()

  // --- Aufbau, nur einmal ---------------------------------------------------
  const stoerung = bau('p', { className: 'stoerung', hidden: true })
  stoerung.setAttribute('role', 'alert')
  const hinzu = bau('button', { type: 'button', className: 'hinzu', textContent: 'Übung hinzufügen' })
  const vor = bau('button', { type: 'button', textContent: '‹' })
  const nach = bau('button', { type: 'button', textContent: '›' })
  vor.setAttribute('aria-label', 'Vorige Übung')
  nach.setAttribute('aria-label', 'Nächste Übung')
  const name = bau('h2')
  const geraet = bau('p')
  const wahl = bau('div', { className: 'wahl' }, vor, bau('div', {}, name, geraet), nach)
  const kacheln = bau('div', { className: 'kacheln' })
  const artTaste = bau('button', { type: 'button', className: 'art' }, bau('b'), bau('span'))
  const zeilen = Object.fromEntries(Object.keys(FELDER).map((feld) => [feld, baueZeile(feld)]))
  const ohneTaste = bau('button', { type: 'button', className: 'ohne', textContent: 'Ohne Zusatzgewicht' })
  const zahlen = bau('div', { className: 'zahlen' }, zeilen.kg.zeile, ohneTaste, zeilen.wdh.zeile, zeilen.sek.zeile)
  const alt = bau('p', { className: 'alt' })
  const haupt = bau('button', { type: 'button', className: 'haupt' })
  const status = bau('p', { className: 'status' })
  status.setAttribute('role', 'status')
  const leer = bau('p', { className: 'leer', textContent: 'Noch keine Übung. Füg deine erste hinzu.' })
  const satzTeil = bau('div', { className: 'satzteil' }, wahl, kacheln, artTaste, zahlen, alt)
  const lauf = bau('div', { className: 'lauf' }, stoerung,
    bau('div', { className: 'kopf' }, hinzu), leer, satzTeil, status, haupt)
  behaelter.replaceChildren(lauf)

  function baueZeile(feld) {
    const { tastatur, name: feldName } = FELDER[feld]
    const minus = bau('button', { type: 'button', textContent: '−' })
    const plus = bau('button', { type: 'button', textContent: '+' })
    minus.setAttribute('aria-label', `${feldName}: weniger`)
    plus.setAttribute('aria-label', `${feldName}: mehr`)
    const eingabe = bau('input', { type: 'text', inputMode: tastatur, autocomplete: 'off', enterKeyHint: 'done' })
    eingabe.setAttribute('aria-label', feldName)
    const einheit = bau('span')
    const zeile = bau('div', { className: 'zeile' }, minus, bau('label', {}, eingabe, einheit), plus)
    zeile.dataset.feld = feld
    minus.onclick = () => aendereUm(feld, -1)
    plus.onclick = () => aendereUm(feld, 1)
    eingabe.onfocus = () => eingabe.select()
    eingabe.oninput = () => tippe(feld)
    eingabe.onblur = () => verlasse(feld)
    eingabe.onkeydown = (ereignis) => { if (ereignis.key === 'Enter') eingabe.blur() }
    return { zeile, eingabe, einheit }
  }

  // --- Zugriff --------------------------------------------------------------
  const eintrag = () => training.uebungen[a]
  const satzJetzt = () => eintrag().saetze[b]
  const uebungZu = (id) => findeUebung(id) ?? { id, name: 'Unbekannte Übung', geraet: '', art: 'gewicht' }
  const schluessel = (satz, feld) => `${satz.id} ${feld}`
  const letztes = (id) => letztesMal(fertige, id)
  const felderVon = (id) => FELDER_JE_ART[uebungZu(id).art]
  const pflichtVon = (id) => PFLICHT_JE_ART[uebungZu(id).art]
  const vorschlagFuer = (feld) => vorschlag(eintrag().saetze, b, feld, letztes(eintrag().uebungId))
  const neuerSatz = (art) => ({ id: neueId('satz-'), art, kg: null, wdh: null, sek: null, fertig: false, fertigUm: null })
  const ersterOffener = (stelle) => Math.max(0, training.uebungen[stelle].saetze.findIndex((s) => !s.fertig))

  function nummer(saetze, stelle) {
    if (saetze[stelle].art === 'aufwaermen') return 'W'
    return String(saetze.slice(0, stelle + 1).filter((s) => s.art !== 'aufwaermen').length)
  }

  // Erst weiter hinten suchen, dann von vorn. So gehen ausgelassene Sätze nicht unter.
  function naechsterOffener() {
    const alle = training.uebungen.flatMap((u, i) => u.saetze.map((s, j) => ({ i, j, offen: !s.fertig })))
    const hier = alle.findIndex((x) => x.i === a && x.j === b)
    return [...alle.slice(hier + 1), ...alle.slice(0, hier)].find((x) => x.offen) ?? null
  }

  // --- Speichern (Regel 1) --------------------------------------------------
  async function sichere() {
    const nr = ++letzteSicherung
    try {
      await speicher.speichereLaufendes(structuredClone(training))
      if (nr === letzteSicherung) stoerung.hidden = true
    } catch (fehler) {
      stoerung.textContent = `Nicht gespeichert. ${fehler.message}`
      stoerung.hidden = false
    }
  }

  // --- Eintragen (Regeln 6 und 8) -------------------------------------------
  function setze(feld, text) {
    const satz = satzJetzt()
    const stelle = schluessel(satz, feld)
    const gelesen = FELDER[feld].lese(text)
    satz[feld] = gelesen.ok ? gelesen.wert : null
    if (gelesen.ok || text.trim() === '') ungueltig.delete(stelle)
    else ungueltig.set(stelle, text)
    markiert.delete(stelle)
    pruefeHaken(satz)
    sichere()
  }

  function pruefeHaken(satz) {
    const id = eintrag().uebungId
    const vollstaendig = felderVon(id).every((f) => !ungueltig.has(schluessel(satz, f)))
      && pflichtVon(id).every((f) => satz[f] !== null)
    if (satz.fertig && !vollstaendig) {
      gemerkt = { id: satz.id, fertigUm: satz.fertigUm }
      Object.assign(satz, { fertig: false, fertigUm: null })
    } else if (!satz.fertig && vollstaendig && gemerkt?.id === satz.id) {
      Object.assign(satz, { fertig: true, fertigUm: gemerkt.fertigUm })
      gemerkt = null
    }
  }

  function tippe(feld) {
    setze(feld, zeilen[feld].eingabe.value)
    zeichne()
  }

  function verlasse(feld) {
    gemerkt = null
    const stelle = schluessel(satzJetzt(), feld)
    if (ungueltig.has(stelle)) markiert.add(stelle)
    zeichne()
  }

  // Mit einer ungültigen Eingabe wird nicht gerechnet, sie wird nur markiert.
  function aendereUm(feld, richtung) {
    const satz = satzJetzt()
    const stelle = schluessel(satz, feld)
    if (ungueltig.has(stelle)) {
      markiert.add(stelle)
      return zeichne()
    }
    const { von, lese } = FELDER[feld]
    const schritt = feld === 'kg' && istKurzhantel(uebungZu(eintrag().uebungId)) ? 2 : FELDER[feld].schritt
    const basis = satz[feld] ?? vorschlagFuer(feld)
    if (basis === null && richtung < 0) return
    const neu = Math.max(von, Math.round(((basis ?? 0) + richtung * schritt) * 100) / 100)
    if (!lese(zahlText(neu)).ok) return // über der Grenze bleibt der alte Wert stehen
    setze(feld, zahlText(neu))
    zeilen[feld].eingabe.value = zahlText(neu)
    zeichne()
  }

  // Regel 5: Für heute kein Zusatzgewicht. Eine eingetragene 0 geht vor dem Vorschlag vom letzten Mal.
  function lasseZusatzWeg() {
    const satz = satzJetzt()
    ungueltig.delete(schluessel(satz, 'kg'))
    markiert.delete(schluessel(satz, 'kg'))
    satz.kg = 0
    for (const spaeter of eintrag().saetze.slice(b + 1)) if (!spaeter.fertig && spaeter.kg === null) spaeter.kg = 0
    pruefeHaken(satz)
    zeilen.kg.eingabe.value = '0'
    sichere()
    zeichne()
  }

  function hake() {
    if (performance.now() < gesperrtBis) return
    const { uebungId, pauseSek } = eintrag()
    const satz = satzJetzt()
    gemerkt = null
    if (satz.fertig) {
      Object.assign(satz, { fertig: false, fertigUm: null })
      sichere()
      beiHakenZurueck({ uebungId, satzId: satz.id })
      zeichne()
    } else {
      const werte = {}
      const fehlend = []
      for (const feld of felderVon(uebungId)) {
        const falsch = ungueltig.has(schluessel(satz, feld))
        werte[feld] = satz[feld] ?? vorschlagFuer(feld)
        if (falsch || (werte[feld] === null && pflichtVon(uebungId).includes(feld))) fehlend.push(feld)
      }
      if (fehlend.length) {
        for (const feld of fehlend) markiert.add(schluessel(satz, feld))
        zeichne()
        return zeilen[fehlend[0]].eingabe.focus()
      }
      Object.assign(satz, werte, { fertig: true, fertigUm: jetzt() })
      sichere()
      beiHaken({ uebungId, satzId: satz.id, pauseSek })
      const ziel = naechsterOffener()
      if (ziel) gehe(ziel.i, ziel.j)
      else zeichne()
    }
    gesperrtBis = performance.now() + SPERRE_MS // ab dem Ende der Arbeit
  }

  // Aufwärmsatz (Regel 7): eigene Taste mit der Satznummer, die Kacheln wählen nur aus.
  function wechsleArt() {
    if (performance.now() < artGesperrtBis) return
    const satz = satzJetzt()
    satz.art = satz.art === 'aufwaermen' ? 'normal' : 'aufwaermen'
    sichere()
    zeichne()
    artGesperrtBis = performance.now() + SPERRE_MS
  }

  // --- Übungen (Regel 3) ----------------------------------------------------
  function nimmUebungAuf(uebungId) {
    const vorhanden = training.uebungen.findIndex((u) => u.uebungId === uebungId)
    if (vorhanden >= 0) {
      gehe(vorhanden, ersterOffener(vorhanden))
      status.textContent = 'Diese Übung ist schon dabei.'
      return
    }
    const arten = letztes(uebungId).aufwaermen.map(() => 'aufwaermen')
    while (arten.length < anzahlSaetze(fertige, uebungId)) arten.push('normal')
    training.uebungen.push({ uebungId, pauseSek: null, notiz: '', saetze: arten.map(neuerSatz) })
    sichere()
    gehe(training.uebungen.length - 1, 0)
  }

  function neuerSatzDazu() {
    const { saetze } = eintrag()
    saetze.push(neuerSatz('normal'))
    sichere()
    gehe(a, saetze.length - 1)
  }

  function gehe(uebung, satz) {
    if (lauf.contains(document.activeElement)) document.activeElement.blur()
    a = uebung
    b = satz
    status.textContent = ''
    zeichne()
    kacheln.children[b]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  // --- Zeichnen: Elemente bleiben stehen, nur ihr Inhalt ändert sich ---------
  function satzText(satz, art) {
    if (art === 'zeit') return `${zahlText(satz.sek)} s`
    if (art === 'koerpergewicht') return satz.kg ? `+${zahlText(satz.kg)} × ${satz.wdh}` : `${satz.wdh} Wdh.`
    return `${zahlText(satz.kg)} × ${satz.wdh}`
  }

  function zeichneKacheln(saetze, art) {
    while (kacheln.children.length > saetze.length + 1) kacheln.firstChild.remove()
    while (kacheln.children.length < saetze.length + 1) kacheln.prepend(bau('button', { type: 'button' }, bau('b'), bau('span')))
    saetze.forEach((satz, i) => {
      const kachel = kacheln.children[i]
      const nr = nummer(saetze, i)
      kachel.className = satz.fertig ? 'fertig' : ''
      kachel.firstChild.textContent = `${nr === 'W' ? 'W' : `Satz ${nr}`}${satz.fertig ? ' ✓' : ''}`
      kachel.lastChild.textContent = satz.fertig ? satzText(satz, art) : 'offen'
      kachel.setAttribute('aria-current', String(i === b))
      kachel.onclick = () => { if (i !== b) gehe(a, i) }
    })
    const dazu = kacheln.lastChild
    dazu.className = 'dazu'
    dazu.firstChild.textContent = '+'
    dazu.lastChild.textContent = 'Satz'
    dazu.removeAttribute('aria-current')
    dazu.onclick = neuerSatzDazu
  }

  function einheitText(feld, uebung, satz) {
    if (markiert.has(schluessel(satz, feld))) return ungueltig.has(schluessel(satz, feld)) ? FELDER[feld].hilfe : 'Hier fehlt eine Zahl'
    const einheit = { kg: 'kg', wdh: 'Wdh.', sek: 'Sekunden' }[feld]
    const genau = feld !== 'kg' ? einheit
      : uebung.art === 'koerpergewicht' ? 'kg zusätzlich'
        : istKurzhantel(uebung) ? 'kg, eine Hantel' : einheit
    return satz[feld] === null && !ungueltig.has(schluessel(satz, feld)) && vorschlagFuer(feld) !== null ? `${genau}, Vorschlag` : genau
  }

  function zeichneZeile(feld, uebung, satz) {
    const { zeile, eingabe, einheit } = zeilen[feld]
    zeile.hidden = !FELDER_JE_ART[uebung.art].includes(feld)
    if (zeile.hidden) return
    // Im Feld mit dem Cursor bleibt der getippte Text unberührt.
    const text = ungueltig.get(schluessel(satz, feld)) ?? zahlText(satz[feld])
    if (document.activeElement !== eingabe && eingabe.value !== text) eingabe.value = text
    eingabe.placeholder = zahlText(vorschlagFuer(feld)) || '–'
    const fehlt = markiert.has(schluessel(satz, feld))
    zeile.classList.toggle('fehlt', fehlt)
    eingabe.setAttribute('aria-invalid', String(fehlt))
    const breite = [...(eingabe.value || eingabe.placeholder)].reduce((n, z) => n + (/\d/.test(z) ? 1 : 0.5), 0)
    eingabe.style.setProperty('--passt', Math.min(1, 3.9 / breite))
    einheit.textContent = einheitText(feld, uebung, satz)
  }

  function letztesText(uebung, satz, saetze) {
    const stelle = saetze.slice(0, b).filter((s) => s.art === satz.art).length
    const damals = letztes(uebung.id)[satz.art][stelle]
    return `Letztes Mal ${damals ? satzText(damals, uebung.art) : '–'}`
  }

  function zeichne() {
    const hatUebung = training.uebungen.length > 0
    leer.hidden = hatUebung
    satzTeil.hidden = !hatUebung
    hinzu.hidden = !hatUebung
    if (!hatUebung) {
      haupt.textContent = 'Übung hinzufügen'
      return
    }
    const { uebungId, saetze } = eintrag()
    const uebung = uebungZu(uebungId)
    const satz = satzJetzt()
    const nr = nummer(saetze, b)
    name.textContent = uebung.name
    geraet.textContent = [GERAETE[uebung.geraet], `Übung ${a + 1} von ${training.uebungen.length}`].filter(Boolean).join(', ')
    vor.disabled = a === 0
    nach.disabled = a === training.uebungen.length - 1
    zeichneKacheln(saetze, uebung.art)
    artTaste.firstChild.textContent = nr === 'W' ? 'Aufwärmsatz' : `Satz ${nr}`
    artTaste.lastChild.textContent = nr === 'W' ? 'Wieder normal' : 'Zum Aufwärmsatz machen'
    for (const feld of Object.keys(FELDER)) zeichneZeile(feld, uebung, satz)
    ohneTaste.hidden = uebung.art !== 'koerpergewicht'
    ohneTaste.disabled = !ohneTaste.hidden && !(satz.kg ?? vorschlagFuer('kg')) && !ungueltig.has(schluessel(satz, 'kg'))
    alt.textContent = letztesText(uebung, satz, saetze)
    haupt.classList.toggle('abgehakt', satz.fertig)
    haupt.textContent = satz.fertig ? 'Haken zurücknehmen' : `✓ ${nr === 'W' ? 'Aufwärmsatz' : `Satz ${nr}`} fertig`
    if (training.uebungen.every((u) => u.saetze.every((s) => s.fertig))) status.textContent = 'Alle Sätze sind fertig.'
    else if (status.textContent === 'Alle Sätze sind fertig.') status.textContent = ''
  }

  // --- Tasten ---------------------------------------------------------------
  // Der Tipp nimmt dem Feld nicht den Cursor. Sonst klappt die Tastatur zu und die Taste rutscht weg.
  for (const taste of lauf.querySelectorAll('.zeile button, .ohne, .haupt')) taste.onmousedown = (ereignis) => ereignis.preventDefault()
  haupt.onclick = () => (training.uebungen.length ? hake() : oeffneWahl())
  hinzu.onclick = () => oeffneWahl()
  ohneTaste.onclick = lasseZusatzWeg
  artTaste.onclick = wechsleArt
  vor.onclick = () => gehe(a - 1, ersterOffener(a - 1))
  nach.onclick = () => gehe(a + 1, ersterOffener(a + 1))

  // Bei offener Tastatur bleibt die Haken-Taste darüber sichtbar.
  const sicht = window.visualViewport
  const passeAn = () => lauf.style.setProperty('--tastatur', `${Math.max(0, Math.round(innerHeight - sicht.height - sicht.offsetTop))}px`)
  sicht?.addEventListener('resize', passeAn)
  sicht?.addEventListener('scroll', passeAn)

  // Nach dem Neuladen steht der erste offene Satz da.
  const start = training.uebungen.findIndex((u) => u.saetze.some((s) => !s.fertig))
  if (training.uebungen.length) a = start >= 0 ? start : training.uebungen.length - 1
  if (training.uebungen.length) b = start >= 0 ? ersterOffener(a) : eintrag().saetze.length - 1
  zeichne()

  return {
    nimmUebungAuf,
    async auffrischen() {
      fertige = await speicher.leseFertige().catch(() => fertige)
      zeichne()
      kacheln.children[b]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    },
    schliesse() {
      sicht?.removeEventListener('resize', passeAn)
      sicht?.removeEventListener('scroll', passeAn)
      lauf.remove()
    },
  }
}
