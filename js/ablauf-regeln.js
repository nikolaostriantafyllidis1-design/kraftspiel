// Regeln für den Ablauf eines Trainings: anlegen, löschen, zurückholen, umordnen, beenden.
// Reine Funktionen: kein Bildschirm, keine Datenbank, keine eigene Uhr. Zeiten sind Millisekunden.
// Eingaben bleiben unverändert. Was scheitern kann, liefert { ok: false, grund }.
// Regelnummern beziehen sich auf Abschnitt 5 im Umsetzungsplan.
import { anzahlSaetze, istVergessen, letztesMal, letzterHaken } from './rechnen.js'

const STANDARD_NAME = 'Training'
const FELDER = ['kg', 'wdh', 'sek']

const nein = (grund) => ({ ok: false, grund })
const nameOderStandard = (name) => (typeof name === 'string' && name.trim()) || STANDARD_NAME
const hatWerte = (satz) => FELDER.some((feld) => Number.isFinite(satz[feld]))
const zaehle = (training, passt) =>
  training.uebungen.reduce((summe, u) => summe + u.saetze.filter(passt).length, 0)

// --- Anlegen ---------------------------------------------------------------
export function neuesTraining({ id, jetzt, name }) {
  return {
    id, name: nameOderStandard(name), planId: null,
    start: jetzt, ende: null, status: 'laeuft', notiz: '', uebungen: [],
  }
}

export const leererSatz = (art, neueId) => ({ id: neueId('satz-'), art, kg: null, wdh: null, sek: null, fertig: false, fertigUm: null })

// Regel 3: so viele Sätze wie beim letzten Mal, sonst drei. Aufwärmsätze stehen vorn.
export function uebungFuersTraining(uebungId, { fertige, neueId, pauseSek }) {
  const arten = letztesMal(fertige, uebungId).aufwaermen.map(() => 'aufwaermen')
  while (arten.length < anzahlSaetze(fertige, uebungId)) arten.push('normal')
  return { uebungId, pauseSek, notiz: '', saetze: arten.map((art) => leererSatz(art, neueId)) }
}

// Aus einem Workout. Werte stehen keine darin: Die grauen Vorschläge kommen vom letzten Mal.
export function trainingAus(workout, { neueId, jetzt, fertige, pauseFuer }) {
  return {
    ...neuesTraining({ id: neueId(), jetzt, name: workout.name }),
    planId: workout.id,
    uebungen: workout.uebungen.map(({ uebungId }) => uebungFuersTraining(uebungId, { fertige, neueId, pauseSek: pauseFuer(uebungId) })),
  }
}

// --- Listen ----------------------------------------------------------------
const ohne = (liste, stelle) => liste.filter((_, i) => i !== stelle)
const mit = (liste, stelle, stueck) => [...liste.slice(0, stelle), stueck, ...liste.slice(stelle)]

function mitSaetzen(training, uebungId, saetze) {
  const uebungen = training.uebungen.map((u) => (u.uebungId === uebungId ? { ...u, saetze } : u))
  return { ...training, uebungen }
}

// --- Löschen und Rückgängig (Regel 14) -------------------------------------
// Die alte Stelle hängt an den Nachbarn, nicht an einer Nummer: hinter dem nächsten früheren
// Vorgänger, der noch da ist, sonst vor dem nächsten früheren Nachfolger.
function alteStelle(ids, reihe, id) {
  const platz = reihe.indexOf(id)
  for (let i = platz - 1; i >= 0; i--) {
    const da = ids.indexOf(reihe[i])
    if (da >= 0) return da + 1
  }
  for (let i = platz + 1; i < reihe.length; i++) {
    const da = ids.indexOf(reihe[i])
    if (da >= 0) return da
  }
  return Math.min(platz, ids.length)
}

// Reihenfolge beim Löschen. Vorher Gelöschtes behält darin seinen Platz,
// damit mehrere Löschungen in jeder Reihenfolge zurückkommen können.
function merkeReihe(ids, trainingId, liste, vorige) {
  let alt = vorige
  while (alt && (alt.trainingId !== trainingId || alt.liste !== liste)) alt = alt.vorige
  let reihe = ids
  for (const id of alt?.reihe ?? []) {
    if (!reihe.includes(id)) reihe = mit(reihe, alteStelle(reihe, alt.reihe, id), id)
  }
  return reihe
}

const UEBUNGEN = 'uebungen'

// „vorige“ ist das letzte Rückgängig, falls es eines gibt.
export function loescheSatz(training, uebungId, satzId, vorige = null) {
  const uebung = training.uebungen.find((u) => u.uebungId === uebungId)
  const stelle = uebung ? uebung.saetze.findIndex((s) => s.id === satzId) : -1
  if (stelle < 0) return nein('fehlt')
  const liste = `saetze:${uebungId}`
  const reihe = merkeReihe(uebung.saetze.map((s) => s.id), training.id, liste, vorige)
  return {
    ok: true,
    training: mitSaetzen(training, uebungId, ohne(uebung.saetze, stelle)),
    rueckgaengig: { trainingId: training.id, liste, uebungId, satz: { ...uebung.saetze[stelle] }, reihe, vorige },
  }
}

// Diese beiden und `verschiebeUebung` gelten auch für Workouts. Deren Übungen haben keine Sätze.
export function loescheUebung(training, uebungId, vorige = null) {
  const stelle = training.uebungen.findIndex((u) => u.uebungId === uebungId)
  if (stelle < 0) return nein('fehlt')
  const uebung = structuredClone(training.uebungen[stelle])
  const reihe = merkeReihe(training.uebungen.map((u) => u.uebungId), training.id, UEBUNGEN, vorige)
  return {
    ok: true,
    training: { ...training, uebungen: ohne(training.uebungen, stelle) },
    rueckgaengig: { trainingId: training.id, liste: UEBUNGEN, uebungId, uebung, reihe, vorige },
  }
}

export function holeZurueck(training, rueckgaengig) {
  if (rueckgaengig.trainingId !== training.id) return nein('anderes-training')
  return rueckgaengig.satz ? holeSatz(training, rueckgaengig) : holeUebung(training, rueckgaengig)
}

function holeSatz(training, { uebungId, satz, reihe }) {
  const uebung = training.uebungen.find((u) => u.uebungId === uebungId)
  if (!uebung) return nein('uebung-fehlt')
  const ids = uebung.saetze.map((s) => s.id)
  if (ids.includes(satz.id)) return nein('schon-da')
  const saetze = mit(uebung.saetze, alteStelle(ids, reihe, satz.id), { ...satz })
  return { ok: true, training: mitSaetzen(training, uebungId, saetze) }
}

// Wurde die Übung inzwischen neu gewählt, gibt es sie trotzdem nur einmal (Regel 3):
// alte Sätze zuerst, dahinter die neu eingetragenen. Leere neue Sätze entfallen.
function holeUebung(training, { uebungId, uebung, reihe }) {
  const neu = training.uebungen.find((u) => u.uebungId === uebungId)
  const alteIds = (uebung.saetze ?? []).map((s) => s.id)
  if (neu && (!alteIds.length || neu.saetze.some((s) => alteIds.includes(s.id)))) return nein('schon-da')
  const dazu = neu ? neu.saetze.filter((s) => s.fertig || hatWerte(s)) : []
  const andere = training.uebungen.filter((u) => u !== neu)
  const stelle = alteStelle(andere.map((u) => u.uebungId), reihe, uebungId)
  const zurueck = structuredClone(uebung)
  if (uebung.saetze) zurueck.saetze.push(...dazu.map((s) => ({ ...s })))
  return { ok: true, training: { ...training, uebungen: mit(andere, stelle, zurueck) } }
}

// --- Umordnen --------------------------------------------------------------
// „nach“ ist die Stelle danach, 0 ist oben. Über den Rand hinaus bleibt es am Rand.
export function verschiebe(liste, von, nach) {
  if (!Number.isInteger(nach)) throw new RangeError(`Unbekannte Stelle: ${nach}`)
  const ziel = Math.min(Math.max(nach, 0), liste.length - 1)
  return mit(ohne(liste, von), ziel, liste[von])
}

export function verschiebeUebung(training, uebungId, nach) {
  const von = training.uebungen.findIndex((u) => u.uebungId === uebungId)
  if (von < 0) return nein('fehlt')
  return { ok: true, training: { ...training, uebungen: verschiebe(training.uebungen, von, nach) } }
}

export function verschiebeSatz(training, uebungId, satzId, nach) {
  const uebung = training.uebungen.find((u) => u.uebungId === uebungId)
  const von = uebung ? uebung.saetze.findIndex((s) => s.id === satzId) : -1
  if (von < 0) return nein('fehlt')
  return { ok: true, training: mitSaetzen(training, uebungId, verschiebe(uebung.saetze, von, nach)) }
}

// --- Tauschen (Regel 17) ------------------------------------------------------
// `neue` kommt aus `uebungFuersTraining`. Fertige Sätze bleiben bei der alten Übung, die neue bekommt die restlichen.
export function tauscheUebung(training, uebungId, neue, neueId) {
  const stelle = training.uebungen.findIndex((u) => u.uebungId === uebungId)
  if (stelle < 0) return nein('fehlt')
  if (training.uebungen.some((u) => u.uebungId === neue.uebungId)) return nein('schon-da')
  const alte = training.uebungen[stelle]
  const fertige = alte.saetze.filter((s) => s.fertig)
  const rest = alte.saetze.filter((s) => !s.fertig && s.art !== 'aufwaermen')
  const dafuer = fertige.length
    ? [{ ...alte, saetze: fertige }, rest.length ? { ...neue, saetze: rest.map(() => leererSatz('normal', neueId)) } : neue]
    : [neue]
  const uebungen = training.uebungen.flatMap((u, i) => (i === stelle ? dafuer : [u]))
  return { ok: true, training: { ...training, uebungen } }
}

// --- Übersicht (Regel 16) -----------------------------------------------------
// Die nächste andere Übung mit offenen Sätzen, erst weiter hinten, dann von vorn. Sonst null.
export function danach(training, uebungId) {
  const hier = training.uebungen.findIndex((u) => u.uebungId === uebungId)
  const andere = [...training.uebungen.slice(hier + 1), ...training.uebungen.slice(0, Math.max(0, hier))]
  return andere.find((u) => u.saetze.some((s) => !s.fertig))?.uebungId ?? null
}

// --- Abschluss (Regel 12) --------------------------------------------------
// Fertige Aufwärmsätze zählen als fertige Sätze, stehen aber auch einzeln da.
export function abschluss(training, ende) {
  const offene = training.uebungen
    .map((u) => {
      const offen = u.saetze.filter((s) => !s.fertig)
      return {
        uebungId: u.uebungId,
        anzahl: offen.length,
        uebungFaelltWeg: offen.length === u.saetze.length,
      }
    })
    .filter((o) => o.anzahl > 0 || o.uebungFaelltWeg)
  const fertige = zaehle(training, (s) => s.fertig)
  return {
    name: nameOderStandard(training.name),
    dauerMs: Math.max(0, ende - training.start),
    fertige,
    davonAufwaermen: zaehle(training, (s) => s.fertig && s.art === 'aufwaermen'),
    offene,
    offeneZahl: zaehle(training, (s) => !s.fertig),
    speicherbar: fertige > 0,
  }
}

export function beende(training, ende, name = training.name) {
  if (training.status !== 'laeuft') return nein('laeuft-nicht')
  const uebungen = training.uebungen
    .map((u) => ({ ...u, saetze: u.saetze.filter((s) => s.fertig).map((s) => ({ ...s })) }))
    .filter((u) => u.saetze.length > 0)
  if (!uebungen.length) return nein('kein-fertiger-satz')
  return {
    ok: true,
    training: {
      ...training, name: nameOderStandard(name), uebungen,
      ende: Math.max(ende, training.start), status: 'fertig',
    },
  }
}

// --- Eingetippt, aber nicht abgehakt (Regel 12) ----------------------------
// `werteJeSatz`: Kennung des Satzes -> Werte. Diese Sätze gelten als abgehakt, Zeitpunkt ist `um`.
export function zaehleMit(training, werteJeSatz, um) {
  const uebungen = training.uebungen.map((u) => ({
    ...u,
    saetze: u.saetze.map((s) => (!s.fertig && werteJeSatz.has(s.id) ? { ...s, ...werteJeSatz.get(s.id), fertig: true, fertigUm: um } : s)),
  }))
  return { ...training, uebungen }
}

// --- Vergessenes Training (Regel 13) ---------------------------------------
// Nach „Fortsetzen“ fragt die App erst nach weiteren vier Stunden ohne Haken wieder.
export function mussFragen(training, jetzt, fortgesetztUm = null) {
  if (training.status !== 'laeuft' || !istVergessen(training, jetzt)) return false
  return fortgesetztUm === null || istVergessen({ start: fortgesetztUm, uebungen: [] }, jetzt)
}

// Ein vergessenes Training endet mit dem letzten Haken, jedes andere jetzt.
export function endeVon(training, jetzt, fortgesetztUm = null) {
  const ende = mussFragen(training, jetzt, fortgesetztUm) ? letzterHaken(training) ?? training.start : jetzt
  return Math.max(ende, training.start)
}

// --- Verlauf (Paket 10) ------------------------------------------------------
// Gleiche Übungen, gleich viele Sätze je Satzart, aber keine Werte: Die grauen Vorschläge kommen vom letzten Mal.
export function wiederhole(training, { neueId, jetzt }) {
  return {
    ...neuesTraining({ id: neueId(), jetzt, name: training.name }),
    planId: training.planId ?? null,
    uebungen: training.uebungen.map((u) => ({
      uebungId: u.uebungId, pauseSek: u.pauseSek ?? null, notiz: '',
      saetze: u.saetze.map((s) => leererSatz(s.art, neueId)),
    })),
  }
}

// Ein fertiges Training hat nur fertige Sätze. Was noch Zahlen braucht, wird nicht mitgespeichert.
export const nurFertiges = (training) => ({
  ...training,
  uebungen: training.uebungen.map((u) => ({ ...u, saetze: u.saetze.filter((s) => s.fertig) })).filter((u) => u.saetze.length),
})

export const gesamtdauer = (training) => Math.max(0, training.ende - training.start)
