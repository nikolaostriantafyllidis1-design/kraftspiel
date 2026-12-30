// Workouts: die mitgelieferten und die Regeln für die Liste.
// Reine Funktionen: kein Bildschirm, keine Datenbank.
//
// Mitgelieferte stehen nur hier. In der Ablage `plaene` liegen eigene und geänderte. Ein geändertes behält seine Kennung
// und ersetzt so das mitgelieferte. Ein gelöschtes mitgeliefertes bleibt dort als `archiviert` stehen, sonst käme es wieder.
// So bringt eine Sicherung die eigenen Änderungen auch auf ein neues Handy.
import { BEREICHE } from './uebungen.js'

export const uebungImWorkout = (uebungId) => ({ uebungId, pauseSek: null, notiz: '', wdhVon: null, wdhBis: null })
export const neuesWorkout = (id, name, uebungen = []) => ({ id, name, notiz: '', archiviert: false, uebungen: uebungen.map(uebungImWorkout) })

// Eine vergebene Kennung ändert sich nie, denn Trainings und geänderte Workouts verweisen darauf.
export const WORKOUTS = [
  neuesWorkout('push', 'Push', ['bankdruecken-langhantel', 'schraegbankdruecken-kurzhantel', 'schulterdruecken-kurzhantel', 'butterfly-maschine', 'seitheben-kurzhantel', 'trizepsdruecken-seil']),
  neuesWorkout('pull', 'Pull', ['latzug-breit', 'rudern-kabelzug', 'latzug-gestreckte-arme', 'face-pulls-kabelzug', 'curls-sz-stange', 'hammercurls-kurzhantel']),
  neuesWorkout('beine', 'Beine', ['kniebeuge-langhantel', 'rumaenisches-kreuzheben-langhantel', 'beinpresse-maschine', 'beinbeuger-liegend-maschine', 'beinstrecker-maschine', 'wadenheben-stehend-maschine']),
  neuesWorkout('oberkoerper', 'Oberkörper', ['bankdruecken-kurzhantel', 'latzug-breit', 'schulterdruecken-maschine', 'rudern-maschine', 'curls-kurzhantel', 'trizepsdruecken-kabelzug']),
  neuesWorkout('unterkoerper', 'Unterkörper', ['beinpresse-maschine', 'hip-thrust-langhantel', 'ausfallschritte-kurzhantel', 'beinbeuger-sitzend-maschine', 'wadenheben-sitzend-maschine', 'unterarmstuetz']),
  neuesWorkout('ganzkoerper', 'Ganzkörper', ['kniebeuge-langhantel', 'bankdruecken-langhantel', 'latzug-breit', 'rumaenisches-kreuzheben-langhantel', 'schulterdruecken-kurzhantel', 'unterarmstuetz']),
]

export const istMitgeliefert = (id) => WORKOUTS.some((w) => w.id === id)

// Was in der Liste steht: in der gewählten Reihenfolge, alles Übrige dahinter.
export function sichtbareWorkouts(plaene, folge = []) {
  const eigene = new Map(plaene.map((p) => [p.id, p]))
  const alle = [...WORKOUTS.map((w) => eigene.get(w.id) ?? w), ...plaene.filter((p) => !istMitgeliefert(p.id))]
  const stelle = (id) => (folge.includes(id) ? folge.indexOf(id) : folge.length)
  return alle.filter((w) => !w.archiviert).sort((a, b) => stelle(a.id) - stelle(b.id))
}

export const geloeschteMitgelieferte = (plaene) => WORKOUTS.filter((w) => plaene.some((p) => p.id === w.id && p.archiviert))

// Welche Bereiche die Hauptmuskeln treffen, in der Reihenfolge der Übungen.
export function bereicheVon(workout, findeUebung) {
  const muskeln = workout.uebungen.map((u) => findeUebung(u.uebungId)?.muskel)
  const namen = muskeln.map((m) => Object.values(BEREICHE).find((b) => b.muskeln.includes(m))?.name)
  return [...new Set(namen.filter(Boolean))]
}
