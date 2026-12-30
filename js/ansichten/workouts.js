// Workouts: die Liste auf der Startseite, die Seite eines Workouts, anlegen, ordnen, löschen.
// Ein Workout steht unter #workout/<Kennung>. Gespeichert wird sofort, wie im Training.
import { holeZurueck, loescheUebung, verschiebe, verschiebeUebung } from '../ablauf-regeln.js'
import { neueId, speicher } from '../speicher.js'
import { GERAETE } from '../uebungen.js'
import { bereicheVon, geloeschteMitgelieferte, istMitgeliefert, neuesWorkout, sichtbareWorkouts, uebungImWorkout } from '../workouts.js'
import { bau, ordnungszeile } from './teile.js'

const feld = (id) => document.getElementById(id)
const SPERRE_MS = 500
const adresseVon = (id) => `#workout/${encodeURIComponent(id)}`
const gleich = (a, b) => a.localeCompare(b, 'de', { sensitivity: 'accent' }) === 0
const uebungenText = (zahl) => (zahl === 1 ? '1 Übung' : `${zahl} Übungen`)

// `starte(workout)` beginnt das Training und liefert false, wenn der Tipp nicht zählte.
export function workoutansicht({ findeUebung, starte, waehleUebung }) {
  const fehler = feld('wo-fehler')
  const hinweis = feld('wo-hinweis')
  const name = feld('wo-name')
  const klage = feld('wo-name-klage')
  const los = feld('wo-los')
  let plaene = null // aus dem Speicher. Solange er nicht gelesen ist, steht nichts in der Liste.
  let folge = []
  let offen = null // das Workout, dessen Seite offen ist oder für das gerade eine Übung gewählt wird
  let zuletzt = null // Rückgängig, wie in ordnen.js
  let sicherung = 0
  let gesperrtBis = 0
  let geoeffnetUm = 0

  const alle = () => (plaene ? sichtbareWorkouts(plaene, folge) : [])
  const nenne = (id) => findeUebung(id)?.name ?? 'Unbekannte Übung'
  const angabe = (workout) => (workout.uebungen.length
    ? [uebungenText(workout.uebungen.length), bereicheVon(workout, findeUebung).join(', ')].filter(Boolean).join(' · ')
    : 'Noch keine Übung')

  // In den Listen reicht eine Zeile. Bei „Beine“ sagt der Bereich nichts Neues, dann steht dort die Zahl.
  function kurz(workout) {
    const text = bereicheVon(workout, findeUebung).join(', ')
    return text && text !== workout.name ? text : angabe(workout).split(' · ')[0]
  }

  async function lade() {
    try {
      const [gelesen, einstellungen] = await Promise.all([speicher.lesePlaene(), speicher.leseEinstellungen()])
      plaene = gelesen
      folge = einstellungen.workoutFolge
    } catch {
      plaene = null // Den Grund zeigt schon die Übungsliste, für alle Bereiche sichtbar.
    }
    zeichneListe()
  }

  // --- Liste auf der Startseite ---------------------------------------------------
  function zeichneListe() {
    feld('workouts').hidden = !plaene
    feld('workout-liste').replaceChildren(...alle().map((workout) => {
      const taste = bau('button', { type: 'button', onclick: () => tippeAn(workout) },
        bau('b', { textContent: workout.name }), bau('span', { textContent: kurz(workout) }))
      taste.dataset.workout = workout.id
      if (!workout.uebungen.length) taste.className = 'leer'
      const aendern = bau('a', { href: adresseVon(workout.id), textContent: 'Ändern' })
      aendern.setAttribute('aria-label', `${workout.name} ansehen und ändern`)
      return bau('li', {}, taste, aendern)
    }))
    feld('wo-ordnen').hidden = alle().length < 2 && !geloeschteMitgelieferte(plaene ?? []).length
  }

  async function tippeAn(workout) {
    // Ohne Übung gibt es nichts zu starten.
    if (!workout.uebungen.length) { location.hash = adresseVon(workout.id); return }
    feld('start-fehler').textContent = ''
    try {
      if (await starte(workout)) scrollTo(0, 0)
    } catch (grund) {
      feld('start-fehler').textContent = grund.message
      feld('start-fehler').scrollIntoView({ block: 'center' })
    }
  }

  // --- Seite eines Workouts ---------------------------------------------------------
  async function sichere() {
    const nr = ++sicherung
    const stand = offen
    plaene = [...plaene.filter((p) => p.id !== stand.id), stand]
    zeichneListe()
    try {
      await speicher.speicherePlan(stand)
      if (nr === sicherung) fehler.textContent = ''
    } catch (grund) {
      fehler.textContent = `Nicht gespeichert. ${grund.message}`
    }
  }

  function zeichneKopf() {
    feld('titel-workout').textContent = offen.name
    feld('wo-angabe').textContent = offen.uebungen.length ? angabe(offen) : 'Noch keine Übung. Füg die erste hinzu.'
    los.textContent = offen.uebungen.length ? 'Training starten' : 'Übung hinzufügen'
    feld('wo-uebung-dazu').hidden = !offen.uebungen.length
  }

  function zeichneUebungen() {
    feld('wo-uebungen').replaceChildren(...offen.uebungen.map(({ uebungId }, i) => ordnungszeile({
      liste: feld('wo-uebungen'), schluessel: uebungId, stelle: i, anzahl: offen.uebungen.length,
      name: nenne(uebungId),
      angabe: GERAETE[findeUebung(uebungId)?.geraet] ?? '',
      ziel: findeUebung(uebungId) && `#workout-anleitung/${encodeURIComponent(offen.id)}/${encodeURIComponent(uebungId)}`,
      verschiebe: (nach) => uebernimm(verschiebeUebung(offen, uebungId, nach).training),
      entferne: () => entferne(uebungId),
    })))
  }

  function uebernimm(neu) {
    offen = neu
    sichere()
    zeichneKopf()
    zeichneUebungen()
  }

  function entferne(uebungId) {
    // Nach dem Löschen rückt die nächste Zeile unter den Finger.
    if (performance.now() < gesperrtBis) return
    const ergebnis = loescheUebung(offen, uebungId, zuletzt?.rueckgaengig)
    if (!ergebnis.ok) return
    zuletzt = { rueckgaengig: ergebnis.rueckgaengig, text: nenne(uebungId), davor: zuletzt }
    uebernimm(ergebnis.training)
    zeigeHinweis(`${zuletzt.text} gelöscht.`, 'Rückgängig')
    hinweis.querySelector('button').focus({ preventScroll: true })
    gesperrtBis = performance.now() + SPERRE_MS
  }

  function rueckgaengig() {
    const { rueckgaengig: was, text, davor } = zuletzt
    const ergebnis = holeZurueck(offen, was)
    zuletzt = davor
    if (ergebnis.ok) uebernimm(ergebnis.training)
    zeigeHinweis(`${text} ist ${ergebnis.ok ? 'wieder' : 'schon'} da.`, zuletzt && `Auch ${zuletzt.text} zurückholen`)
    if (!zuletzt) feld('titel-workout').focus({ preventScroll: true })
  }

  function zeigeHinweis(text, taste) {
    hinweis.replaceChildren(bau('span', { textContent: text }), ...(taste ? [bau('button', { type: 'button', textContent: taste, onclick: rueckgaengig })] : []))
  }

  // Aus der Übungsliste. Jede Übung kommt nur einmal vor, wie im Training.
  function nimmUebungAuf(uebungId) {
    if (!offen) return
    const schonDa = offen.uebungen.some((u) => u.uebungId === uebungId)
    if (!schonDa) uebernimm({ ...offen, uebungen: [...offen.uebungen, uebungImWorkout(uebungId)] })
    const andere = zuletzt && zuletzt.rueckgaengig.uebungId !== uebungId
    zeigeHinweis(`${nenne(uebungId)} ist ${schonDa ? 'schon ' : ''}dabei.`, andere && `${zuletzt.text} zurückholen`)
  }

  los.addEventListener('click', async () => {
    if (!offen.uebungen.length) return waehleUebung(offen.id)
    fehler.textContent = ''
    los.disabled = true
    try {
      if (await starte(offen)) location.hash = '#training'
    } catch (grund) {
      fehler.textContent = grund.code === 'laeuft-schon' ? 'Es läuft schon ein Training. Beende es zuerst.' : grund.message
      fehler.scrollIntoView({ block: 'center' })
    } finally {
      los.disabled = false
    }
  })
  feld('wo-uebung-dazu').addEventListener('click', () => waehleUebung(offen.id))

  // --- Name und neues Workout ---------------------------------------------------------
  function einwand(text, ausser) {
    if (!text) return 'Gib dem Workout einen Namen.'
    const schonDa = alle().find((w) => w.id !== ausser && gleich(w.name, text))
    return schonDa ? `„${schonDa.name}“ gibt es schon.` : ''
  }

  name.addEventListener('input', () => {
    const neu = name.value.trim()
    const grund = einwand(neu, offen.id)
    klage.textContent = grund && `${grund} Gespeichert bleibt „${offen.name}“.`
    if (grund || neu === offen.name) return
    offen = { ...offen, name: neu }
    zeichneKopf()
    sichere()
  })
  name.addEventListener('keydown', (ereignis) => { if (ereignis.key === 'Enter') name.blur() })

  feld('wn-form').addEventListener('submit', async (ereignis) => {
    ereignis.preventDefault()
    const eingabe = feld('wn-name')
    const text = eingabe.value.trim()
    const grund = plaene ? einwand(text) : 'Die Workouts lassen sich gerade nicht laden.'
    feld('wn-fehler').textContent = grund
    if (grund) return eingabe.focus()
    const taste = ereignis.target.querySelector('.haupt')
    taste.disabled = true
    try {
      const neu = neuesWorkout(neueId('eigen-'), text)
      await speicher.speicherePlan(neu)
      plaene = [...plaene, neu]
      // Es steht hinten. Klappt nur das nicht, ist das Workout trotzdem da.
      await merkeFolge(alle().map((w) => w.id)).catch(() => {})
      zeichneListe()
      ereignis.target.reset()
      // Ersetzt das Formular, damit „Zurück“ nicht wieder dorthin führt.
      location.replace(adresseVon(neu.id))
    } catch (problem) {
      feld('wn-fehler').textContent = problem.message
    } finally {
      taste.disabled = false
    }
  })

  // --- Reihenfolge der Workouts ----------------------------------------------------------
  async function merkeFolge(neu) {
    folge = neu
    await speicher.setzeEinstellungen({ workoutFolge: neu })
  }

  function zeichneOrdnung() {
    const workouts = alle()
    feld('wr-liste').replaceChildren(...workouts.map((workout, i) => ordnungszeile({
      liste: feld('wr-liste'), schluessel: workout.id, stelle: i, anzahl: workouts.length,
      name: workout.name, angabe: kurz(workout),
      verschiebe(nach) {
        const gespeichert = merkeFolge(verschiebe(workouts.map((w) => w.id), i, nach))
        zeichneOrdnung()
        zeichneListe()
        gespeichert.then(() => { feld('wr-fehler').textContent = '' }, (grund) => { feld('wr-fehler').textContent = `Nicht gespeichert. ${grund.message}` })
      },
    })))
    const weg = geloeschteMitgelieferte(plaene ?? [])
    feld('wr-geloeschte').hidden = !weg.length
    feld('wr-geloeschte-text').textContent = `Gelöscht: ${weg.map((w) => w.name).join(', ')}`
  }

  feld('wr-zurueckholen').addEventListener('click', async () => {
    const weg = geloeschteMitgelieferte(plaene).map((w) => w.id)
    try {
      await speicher.loeschePlaene(weg)
      plaene = plaene.filter((p) => !weg.includes(p.id))
      feld('wr-fehler').textContent = ''
      zeichneOrdnung()
      zeichneListe()
      feld('titel-wr').focus({ preventScroll: true })
    } catch (grund) {
      feld('wr-fehler').textContent = grund.message
    }
  })

  // --- Ganz löschen, erst nach Rückfrage (Regel 14) ------------------------------------------
  feld('wo-loeschen').addEventListener('click', () => { location.hash = `#workout-loeschen/${encodeURIComponent(offen.id)}` })
  feld('wl-ja').addEventListener('click', async () => {
    if (performance.now() - geoeffnetUm < SPERRE_MS) return
    const { id, name: hiess } = offen
    const taste = feld('wl-ja')
    taste.disabled = true
    try {
      // Ein mitgeliefertes käme sonst von selbst wieder.
      const rest = istMitgeliefert(id) ? { ...neuesWorkout(id, hiess), archiviert: true } : null
      if (rest) await speicher.speicherePlan(rest)
      else await speicher.loeschePlaene([id])
      plaene = [...plaene.filter((p) => p.id !== id), ...(rest ? [rest] : [])]
      offen = null
      zeichneListe()
      feld('start-hinweis').textContent = `${hiess} gelöscht.`
      location.replace('#training')
    } catch (grund) {
      feld('wl-fehler').textContent = grund.message
    } finally {
      taste.disabled = false
    }
  })

  // --- Was zu sehen ist, steht in der Adresse ---------------------------------------------------
  function zeige(adresse) {
    const [bereich, kennung] = adresse.split('/')
    if (bereich === '#workout-neu') feld('wn-fehler').textContent = ''
    if (bereich === '#workouts-ordnen') {
      feld('wr-fehler').textContent = ''
      zeichneOrdnung()
    }
    if (!['#workout', '#workout-loeschen', '#workout-uebung', '#workout-anleitung'].includes(bereich)) {
      // Beim Auswählen führt der Weg auch über die Seite einer Übung oder „Eigene Übung“.
      if (!['#uebung', '#uebung-neu'].includes(bereich)) offen = null
      return
    }
    let id = null
    try { id = decodeURIComponent(kennung ?? '') } catch { /* verstümmelte Adresse */ }
    if (offen?.id !== id) {
      offen = alle().find((w) => w.id === id) ?? null
      zuletzt = null
      hinweis.replaceChildren()
    }
    if (!offen) return location.replace('#training')
    if (bereich === '#workout-loeschen') {
      geoeffnetUm = performance.now()
      feld('wl-fehler').textContent = ''
      feld('titel-wl').textContent = `${offen.name} löschen?`
      feld('wl-text').textContent = istMitgeliefert(offen.id)
        ? 'Deine Trainings im Verlauf bleiben. Unter „Ordnen“ holst du das mitgelieferte Workout zurück, deine Änderungen daran sind dann weg.'
        : `${uebungenText(offen.uebungen.length)}. Deine Trainings im Verlauf bleiben. Das Löschen lässt sich nicht rückgängig machen.`
      feld('wl-nein').href = adresseVon(offen.id)
      return
    }
    if (bereich !== '#workout') return
    fehler.textContent = ''
    klage.textContent = ''
    name.value = offen.name
    zeichneKopf()
    zeichneUebungen()
  }

  return {
    lade, zeige, nimmUebungAuf,
    // Ein anderes Fenster kann das geöffnete Workout geändert haben: beim nächsten Zeigen frisch nehmen.
    vergiss() { offen = null },
    zurueckZu: () => (offen ? adresseVon(offen.id) : '#training'),
  }
}
