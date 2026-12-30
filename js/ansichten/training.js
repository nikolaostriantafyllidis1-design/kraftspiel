// Ansicht des laufenden Trainings: immer genau ein Satz groß im Bild.
// Regelnummern beziehen sich auf Abschnitt 5 im Umsetzungsplan.
import { danach, leererSatz, neuesTraining, tauscheUebung, trainingAus, uebungFuersTraining } from '../ablauf-regeln.js'
import { letztesMal, vorschlag } from '../rechnen.js'
import { alsUhr, erstellePausenuhr, erstelleTon, erstelleWachhalter } from '../pausenuhr.js'
import { neueId, speicher, VORGABEN } from '../speicher.js'
import { GERAETE } from '../uebungen.js'
import { abschlussansicht } from './abschluss.js'
import { einstellenansicht } from './einstellen.js'
import { FELDER, FELDER_JE_ART, PFLICHT_JE_ART } from './felder.js'
import { ordnenansicht } from './ordnen.js'
import { bau, satzName, satzNummer, satzText, zahlText } from './teile.js'

const SPERRE_MS = 500

const istKurzhantel = (uebung) => uebung.geraet === 'kurzhantel'

// Der Reiter „Training“: ohne laufendes Training die Taste zum Starten, sonst die Sätze.
// `oeffneWahl` zeigt die Übungsliste, die gewählte Übung kommt über `nimmUebungAuf` zurück.
export function trainingsansicht({ findeUebung, oeffneWahl, beiWechsel, beiStart, beiGespeichert }) {
  const ruhe = document.getElementById('kein-training')
  const behaelter = document.getElementById('laufendes')
  const ueberschrift = document.getElementById('titel-training')
  const starten = document.getElementById('training-starten')
  const startfehler = document.getElementById('start-fehler')
  const starthinweis = document.getElementById('start-hinweis')
  const vergessen = document.getElementById('vergessen')
  let ansicht = null
  let letztesLaden = 0
  let beendetUm = -Infinity
  const aktuelles = () => ansicht
  const nenne = (id) => findeUebung(id)?.name ?? 'Unbekannte Übung'
  const ordnen = ordnenansicht({ aktuelles, nenne, springe(id) {
    ansicht.springe(id)
    sperreKurz()
  } })

  // --- Pause (Regel 10) und Bildschirm an (Regel 11) ---
  let einstellungen = { ...VORGABEN }
  let darfSchreiben = false
  const ton = erstelleTon({ istAn: () => einstellungen.ton })
  const wachhalter = erstelleWachhalter()
  const pausenhinweis = document.getElementById('pausenhinweis')
  const uhrPlatz = bau('div')
  const uhr = erstellePausenuhr({
    behaelter: uhrPlatz, ton,
    speicher: {
      lies: async () => (await speicher.leseEinstellungen()).laufendePause,
      schreibe: (pause) => speicher.setzeEinstellungen({ laufendePause: pause }),
    },
    beiFehler: (fehler) => ansicht?.melde(fehler),
    // In den anderen Bereichen zeigt eine Zeile oben die Pause.
    beiAnzeige: (text) => { pausenhinweis.textContent = text },
  })

  // Was für diese Übung gilt: der gemerkte Wert, sonst der übliche.
  const werte = (id) => ({
    pauseSek: einstellungen.standardpauseSek,
    schrittKg: findeUebung(id)?.geraet === 'kurzhantel' ? 2 : 2.5,
    ...einstellungen.jeUebung[id],
  })
  function merke(id, neu) {
    einstellungen.jeUebung = { ...einstellungen.jeUebung, [id]: { ...einstellungen.jeUebung[id], ...neu } }
    ansicht.zeichne()
    return speicher.setzeEinstellungen({ jeUebung: einstellungen.jeUebung })
  }
  const einstellen = einstellenansicht({
    aktuelles, nenne, werte, merke,
    ton: () => einstellungen.ton,
    setzeTon(an) {
      einstellungen.ton = an
      return speicher.setzeEinstellungen({ ton: an })
    },
  })

  const abschluss = abschlussansicht({
    aktuelles, nenne,
    async beiEnde(meldung, gespeichert) {
      uhr.ueberspringe()
      ton.ruhe()
      ansicht?.schliesse()
      ansicht = null
      ordnen.vergiss()
      await lade()
      starthinweis.textContent = meldung
      if (gespeichert) await beiGespeichert(gespeichert)
      beendetUm = performance.now()
      beiWechsel()
    },
  })

  // Welcher der drei Zustände im Reiter steht: Ruhe, die Frage nach einem vergessenen Training oder die Sätze.
  function zeigeZustand() {
    const frage = abschluss.vergessen()
    ruhe.hidden = Boolean(ansicht)
    vergessen.hidden = !frage
    behaelter.hidden = frage
    if (ansicht && darfSchreiben && !frage) wachhalter.an()
    else wachhalter.aus()
    // Während des Trainings zählt jede Zeile auf dem Schirm.
    ueberschrift.classList.toggle('nur-vorlesen', Boolean(ansicht))
  }

  async function lade(darf = darfSchreiben) {
    darfSchreiben = darf
    const nr = ++letztesLaden
    let training = null
    let fertige = []
    try {
      [training, fertige, einstellungen] = await Promise.all([
        speicher.leseLaufendes(), speicher.leseFertige(), speicher.leseEinstellungen()])
    } catch {
      // Den Grund zeigt schon die Übungsliste, für alle Bereiche sichtbar. Ein Training bleibt dabei stehen.
      if (ansicht) return
    }
    if (nr !== letztesLaden) return
    ansicht?.schliesse()
    ansicht = training && zeigeTraining({ behaelter, training, fertige, findeUebung, oeffneWahl, uhrPlatz, werte,
      beiHaken: ({ uebungId, satzId }) => uhr.starte({ satzId, pauseSek: werte(uebungId).pauseSek }),
      beiHakenZurueck: ({ satzId }) => uhr.nimmZurueck(satzId),
      // Mit dem Satz ist auch der Haken weg, der die Pause gestartet hat.
      beiAenderung: (satzIds) => { if (!satzIds.has(uhr.laeuftFuer())) uhr.nimmZurueck(uhr.laeuftFuer()) },
    })
    if (training && darf) await uhr.lade((id) => training.uebungen.some((u) => u.saetze.some((s) => s.id === id && s.fertig)))
    else uhr.leere()
    zeigeZustand()
    ordnen.zeige(location.hash)
    einstellen.zeige(location.hash)
    abschluss.zeige(location.hash)
  }

  // Auch für „Wiederholen“ im Verlauf. Muss noch im Tipp aufgerufen werden, sonst gibt der Browser den Ton nicht frei.
  async function starte(training) {
    ton.bereite()
    await speicher.starteTraining(training)
    starthinweis.textContent = ''
    beiStart()
    abschluss.vergiss()
    await lade()
    beiWechsel()
  }

  // Ein Tipp auf ein Workout. Liefert false, wenn der Tipp noch zu etwas anderem gehörte.
  let startetGerade = false
  let nachStartBis = 0
  async function starteWorkout(workout) {
    if (startetGerade || performance.now() - beendetUm < SPERRE_MS) return false
    startetGerade = true
    try {
      ton.bereite() // noch im Tipp, nicht erst nach dem Lesen
      nachStartBis = Infinity
      const fertige = await speicher.leseFertige()
      await starte(trainingAus(workout, { neueId, jetzt: Date.now(), fertige, pauseFuer: (id) => werte(id).pauseSek }))
      behaelter.querySelector('.haupt')?.focus({ preventScroll: true })
      return true
    } finally {
      nachStartBis = performance.now() + SPERRE_MS
      startetGerade = false
    }
  }
  const sperreKurz = () => { nachStartBis = performance.now() + SPERRE_MS }
  // Hier lag eben noch das Workout, die Übersicht oder die Liste zum Tauschen. Ein Doppeltipp darf keinen Satz abhaken und keine Zahl ändern.
  behaelter.addEventListener('click', (ereignis) => {
    if (performance.now() >= nachStartBis) return
    ereignis.preventDefault()
    ereignis.stopPropagation()
  }, true)

  starten.addEventListener('click', async () => {
    // Eben lag hier noch „Beenden und speichern“. Ein Doppeltipp startet kein neues Training.
    if (performance.now() - beendetUm < SPERRE_MS) return
    starten.disabled = true
    startfehler.textContent = ''
    try {
      await starte(neuesTraining({ id: neueId(), jetzt: Date.now() }))
      behaelter.querySelector('.haupt')?.focus()
    } catch (fehler) {
      startfehler.textContent = fehler.message
    } finally {
      starten.disabled = false
    }
  })

  document.getElementById('fortsetzen').addEventListener('click', () => {
    abschluss.setzeFort()
    zeigeZustand()
    ansicht.auffrischen()
    behaelter.querySelector('.haupt').focus({ preventScroll: true })
  })
  // Das Handy holt die App oft nach Stunden so zurück, wie sie war, ohne neu zu laden.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') zeigeZustand()
  })

  return {
    lade,
    starte,
    starteWorkout,
    laeuft: () => Boolean(ansicht),
    nimmUebungAuf: (id) => ansicht?.nimmUebungAuf(id),
    tausche(alte, neue) {
      ansicht?.tausche(alte, neue)
      sperreKurz()
    },
    uebungen: () => ansicht?.training.uebungen.map((u) => u.uebungId) ?? [],
    // Alte Werte und Übungsnamen können sich in den anderen Reitern geändert haben.
    auffrischen() {
      if (!ansicht) return
      zeigeZustand()
      ansicht.auffrischen()
      ordnen.zeige(location.hash)
      einstellen.zeige(location.hash)
      abschluss.zeige(location.hash)
    },
  }
}

function zeigeTraining({
  behaelter, training, fertige, findeUebung, oeffneWahl, uhrPlatz, werte,
  beiHaken, beiHakenZurueck, beiAenderung, jetzt = Date.now,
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
  const ordnen = bau('a', { href: '#ordnen', textContent: 'Übersicht' })
  const beenden = bau('a', { href: '#beenden', textContent: 'Beenden' })
  const vor = bau('button', { type: 'button', textContent: '‹' })
  const nach = bau('button', { type: 'button', textContent: '›' })
  vor.setAttribute('aria-label', 'Vorige Übung')
  nach.setAttribute('aria-label', 'Nächste Übung')
  const name = bau('h2')
  const geraet = bau('p')
  const zurUebung = bau('a', { className: 'zur-uebung' }, name, geraet) // Tipp auf den Namen zeigt die Anleitung
  const wahl = bau('div', { className: 'wahl' }, vor, zurUebung, nach)
  const kacheln = bau('div', { className: 'kacheln' })
  const artTaste = bau('button', { type: 'button', className: 'art' })
  const zeilen = Object.fromEntries(Object.keys(FELDER).map((feld) => [feld, baueZeile(feld)]))
  const ohneTaste = bau('button', { type: 'button', className: 'ohne', textContent: 'Ohne Zusatzgewicht' })
  const zahlen = bau('div', { className: 'zahlen' }, zeilen.kg.zeile, ohneTaste, zeilen.wdh.zeile, zeilen.sek.zeile)
  const alt = bau('p', { className: 'alt' })
  const notiz = bau('p', { className: 'notiz' })
  const folgt = bau('p', { className: 'folgt' })
  const haupt = bau('button', { type: 'button', className: 'haupt' })
  const status = bau('p', { className: 'status' })
  status.setAttribute('role', 'status')
  const leer = bau('p', { className: 'leer', textContent: 'Noch keine Übung. Füg deine erste hinzu.' })
  const pausenwahl = bau('a', { className: 'pausenwahl', href: '#einstellen' }, bau('span'), bau('span', { textContent: 'Ändern' }))
  const satzTeil = bau('div', { className: 'satzteil' }, wahl, kacheln, bau('div', { className: 'vorher' }, alt, artTaste), notiz, zahlen, uhrPlatz, pausenwahl, folgt)
  const lauf = bau('div', { className: 'lauf' }, stoerung,
    bau('div', { className: 'kopf' }, hinzu, ordnen, beenden), leer, satzTeil, status, haupt)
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
  const vorschlagFuer = (feld, i = a, j = b) => vorschlag(training.uebungen[i].saetze, j, feld, letztes(training.uebungen[i].uebungId))
  const hatGewicht = (id) => felderVon(id).includes('kg')
  const ersterOffener = (stelle) => Math.max(0, training.uebungen[stelle].saetze.findIndex((s) => !s.fertig))

  // Was ein Haken eintragen würde: getippte Werte, sonst der graue Vorschlag. Dazu die Felder, die dafür fehlen.
  function werteFuer(i, j) {
    const { uebungId, saetze } = training.uebungen[i]
    const werte = {}
    const fehlend = []
    for (const feld of felderVon(uebungId)) {
      const falsch = ungueltig.has(schluessel(saetze[j], feld))
      werte[feld] = saetze[j][feld] ?? vorschlagFuer(feld, i, j)
      if (falsch || (werte[feld] === null && pflichtVon(uebungId).includes(feld))) fehlend.push(feld)
    }
    return { werte, fehlend }
  }

  // Offene Sätze, in denen etwas getippt ist (Regel 12). Die 0 von „Ohne Zusatzgewicht“ allein zählt nicht.
  function eingetippte() {
    return training.uebungen.flatMap(({ uebungId, saetze }, i) => saetze.flatMap((satz, j) => {
      const getippt = satz.kg > 0 || pflichtVon(uebungId).some((f) => satz[f] !== null)
        || felderVon(uebungId).some((f) => ungueltig.has(schluessel(satz, f)))
      if (satz.fertig || !getippt) return []
      const { werte, fehlend } = werteFuer(i, j)
      const uebung = uebungZu(uebungId)
      const ganz = fehlend.length === 0
      return [{ satzId: satz.id, ort: `${uebung.name}, ${satzName(saetze, j)}`, werte: ganz ? werte : null, wert: ganz ? satzText(werte, uebung.art) : '' }]
    }))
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
      return ''
    } catch (fehler) {
      stoerung.textContent = `Nicht gespeichert. ${fehler.message}`
      stoerung.hidden = false
      return stoerung.textContent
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
    const schritt = feld === 'kg' ? werte(eintrag().uebungId).schrittKg : FELDER[feld].schritt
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
    const { uebungId } = eintrag()
    const satz = satzJetzt()
    gemerkt = null
    if (satz.fertig) {
      Object.assign(satz, { fertig: false, fertigUm: null })
      sichere()
      beiHakenZurueck({ uebungId, satzId: satz.id })
      zeichne()
    } else {
      const { werte, fehlend } = werteFuer(a, b)
      if (fehlend.length) {
        for (const feld of fehlend) markiert.add(schluessel(satz, feld))
        zeichne()
        return zeilen[fehlend[0]].eingabe.focus()
      }
      Object.assign(satz, werte, { fertig: true, fertigUm: jetzt() })
      sichere()
      beiHaken({ uebungId, satzId: satz.id })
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
    training.uebungen.push(uebungFuersTraining(uebungId, { fertige, neueId, pauseSek: werte(uebungId).pauseSek }))
    sichere()
    gehe(training.uebungen.length - 1, 0)
  }

  // Regel 17: nur für heute. Das Workout und die gemerkten Werte der alten Übung bleiben.
  function tausche(alte, neue) {
    const ergebnis = tauscheUebung(training, alte, uebungFuersTraining(neue, { fertige, neueId, pauseSek: werte(neue).pauseSek }), neueId)
    if (!ergebnis.ok) return ergebnis.grund === 'schon-da' && nimmUebungAuf(neue)
    ersetze(ergebnis.training)
    springe(neue)
    status.textContent = `Heute statt ${uebungZu(alte).name}.`
  }

  function springe(uebungId) {
    const stelle = training.uebungen.findIndex((u) => u.uebungId === uebungId)
    if (stelle >= 0) gehe(stelle, ersterOffener(stelle))
  }

  // Eine Änderung von außen (Übersicht, Name). Gewählt bleibt derselbe Satz, sonst rückt der nächste nach.
  function ersetze(neu) {
    const uebungId = eintrag()?.uebungId
    const satzId = eintrag()?.saetze[b]?.id
    Object.assign(training, neu)
    gemerkt = null
    const stelle = training.uebungen.findIndex((u) => u.uebungId === uebungId)
    a = stelle >= 0 ? stelle : Math.max(0, Math.min(a, training.uebungen.length - 1))
    if (eintrag()) {
      const satz = eintrag().saetze.findIndex((s) => s.id === satzId)
      b = satz >= 0 ? satz : stelle >= 0 ? Math.min(b, eintrag().saetze.length - 1) : ersterOffener(a)
    } else b = 0
    beiAenderung(new Set(training.uebungen.flatMap((u) => u.saetze.map((s) => s.id))))
    zeichne()
    return sichere()
  }

  function neuerSatzDazu() {
    const { saetze } = eintrag()
    saetze.push(leererSatz('normal', neueId))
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
  function zeichneKacheln(saetze, art) {
    while (kacheln.children.length > saetze.length + 1) kacheln.firstChild.remove()
    while (kacheln.children.length < saetze.length + 1) kacheln.prepend(bau('button', { type: 'button' }, bau('b'), bau('span')))
    saetze.forEach((satz, i) => {
      const kachel = kacheln.children[i]
      const nr = satzNummer(saetze, i)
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
      haupt.classList.remove('abgehakt')
      status.textContent = ''
      return
    }
    const { uebungId, saetze } = eintrag()
    const uebung = uebungZu(uebungId)
    const satz = satzJetzt()
    const benannt = satzName(saetze, b)
    name.textContent = uebung.name
    zurUebung.href = `#training-uebung/${encodeURIComponent(uebung.id)}`
    geraet.textContent = [GERAETE[uebung.geraet], `Übung ${a + 1} von ${training.uebungen.length}`].filter(Boolean).join(', ')
    vor.disabled = a === 0
    nach.disabled = a === training.uebungen.length - 1
    zeichneKacheln(saetze, uebung.art)
    artTaste.textContent = satz.art === 'aufwaermen' ? 'Wieder normal' : 'Als Aufwärmsatz'
    const { pauseSek, schrittKg, notiz: gemerkte } = werte(uebungId)
    notiz.textContent = gemerkte ? `Notiz: ${gemerkte}` : ''
    const naechste = danach(training, uebungId)
    folgt.textContent = naechste ? `Danach: ${uebungZu(naechste).name}` : ''
    pausenwahl.firstChild.textContent = [pauseSek ? `Pause ${alsUhr(pauseSek)}` : 'Keine Pause', hatGewicht(uebungId) && `Schritt ${zahlText(schrittKg)} kg`].filter(Boolean).join(', ')
    for (const feld of Object.keys(FELDER)) zeichneZeile(feld, uebung, satz)
    ohneTaste.hidden = uebung.art !== 'koerpergewicht'
    ohneTaste.disabled = !ohneTaste.hidden && !(satz.kg ?? vorschlagFuer('kg')) && !ungueltig.has(schluessel(satz, 'kg'))
    alt.textContent = letztesText(uebung, satz, saetze)
    haupt.classList.toggle('abgehakt', satz.fertig)
    haupt.textContent = satz.fertig ? 'Haken zurücknehmen' : `✓ ${benannt} fertig`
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
    training,
    eingetippte,
    ersetze,
    zeichne,
    hatGewicht,
    melde(fehler) {
      stoerung.textContent = `Pause nicht gespeichert. ${fehler.message}`
      stoerung.hidden = false
    },
    gewaehlteUebung: () => eintrag()?.uebungId,
    artVon: (id) => uebungZu(id).art,
    nimmUebungAuf,
    tausche,
    springe,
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
