// Verlauf: Liste der fertigen Trainings, Einzelansicht, alles ändern, löschen, wiederholen.
// Die Liste steht unter #verlauf, ein Training unter #verlauf-training/<Kennung>.
import { abschluss, gesamtdauer, holeZurueck, loescheSatz, loescheUebung, nurFertiges, wiederhole } from '../ablauf-regeln.js'
import { neueId, speicher } from '../speicher.js'
import { FELDER, FELDER_JE_ART, PFLICHT_JE_ART } from './felder.js'
import { alsHtmlZeit, bau, dauerText, saetzeText, satzName, satzNummer, uhrText, zahlText } from './teile.js'

const feld = (id) => document.getElementById(id)
const TAG = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
const SPERRE_MS = 500
const VORSILBE = '#verlauf-training/'
const adresseVon = (id) => VORSILBE + encodeURIComponent(id)
const nameVon = (training) => training.name || 'Training'
const satzzahl = (training) => abschluss(training, training.ende).fertige

export function verlaufsansicht({ findeUebung, starte, waehleUebung, beiAenderung }) {
  const fehler = feld('vt-fehler')
  const hinweis = feld('vt-hinweis')
  const beginn = feld('vt-beginn')
  const schluss = feld('vt-ende')
  let training = null // das geöffnete, samt Sätzen, denen noch Zahlen fehlen
  let zuletzt = null // Rückgängig, wie in ordnen.js
  let gesperrtBis = 0
  let letztesLaden = 0
  let sicherung = 0
  let geoeffnetUm = 0

  // Fehlt eine Übung in allen Listen, bleiben ihre Werte trotzdem lesbar.
  function uebungZu(eintrag) {
    const { saetze } = eintrag
    return findeUebung(eintrag.uebungId) ?? {
      name: 'Unbekannte Übung',
      art: saetze.some((s) => s.sek !== null) ? 'zeit' : saetze.some((s) => s.kg !== null) ? 'gewicht' : 'koerpergewicht',
    }
  }

  // --- Liste ------------------------------------------------------------------
  function zeichneListe(trainings) {
    feld('verlauf-text').hidden = trainings.length > 0
    feld('verlauf-liste').hidden = !trainings.length
    feld('verlauf-liste').replaceChildren(...trainings.map((t) => bau('li', {}, bau('a', { href: adresseVon(t.id) },
      bau('b', { textContent: nameVon(t) }),
      bau('span', { textContent: `${TAG.format(t.start)} · ${dauerText(gesamtdauer(t))} · ${saetzeText(satzzahl(t))}` })))))
  }

  // --- Speichern --------------------------------------------------------------
  async function sichere() {
    const nr = ++sicherung
    try {
      await speicher.aendereFertiges(nurFertiges(training))
      if (nr === sicherung) fehler.textContent = ''
      beiAenderung()
    } catch (grund) {
      fehler.textContent = `Nicht gespeichert. ${grund.message}`
    }
  }

  function zeichneKopf() {
    feld('titel-vt').textContent = nameVon(training)
    feld('vt-zeit').textContent = `${TAG.format(training.start)}, ${uhrText(training.start)}`
    feld('vt-summe').textContent = `${dauerText(gesamtdauer(training))}, ${saetzeText(satzzahl(training))}`
  }

  // --- Sätze --------------------------------------------------------------------
  function satzZeile(eintrag, satz, art) {
    const { saetze } = eintrag
    const stelle = saetze.indexOf(satz)
    const name = satzName(saetze, stelle)
    const klage = bau('p', { className: 'vt-klage', id: `klage-${satz.id}`, textContent: satz.fertig ? '' : 'Noch nicht gespeichert. Es fehlen Zahlen.' })
    const nummer = bau('button', { type: 'button', textContent: satzNummer(saetze, stelle), onclick() {
      satz.art = satz.art === 'aufwaermen' ? 'normal' : 'aufwaermen'
      sichere()
      zeichneUebungen()
      feld('vt-uebungen').querySelector(`[data-satz="${CSS.escape(satz.id)}"] button`).focus({ preventScroll: true })
    } })
    nummer.setAttribute('aria-label', `${name}, ${satz.art === 'aufwaermen' ? 'wieder normal' : 'als Aufwärmsatz'}`)
    const eingaben = FELDER_JE_ART[art].map((f) => {
      const pflicht = PFLICHT_JE_ART[art].includes(f)
      const eingabe = bau('input', { type: 'text', inputMode: FELDER[f].tastatur, autocomplete: 'off', enterKeyHint: 'done', value: zahlText(satz[f]) })
      eingabe.setAttribute('aria-label', `${name}, ${FELDER[f].name}`)
      eingabe.setAttribute('aria-describedby', klage.id)
      const lies = () => (!pflicht && eingabe.value.trim() === '' ? { ok: true, wert: null } : FELDER[f].lese(eingabe.value))
      const melde = (text) => {
        klage.textContent = text || (satz.fertig ? '' : 'Noch nicht gespeichert. Es fehlen Zahlen.')
        eingabe.setAttribute('aria-invalid', String(Boolean(text)))
      }
      let vorher = satz[f] // gilt wieder, wenn am Ende etwas Ungültiges dasteht
      const setze = (wert) => {
        if (satz[f] === wert) return
        satz[f] = wert
        // Ein nachgetragener Satz zählt, sobald alle Pflichtzahlen da sind.
        if (!satz.fertig && PFLICHT_JE_ART[art].every((p) => satz[p] !== null)) Object.assign(satz, { fertig: true, fertigUm: training.ende })
        if (satz.fertig) sichere()
        zeichneKopf()
      }
      eingabe.onfocus = () => { vorher = satz[f]; eingabe.select() }
      eingabe.oninput = () => {
        const gelesen = lies()
        if (!gelesen.ok) return
        setze(gelesen.wert)
        melde('')
      }
      eingabe.onblur = () => {
        if (lies().ok) { eingabe.value = zahlText(satz[f]); return }
        setze(vorher)
        melde(vorher === null ? `${FELDER[f].hilfe}. Der Satz ist noch nicht gespeichert.` : `${FELDER[f].hilfe}. Gespeichert bleibt ${zahlText(vorher)}.`)
      }
      eingabe.onkeydown = (ereignis) => { if (ereignis.key === 'Enter') eingabe.blur() }
      return eingabe
    })
    const weg = bau('button', { type: 'button', textContent: '✕', onclick: () => loescheEinen(eintrag, satz, name) })
    weg.setAttribute('aria-label', `${name} löschen`)
    const zeile = bau('div', { className: 'vt-satz' }, nummer, ...eingaben, weg)
    zeile.dataset.satz = satz.id
    return [zeile, klage]
  }

  function zeichneUebungen() {
    feld('vt-uebungen').replaceChildren(...training.uebungen.map((eintrag) => {
      const uebung = uebungZu(eintrag)
      const { art } = uebung
      const kopf = { kg: art === 'koerpergewicht' ? 'kg zusätzlich' : uebung.geraet === 'kurzhantel' ? 'kg, eine Hantel' : 'kg', wdh: 'Wdh.', sek: 'Sekunden' }
      const dazu = bau('button', { type: 'button', textContent: '+ Satz', onclick: () => trageNach(eintrag) })
      dazu.setAttribute('aria-label', `Satz bei ${uebung.name} nachtragen`)
      const weg = bau('button', { type: 'button', textContent: 'Übung löschen', onclick: () => loescheGanze(eintrag) })
      weg.setAttribute('aria-label', `${uebung.name} löschen`)
      const teil = bau('div', { className: `vt-uebung vt-${art}` },
        bau('h2', { textContent: uebung.name }),
        bau('div', { className: 'vt-satz vt-kopf', ariaHidden: 'true' }, bau('span', { textContent: 'Satz' }), ...FELDER_JE_ART[art].map((f) => bau('span', { textContent: kopf[f] })), bau('span')),
        ...eintrag.saetze.flatMap((satz) => satzZeile(eintrag, satz, art)),
        bau('div', { className: 'vt-tasten' }, dazu, weg))
      teil.dataset.uebung = eintrag.uebungId
      return teil
    }))
  }

  const leererSatz = () => ({ id: neueId('satz-'), art: 'normal', kg: null, wdh: null, sek: null, fertig: false, fertigUm: null })
  const zuFeld = (satz) => feld('vt-uebungen').querySelector(`[data-satz="${CSS.escape(satz.id)}"] input`)?.focus()

  // Der neue Satz beginnt mit den Zahlen des letzten. Meist stimmt schon die Hälfte.
  function trageNach(eintrag) {
    if (performance.now() < gesperrtBis) return
    const letzter = eintrag.saetze.findLast((s) => s.fertig)
    const satz = letzter ? { ...letzter, id: neueId('satz-'), art: 'normal' } : leererSatz()
    eintrag.saetze.push(satz)
    if (satz.fertig) sichere()
    zeichneKopf()
    zeichneUebungen()
    zuFeld(satz)
    gesperrtBis = performance.now() + SPERRE_MS
  }

  function nimmUebungAuf(uebungId) {
    if (!training) return
    let eintrag = training.uebungen.find((u) => u.uebungId === uebungId)
    if (!eintrag) {
      eintrag = { uebungId, pauseSek: null, notiz: '', saetze: [leererSatz()] }
      training.uebungen.push(eintrag)
    }
    // Die Seite wird gleich gezeigt, erst dann geht der Fokus hinein.
    neuDabei = eintrag.saetze.find((s) => !s.fertig) ?? eintrag.saetze[0]
  }
  let neuDabei = null

  // --- Löschen mit „Rückgängig“ (Regel 14) -----------------------------------------
  function loesche(ergebnis, text) {
    if (performance.now() < gesperrtBis || !ergebnis.ok) return
    // Ein fertiges Training ohne Satz gibt es nicht.
    if (!nurFertiges(ergebnis.training).uebungen.length) {
      hinweis.replaceChildren(bau('span', { textContent: 'Das ist der letzte Satz. Lösch das ganze Training unten.' }))
      return
    }
    zuletzt = { rueckgaengig: ergebnis.rueckgaengig, text, davor: zuletzt }
    uebernimm(ergebnis.training)
    zeigeHinweis(`${text} gelöscht.`, 'Rückgängig')
    hinweis.querySelector('button').focus({ preventScroll: true })
    gesperrtBis = performance.now() + SPERRE_MS
  }

  function loescheEinen(eintrag, satz, name) {
    if (eintrag.saetze.length === 1) return loescheGanze(eintrag)
    loesche(loescheSatz(training, eintrag.uebungId, satz.id, zuletzt?.rueckgaengig), name)
  }
  function loescheGanze(eintrag) {
    loesche(loescheUebung(training, eintrag.uebungId, zuletzt?.rueckgaengig), uebungZu(eintrag).name)
  }

  function uebernimm(neu) {
    training = neu
    sichere()
    zeichneKopf()
    zeichneUebungen()
  }

  function rueckgaengig() {
    const { rueckgaengig: was, text, davor } = zuletzt
    const ergebnis = holeZurueck(training, was)
    zuletzt = davor
    if (ergebnis.ok) uebernimm(ergebnis.training)
    zeigeHinweis(`${text} ist ${ergebnis.ok ? 'wieder' : 'schon'} da.`, zuletzt && `Auch ${zuletzt.text} zurückholen`)
    if (!zuletzt) feld('titel-vt').focus({ preventScroll: true })
  }

  function zeigeHinweis(text, taste) {
    hinweis.replaceChildren(bau('span', { textContent: text }), ...(taste ? [bau('button', { type: 'button', textContent: taste, onclick: rueckgaengig })] : []))
  }

  // --- Name und Zeit ----------------------------------------------------------------
  feld('vt-name').addEventListener('input', () => {
    training.name = feld('vt-name').value.trim()
    zeichneKopf()
    sichere()
  })
  feld('vt-name').addEventListener('keydown', (ereignis) => { if (ereignis.key === 'Enter') ereignis.target.blur() })
  function aendereZeit() {
    const start = new Date(beginn.value).getTime()
    const ende = new Date(schluss.value).getTime()
    const klage = !Number.isFinite(start) || !Number.isFinite(ende) ? 'Bitte Tag und Uhrzeit angeben.'
      : ende < start ? 'Das Ende liegt vor dem Beginn.'
        : ende > Date.now() + 60000 ? 'Das Ende liegt in der Zukunft.' : ''
    feld('vt-zeit-klage').textContent = klage && `${klage} Gespeichert bleibt die alte Zeit.`
    if (klage) return
    Object.assign(training, { start, ende })
    zeichneKopf()
    sichere()
  }
  beginn.addEventListener('change', aendereZeit)
  schluss.addEventListener('change', aendereZeit)

  // --- Wiederholen und ganz löschen -----------------------------------------------------
  feld('vt-wiederholen').addEventListener('click', async () => {
    const taste = feld('vt-wiederholen')
    taste.disabled = true
    fehler.textContent = ''
    try {
      await starte(wiederhole(nurFertiges(training), { neueId, jetzt: Date.now() }))
      location.hash = '#training'
    } catch (grund) {
      fehler.textContent = grund.code === 'laeuft-schon' ? 'Es läuft schon ein Training. Beende es zuerst.' : grund.message
      fehler.scrollIntoView({ block: 'center' })
    } finally {
      taste.disabled = false
    }
  })
  feld('vt-loeschen').addEventListener('click', () => { location.hash = `#verlauf-loeschen/${encodeURIComponent(training.id)}` })
  feld('vl-ja').addEventListener('click', async () => {
    if (performance.now() - geoeffnetUm < SPERRE_MS) return
    const taste = feld('vl-ja')
    taste.disabled = true
    try {
      await speicher.loescheFertiges(training.id)
      beiAenderung()
      feld('verlauf-hinweis').textContent = `${nameVon(training)} gelöscht.`
      training = null
      location.replace('#verlauf')
    } catch (grund) {
      feld('vl-fehler').textContent = grund.message
    } finally {
      taste.disabled = false
    }
  })
  feld('vt-uebung-dazu').addEventListener('click', () => waehleUebung(training.id))

  // --- Was zu sehen ist, steht in der Adresse --------------------------------------------
  async function zeige(adresse) {
    const [bereich, kennung] = adresse.split('/')
    if (bereich !== '#verlauf-training' && bereich !== '#verlauf-loeschen') {
      // Beim Nachtragen führt der Weg über die Liste, die Seite einer Übung oder „Eigene Übung“.
      if (!['#verlauf-uebung', '#uebung', '#uebung-neu'].includes(bereich)) training = null
      if (bereich !== '#verlauf') feld('verlauf-hinweis').textContent = ''
      if (bereich !== '#verlauf') return
    }
    const nr = ++letztesLaden
    let id = null
    try {
      id = kennung ? decodeURIComponent(kennung) : null
    } catch { /* verstümmelte Adresse */ }
    if (bereich !== '#verlauf' && !id) return location.replace('#verlauf')
    // Beim Auswählen einer Übung bleibt das Geöffnete stehen, auch Sätze, denen noch Zahlen fehlen.
    const offen = training?.id === id
    try {
      const trainings = await speicher.leseFertige()
      if (nr !== letztesLaden) return
      zeichneListe(trainings)
      if (!id) return
      if (!offen) {
        training = trainings.find((t) => t.id === id) ?? null
        zuletzt = null
        hinweis.replaceChildren()
        if (!training) return location.replace('#verlauf')
      }
    } catch (grund) {
      feld('verlauf-hinweis').textContent = grund.message
      return
    }
    if (bereich === '#verlauf-loeschen') {
      geoeffnetUm = performance.now()
      feld('vl-fehler').textContent = ''
      feld('vl-text').textContent = `${nameVon(training)}, ${TAG.format(training.start)}, ${saetzeText(satzzahl(training))}. Das lässt sich nicht rückgängig machen.`
      feld('vl-nein').href = adresseVon(training.id)
      return
    }
    fehler.textContent = ''
    feld('vt-zeit-klage').textContent = ''
    feld('vt-name').value = training.name
    beginn.value = alsHtmlZeit(training.start)
    schluss.value = alsHtmlZeit(training.ende)
    zeichneKopf()
    zeichneUebungen()
    if (neuDabei) zuFeld(neuDabei)
    neuDabei = null
  }

  // Ein anderes Fenster kann das geöffnete Training geändert haben: beim nächsten Zeigen frisch lesen.
  const vergiss = () => { training = null }

  return { zeige, vergiss, nimmUebungAuf, zurueckZu: () => (training ? adresseVon(training.id) : '#verlauf') }
}
