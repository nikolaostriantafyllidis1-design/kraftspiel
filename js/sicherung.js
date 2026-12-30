// Sicherung: ausgeben, prüfen, einspielen, erinnern.
// Teil 1 ist rein (kein Bildschirm, keine Datenbank, keine eigene Uhr), Teil 2 braucht den Browser.
// Alle Texte aus der Datei sind reiner Text: nur mit textContent anzeigen, nie als HTML.

// ---------- Teil 1: rein ----------

export const KENNUNG = 'fitness-app-sicherung' // bleibt, auch wenn die App anders heißt
// Fassung 2 kennt Workouts. In Fassung 1 gab es noch keine, sonst ist alles gleich.
export const VERSION = 2
export const GRENZEN = {
  bytes: 20 * 1024 * 1024,
  id: 100, name: 200, wort: 60, notiz: 5000, weitereMuskeln: 30, workoutFolge: 1000,
  kg: 999.99, wdh: 999, sek: 3600, pauseSek: 3600,
}
const TAG = 24 * 60 * 60 * 1000
const SPAETESTE_ZEIT = 8.64e15 // darüber gibt es kein gültiges Datum
const ARTEN = ['gewicht', 'koerpergewicht', 'zeit']

class Ablehnung extends Error {}
const ablehnen = (grund) => { throw new Ablehnung(grund) }
const kaputt = (was) => ablehnen(`Die Datei ist beschädigt: ${was}.`)
const zuGross = () => `Die Datei ist zu groß, erlaubt sind höchstens ${GRENZEN.bytes / 1024 / 1024} MB.`
const anzahlBytes = (text) => new TextEncoder().encode(text).length

// Einzelne Werte. Jede Prüfung gibt nur ja oder nein zurück.
const istObjekt = (w) => typeof w === 'object' && w !== null && !Array.isArray(w)
const ganz = (von, bis) => (w) => Number.isInteger(w) && w >= von && w <= bis
const text = (laenge) => (w) => typeof w === 'string' && w.length <= laenge
const textMitInhalt = (laenge) => (w) => text(laenge)(w) && w.trim() !== ''
const oderNull = (pruefung) => (w) => w === null || pruefung(w)
const wahrheit = (w) => typeof w === 'boolean'
const zeit = ganz(0, SPAETESTE_ZEIT)
// „w in {}“ sperrt Wörter wie constructor, die als Schlüssel eines Objekts Ärger machen.
const id = (w) => text(GRENZEN.id)(w) && /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(w) && !(w in {})
const kg = (w) => typeof w === 'number' && w >= 0 && w <= GRENZEN.kg && Math.round(w * 100) / 100 === w

const FELDER = {
  uebung: {
    id: [id, 'die Kennung'], name: [textMitInhalt(GRENZEN.name), 'der Name'],
    muskel: [textMitInhalt(GRENZEN.wort), 'der Muskel'],
    weitereMuskeln: [(w) => Array.isArray(w) && w.length <= GRENZEN.weitereMuskeln && w.every(textMitInhalt(GRENZEN.wort)), 'die Liste der weiteren Muskeln'],
    geraet: [text(GRENZEN.wort), 'das Gerät'], art: [(w) => ARTEN.includes(w), 'die Art'],
    archiviert: [wahrheit, 'die Angabe „archiviert“'],
  },
  training: {
    id: [id, 'die Kennung'], name: [text(GRENZEN.name), 'der Name'], planId: [oderNull(id), 'der Verweis auf den Plan'],
    start: [zeit, 'der Beginn'], ende: [oderNull(zeit), 'das Ende'],
    status: [(w) => w === 'laeuft' || w === 'fertig', 'der Zustand'],
    notiz: [text(GRENZEN.notiz), 'die Notiz'], uebungen: [Array.isArray, 'die Liste der Übungen'],
  },
  trainingsUebung: {
    uebungId: [id, 'die Kennung einer Übung'], pauseSek: [oderNull(ganz(0, GRENZEN.pauseSek)), 'eine Pause'],
    notiz: [text(GRENZEN.notiz), 'die Notiz einer Übung'], saetze: [Array.isArray, 'eine Liste der Sätze'],
  },
  satz: {
    id: [id, 'die Kennung eines Satzes'], art: [(w) => w === 'normal' || w === 'aufwaermen', 'die Art eines Satzes'],
    kg: [oderNull(kg), 'ein Gewicht'], wdh: [oderNull(ganz(1, GRENZEN.wdh)), 'eine Zahl der Wiederholungen'],
    sek: [oderNull(ganz(1, GRENZEN.sek)), 'eine Zahl der Sekunden'],
    fertig: [wahrheit, 'ein Haken'], fertigUm: [oderNull(zeit), 'der Zeitpunkt eines Hakens'],
  },
  workout: {
    id: [id, 'die Kennung'], name: [textMitInhalt(GRENZEN.name), 'der Name'], notiz: [text(GRENZEN.notiz), 'die Notiz'],
    archiviert: [wahrheit, 'die Angabe „archiviert“'], uebungen: [Array.isArray, 'die Liste der Übungen'],
  },
  workoutUebung: {
    uebungId: [id, 'die Kennung einer Übung'], pauseSek: [oderNull(ganz(0, GRENZEN.pauseSek)), 'eine Pause'],
    notiz: [text(GRENZEN.notiz), 'die Notiz einer Übung'],
    wdhVon: [oderNull(ganz(1, GRENZEN.wdh)), 'eine Zahl der Wiederholungen'], wdhBis: [oderNull(ganz(1, GRENZEN.wdh)), 'eine Zahl der Wiederholungen'],
  },
  einstellungen: {
    standardpauseSek: [ganz(0, GRENZEN.pauseSek), 'die Standardpause'], ton: [wahrheit, 'die Angabe zum Ton'],
    letzteSicherung: [oderNull(zeit), 'der Zeitpunkt der letzten Sicherung'],
    laufendePause: [oderNull(istObjekt), 'die laufende Pause'], jeUebung: [istObjekt, 'die Angabe je Übung'],
    workoutFolge: [(w) => Array.isArray(w) && w.length <= GRENZEN.workoutFolge && w.every(id), 'die Reihenfolge der Workouts'],
  },
  jeUebung: { pauseSek: [ganz(0, GRENZEN.pauseSek), 'eine Pause'], schrittKg: [(w) => kg(w) && w > 0, 'ein Gewichtsschritt'], notiz: [text(GRENZEN.notiz), 'die Notiz einer Übung'] },
  laufendePause: { endeUm: [zeit, 'das Ende der laufenden Pause'], satzId: [oderNull(id), 'der Satz der laufenden Pause'] },
}

// Baut das Objekt aus bekannten Feldern neu auf. So kommt nichts Ungeprüftes mit, auch kein __proto__.
function uebernimm(quelle, art, wo, merker, freiwillig = false) {
  if (!istObjekt(quelle)) kaputt(`${wo} fehlt etwas oder steht etwas Falsches`)
  const neu = {}
  for (const [feld, [passt, was]] of Object.entries(FELDER[art])) {
    if (!Object.hasOwn(quelle, feld)) {
      if (freiwillig) continue
      kaputt(`${wo} fehlt ${was}`)
    }
    if (!passt(quelle[feld])) kaputt(`${wo} ist ${was} ungültig`)
    neu[feld] = quelle[feld]
  }
  merker.weggelassen += Object.keys(quelle).filter((feld) => !Object.hasOwn(FELDER[art], feld)).length
  return neu
}

function einmalig(liste, feld, satz) {
  if (new Set(liste.map((e) => e[feld])).size !== liste.length) kaputt(satz)
}

function uebernimmTraining(quelle, nr, merker) {
  const wo = `im ${nr}. Training`
  const training = uebernimm(quelle, 'training', wo, merker)
  if ((training.status === 'laeuft') !== (training.ende === null)) kaputt(`${wo} passen Zustand und Ende nicht zusammen`)
  training.uebungen = training.uebungen.map((u) => {
    const uebung = uebernimm(u, 'trainingsUebung', wo, merker)
    uebung.saetze = uebung.saetze.map((s) => {
      const satz = uebernimm(s, 'satz', wo, merker)
      if (satz.fertig && satz.wdh === null && satz.sek === null) kaputt(`${wo} ist ein Satz abgehakt, aber leer`)
      return satz
    })
    return uebung
  })
  einmalig(training.uebungen, 'uebungId', `${wo} kommt eine Übung doppelt vor`)
  einmalig(training.uebungen.flatMap((u) => u.saetze), 'id', `${wo} kommt ein Satz doppelt vor`)
  return training
}

function uebernimmWorkout(quelle, nr, merker) {
  const wo = `im ${nr}. Workout`
  const workout = uebernimm(quelle, 'workout', wo, merker)
  workout.uebungen = workout.uebungen.map((u) => uebernimm(u, 'workoutUebung', wo, merker))
  einmalig(workout.uebungen, 'uebungId', `${wo} kommt eine Übung doppelt vor`)
  return workout
}

function uebernimmDaten(quelle, version, merker) {
  if (!istObjekt(quelle)) kaputt('Die Daten fehlen')
  for (const ablage of ['uebungen', 'trainings', 'plaene']) {
    if (!Array.isArray(quelle[ablage])) kaputt(`Der Bereich „${ablage}“ fehlt oder ist keine Liste`)
  }
  // Fassung 1 hat Pläne nie geschrieben. Stehen dort welche, ist die Datei nicht von dieser App.
  if (version === 1 && quelle.plaene.length > 0) ablehnen('Die Datei enthält Pläne, die diese App nicht lesen kann.')

  const uebungen = quelle.uebungen.map((u, i) => {
    const uebung = uebernimm(u, 'uebung', `in der ${i + 1}. eigenen Übung`, merker)
    uebung.weitereMuskeln = [...uebung.weitereMuskeln]
    return uebung
  })
  einmalig(uebungen, 'id', 'Eine eigene Übung kommt doppelt vor')
  const trainings = quelle.trainings.map((t, i) => uebernimmTraining(t, i + 1, merker))
  einmalig(trainings, 'id', 'Ein Training kommt doppelt vor')
  if (trainings.filter((t) => t.status === 'laeuft').length > 1) kaputt('Es enthält mehr als ein laufendes Training')
  const plaene = quelle.plaene.map((p, i) => uebernimmWorkout(p, i + 1, merker))
  einmalig(plaene, 'id', 'Ein Workout kommt doppelt vor')

  if (!Object.hasOwn(quelle, 'einstellungen')) kaputt('Die Einstellungen fehlen')
  const einstellungen = uebernimm(quelle.einstellungen, 'einstellungen', 'in den Einstellungen', merker, true)
  if (einstellungen.laufendePause) {
    einstellungen.laufendePause = uebernimm(einstellungen.laufendePause, 'laufendePause', 'in den Einstellungen', merker)
  }
  if (einstellungen.jeUebung) {
    einstellungen.jeUebung = Object.fromEntries(Object.entries(einstellungen.jeUebung).map(([uebungId, werte]) => {
      if (!id(uebungId)) kaputt('In den Einstellungen ist die Kennung einer Übung ungültig')
      return [uebungId, uebernimm(werte, 'jeUebung', 'in den Einstellungen', merker, true)]
    }))
  }
  if (einstellungen.workoutFolge) einstellungen.workoutFolge = [...new Set(einstellungen.workoutFolge)]
  merker.weggelassen += Object.keys(quelle).filter((f) => !['uebungen', 'trainings', 'plaene', 'einstellungen'].includes(f)).length
  return { uebungen, trainings, plaene, einstellungen }
}

function pruefeInhalt(dateiText) {
  if (typeof dateiText !== 'string') ablehnen('Die Datei lässt sich nicht lesen.')
  if (dateiText.length > GRENZEN.bytes || anzahlBytes(dateiText) > GRENZEN.bytes) ablehnen(zuGross())
  let datei
  try { datei = JSON.parse(dateiText.replace(/^\uFEFF/, '')) } catch { ablehnen('Die Datei ist beschädigt oder keine Sicherung.') }
  if (!istObjekt(datei) || !Object.hasOwn(datei, 'kennung') || datei.kennung !== KENNUNG) ablehnen('Die Datei ist keine Sicherung dieser App.')
  if (!Object.hasOwn(datei, 'version') || !Number.isInteger(datei.version) || datei.version < 1) kaputt('Die Versionsnummer fehlt oder ist ungültig')
  if (datei.version > VERSION) ablehnen('Die Datei stammt aus einer neueren Fassung der App, bitte zuerst die App aktualisieren.')
  const erstelltUm = Object.hasOwn(datei, 'erstelltAm') && typeof datei.erstelltAm === 'string' ? Date.parse(datei.erstelltAm) : NaN
  if (!zeit(erstelltUm) || new Date(erstelltUm).toISOString() !== datei.erstelltAm) kaputt('Das Datum fehlt oder ist ungültig')
  const merker = { weggelassen: Object.keys(datei).filter((f) => !['kennung', 'version', 'erstelltAm', 'daten'].includes(f)).length }
  const daten = uebernimmDaten(Object.hasOwn(datei, 'daten') ? datei.daten : null, datei.version, merker)
  return { ok: true, daten, erstelltUm, weggelassen: merker.weggelassen }
}

/** Text der Datei → { ok: true, daten, erstelltUm, weggelassen } oder { ok: false, grund }. Ändert nichts. */
export function pruefeSicherung(dateiText) {
  try { return pruefeInhalt(dateiText) } catch (fehler) {
    if (fehler instanceof Ablehnung) return { ok: false, grund: fehler.message }
    throw fehler
  }
}

const zwei = (zahl) => String(zahl).padStart(2, '0')

/**
 * daten = { uebungen, trainings, plaene, einstellungen }.
 * Gibt die Datei immer heraus. `warnung` ist gesetzt, wenn sie sich so nicht vollständig einspielen ließe.
 */
export function erstelleSicherung(daten, jetzt) {
  const { uebungen, trainings, plaene, einstellungen } = daten
  const dateiText = JSON.stringify({ kennung: KENNUNG, version: VERSION, erstelltAm: new Date(jetzt).toISOString(), daten: { uebungen, trainings, plaene, einstellungen } })
  const probe = pruefeSicherung(dateiText)
  let warnung = null
  if (!probe.ok) warnung = `Diese Sicherung ließe sich nicht einspielen. ${probe.grund}`
  else if (probe.weggelassen > 0) warnung = 'Einige Angaben würden beim Einspielen dieser Sicherung wegfallen.'
  const d = new Date(jetzt)
  const dateiname = `trainings-sicherung-${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}-${zwei(d.getHours())}${zwei(d.getMinutes())}.txt`
  return { text: dateiText, dateiname, warnung }
}

/** Was in einer geprüften Sicherung steckt, für die Anzeige vor dem Einspielen. */
export function fasseZusammen({ daten, erstelltUm, weggelassen }) {
  const fertige = daten.trainings.filter((t) => t.status === 'fertig')
  let von = null, bis = null
  for (const { start } of fertige) {
    if (von === null || start < von) von = start
    if (bis === null || start > bis) bis = start
  }
  return {
    erstelltUm, weggelassen, trainings: fertige.length, von, bis,
    laufendes: fertige.length < daten.trainings.length,
    saetze: fertige.reduce((summe, t) => summe + t.uebungen.reduce((s, u) => s + u.saetze.filter((satz) => satz.fertig).length, 0), 0),
    eigeneUebungen: daten.uebungen.length,
    workouts: daten.plaene.filter((p) => !p.archiviert).length,
  }
}

/**
 * Erinnern, wenn seit der letzten Sicherung ein Training fertig wurde und sie sieben Tage her ist.
 * Gab es noch keine (oder liegt sie nach einer verstellten Uhr in der Zukunft), zählt das älteste fertige Training.
 */
export function erinnerungFaellig(trainings, letzteSicherung, jetzt) {
  const bekannt = Number.isFinite(letzteSicherung) && letzteSicherung <= jetzt
  let seit = bekannt ? letzteSicherung : Infinity, neue = false
  for (const t of trainings) {
    if (t.status !== 'fertig' || (bekannt && t.ende <= letzteSicherung)) continue
    neue = true
    if (!bekannt && t.ende < seit) seit = t.ende
  }
  return neue && jetzt - seit >= 7 * TAG
}

const gleich = (a, b) => JSON.stringify(sortiert(a)) === JSON.stringify(sortiert(b))
// Die Reihenfolge der Felder zählt nicht.
const sortiert = (w) => (Array.isArray(w) ? w.map(sortiert)
  : istObjekt(w) ? Object.fromEntries(Object.keys(w).sort().map((k) => [k, sortiert(w[k])])) : w)

/**
 * Führt eine geprüfte Sicherung mit dem zusammen, was auf dem Gerät steht (Entscheidung 9B). Ändert nichts,
 * sondern liefert den neuen ganzen Stand für `ersetzeAlles`. Was es auf dem Gerät schon gibt, bleibt, wie es dort ist:
 * Es kann nach der Sicherung verbessert worden sein. Aus der Datei kommt nur dazu, was fehlt.
 * → { daten, neu: { trainings, uebungen, workouts }, anders, andereWorkouts }, die letzten beiden zählen, was hier anders steht als in der Datei
 */
export function fuehreZusammen(geraet, { daten: datei, erstelltUm }) {
  const dazu = (ablage) => {
    const da = new Set(geraet[ablage].map((e) => e.id))
    return datei[ablage].filter((e) => !da.has(e.id))
  }
  const trainings = dazu('trainings')
  const uebungen = dazu('uebungen')
  const plaene = dazu('plaene')
  const inDatei = new Map(datei.trainings.map((t) => [t.id, t]))
  const andere = (ablage) => {
    const dort = new Map(datei[ablage].map((e) => [e.id, e]))
    return geraet[ablage].filter((e) => dort.has(e.id) && !gleich(e, dort.get(e.id))).length
  }
  const einstellungen = { ...datei.einstellungen, ...geraet.einstellungen }
  if (datei.einstellungen.jeUebung || geraet.einstellungen.jeUebung) {
    const [dort, hier] = [datei.einstellungen.jeUebung ?? {}, geraet.einstellungen.jeUebung ?? {}]
    // Je Angabe, nicht je Übung: Sonst ginge eine Notiz verloren, nur weil hier schon eine Pause gemerkt ist.
    einstellungen.jeUebung = Object.fromEntries(Object.keys({ ...dort, ...hier }).map((uebungId) => [uebungId, { ...dort[uebungId], ...hier[uebungId] }]))
  }
  // Workouts aus der Datei, die hier noch keinen Platz haben, kommen dahinter.
  if (datei.einstellungen.workoutFolge || geraet.einstellungen.workoutFolge) {
    einstellungen.workoutFolge = [...new Set([...geraet.einstellungen.workoutFolge ?? [], ...datei.einstellungen.workoutFolge ?? []])]
  }
  // Eine Pause gehört zu dem laufenden Training, das aus der Datei kommt.
  if (trainings.some((t) => t.status === 'laeuft')) einstellungen.laufendePause = datei.einstellungen.laufendePause ?? null
  // Steht alles vom Gerät auch in der Datei, ist sie dessen letzte Sicherung. Sonst zählt die alte Angabe weiter.
  const bisher = geraet.einstellungen.letzteSicherung ?? null
  einstellungen.letzteSicherung = geraet.trainings.every((t) => inDatei.has(t.id) && gleich(t, inDatei.get(t.id)))
    ? Math.max(bisher ?? 0, erstelltUm) : bisher
  return {
    daten: {
      uebungen: [...geraet.uebungen, ...uebungen], trainings: [...geraet.trainings, ...trainings],
      plaene: [...geraet.plaene, ...plaene], einstellungen,
    },
    neu: { trainings: trainings.length, uebungen: uebungen.length, workouts: plaene.filter((p) => !p.archiviert).length },
    anders: andere('trainings'), andereWorkouts: andere('plaene'),
  }
}

/**
 * Spielt eine geprüfte Sicherung nach der Bestätigung ein, zusammen mit dem gerade gespeicherten Stand.
 * `ersetzeAlles` ist ein einziger Vorgang in der Datenbank. Nur deshalb stimmt der Satz „unverändert“.
 */
export async function spieleEin(geprueft, { leseAlles, ersetzeAlles }) {
  if (!geprueft.ok) return { ok: false, grund: geprueft.grund }
  try {
    let zweitgeraet;
    const geraet = await leseAlles()
    if (geraet.trainings.some((t) => t.status === 'laeuft')) return { ok: false, grund: 'Während eines Trainings kannst du keine Sicherung einspielen.' }
    const ergebnis = fuehreZusammen(geraet, geprueft)
    await ersetzeAlles(ergebnis.daten)
    return { ok: true, ...ergebnis }
  } catch (fehler) {
    return { ok: false, grund: `Das Einspielen hat nicht geklappt, deine bisherigen Daten sind unverändert. ${fehler?.message ?? ''}`.trim() }
  }
}

// ---------- Teil 2: Browser ----------

/** Datei aus <input type="file"> (ohne accept, manche Handys blenden die Datei sonst aus) → { ok: true, text } oder { ok: false, grund }. Prüft die Größe vor dem Lesen. */
export async function leseDatei(datei) {
  if (datei.size > GRENZEN.bytes) return { ok: false, grund: zuGross() }
  let bytes
  try { bytes = await datei.arrayBuffer() } catch { return { ok: false, grund: 'Die Datei lässt sich nicht lesen.' } }
  // fatal: Sonst würden beschädigte Umlaute still durch ein Ersatzzeichen ersetzt.
  try { return { ok: true, text: new TextDecoder('utf-8', { fatal: true }).decode(bytes) } } catch { return { ok: false, grund: 'Die Datei ist beschädigt oder keine Sicherung.' } }
}

function ladeHerunter({ text: inhalt, dateiname }, umgebung) {
  const adresse = umgebung.URL.createObjectURL(new umgebung.Blob([inhalt], { type: 'text/plain' }))
  const link = umgebung.document.createElement('a')
  link.href = adresse
  link.download = dateiname
  umgebung.document.body.append(link)
  link.click()
  link.remove()
  umgebung.setTimeout(() => umgebung.URL.revokeObjectURL(adresse), 60_000)
}

/**
 * Handy: Teilen-Menü, sonst Herunterladen. Direkt im Tipp aufrufen und die Sicherung vorher erstellen,
 * sonst verweigert der Browser das Teilen-Menü.
 * → { weg: 'geteilt' | 'heruntergeladen' | 'abgebrochen' }. Bei 'abgebrochen' letzteSicherung nicht setzen.
 */
export async function gibAus(sicherung, umgebung = globalThis) {
  const { navigator } = umgebung
  if (umgebung.matchMedia('(pointer: coarse)').matches && navigator.share && navigator.canShare) {
    // Eine Textdatei, weil Chrome auf Android .json nicht teilt (Entscheidung 10A).
    const datei = new umgebung.File([sicherung.text], sicherung.dateiname, { type: 'text/plain' })
    if (navigator.canShare({ files: [datei] })) {
      try {
        await navigator.share({ files: [datei] })
        return { weg: 'geteilt' }
      } catch (fehler) {
        if (fehler.name === 'AbortError') return { weg: 'abgebrochen' }
      }
    }
  }
  ladeHerunter(sicherung, umgebung)
  return { weg: 'heruntergeladen' }
}
