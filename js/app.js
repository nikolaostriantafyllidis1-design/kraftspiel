// Start und Wechsel der Bildschirme
import { fassungMelden } from './fassung-melden.js'
import { speicher } from './speicher.js'
import { zeigeDauer, zeigeOffline } from './ansichten/mehr.js'
import { fortschrittsansicht } from './ansichten/fortschritt.js'
import { sicherungsansicht } from './ansichten/sicherung.js'
import { trainingsansicht } from './ansichten/training.js'
import { uebungswahl } from './ansichten/uebungswahl.js'
import { verlaufsansicht } from './ansichten/verlauf.js'
import { workoutansicht } from './ansichten/workouts.js'

const reiter = [...document.querySelectorAll('nav a')]
const bereiche = [...document.querySelectorAll('main > section')]

const uebungen = uebungswahl({
  imTraining: () => training.uebungen(),
  beiWahl(id, wofuer) {
    const ziel = { training, verlauf, workout: workouts, tausch: { nimmUebungAuf: (neue) => training.tausche(uebungen.getauschte(), neue) } }[wofuer]
    ziel.nimmUebungAuf(id)
    // Ersetzt die Liste in der Zurück-Taste, damit sie nicht wieder dorthin führt.
    location.replace(ziel.zurueckZu?.() ?? '#training')
  },
})
const fortschritt = fortschrittsansicht({ findeUebung: uebungen.finde })
const training = trainingsansicht({
  beiStart: fortschritt.vergissVergleich,
  beiGespeichert: fortschritt.zeigeVergleich,
  findeUebung: uebungen.finde,
  oeffneWahl() { location.hash = '#uebung-dazu' },
  // Nach dem Beenden stehen die Übungen in der Liste vorn.
  beiWechsel() {
    meldung.auffrischen()
    uebungen.lade()
    sicherung.lade()
  },
})
const verlauf = verlaufsansicht({
  findeUebung: uebungen.finde,
  starte: training.starte,
  waehleUebung(id) { location.hash = `#verlauf-uebung/${encodeURIComponent(id)}` },
  beiAenderung: () => uebungen.lade(),
})
const workouts = workoutansicht({
  findeUebung: uebungen.finde,
  starte: training.starteWorkout,
  waehleUebung(id) { location.hash = `#workout-uebung/${encodeURIComponent(id)}` },
})
const sicherung = sicherungsansicht({ beiEingespielt: () => ladeAlles(true) })

// Der Bereich steht in der Adresse. So bleibt er beim Neuladen und beim Zurückgehen stehen.
// Unterseiten nennen in `data-reiter` den Reiter, zu dem sie gehören.
function zeigeBereich() {
  uebungen.stelleEin(location.hash)
  const [seite] = location.hash.split('/')
  const ziel = { '#uebung-dazu': '#uebungen', '#uebung-tauschen': '#uebungen', '#verlauf-uebung': '#uebungen', '#workout-uebung': '#uebungen', '#training-uebung': '#uebung', '#workout-anleitung': '#uebung' }[seite] ?? seite
  const gewaehlt = bereiche.find((b) => `#${b.id}` === ziel) ?? bereiche[0]
  for (const b of bereiche) b.hidden = b !== gewaehlt
  for (const r of reiter) {
    if (r.hash === `#${gewaehlt.dataset.reiter ?? gewaehlt.id}`) r.setAttribute('aria-current', 'page')
    else r.removeAttribute('aria-current')
  }
  scrollTo(0, uebungen.nimmStelle(location.hash))
  if (gewaehlt.dataset.reiter === 'training' || gewaehlt.id === 'training') training.auffrischen()
  if (geladen) {
    nurImTraining()
    verlauf.zeige(location.hash)
    workouts.zeige(location.hash)
    fortschritt.zeige(location.hash)
    sicherung.zeige(location.hash)
  }
}

// Diese Seiten gehören zu einem Training. Nach dem Neuladen, mit „Zurück“ oder im zweiten Fenster
// können sie offen sein, obwohl hier nichts eingetragen werden darf.
let geladen = false
let darfSchreiben = false
function nurImTraining() {
  if (uebungen.waehltAus() === 'verlauf' && !(darfSchreiben && verlauf.zurueckZu() !== '#verlauf')) return location.replace(location.hash.replace('-uebung/', '-training/'))
  if (uebungen.waehltAus() === 'workout' && !darfSchreiben) return location.replace(location.hash.replace('-uebung/', '/'))
  // Nach dem Tauschen ist die alte Übung weg, „Zurück“ soll dort nicht noch einmal tauschen.
  if (uebungen.waehltAus() === 'tausch' && !(darfSchreiben && training.uebungen().includes(uebungen.getauschte()))) return location.replace('#training')
  const gebraucht = uebungen.waehltAus() === 'training' || ['#ordnen', '#einstellen', '#beenden', '#verwerfen'].includes(location.hash)
  if (gebraucht && !(darfSchreiben && training.laeuft())) location.replace('#training')
}
addEventListener('hashchange', () => {
  zeigeBereich()
  // Lag der Fokus im verlassenen Bereich, geht es bei der neuen Überschrift weiter.
  if (document.activeElement !== document.body && document.activeElement.checkVisibility()) return
  zurUeberschrift()
})
function zurUeberschrift() {
  const ueberschrift = bereiche.find((b) => !b.hidden).querySelector('h1')
  ueberschrift.tabIndex = -1
  ueberschrift.focus({ preventScroll: true })
}
zeigeBereich()

const meldung = fassungMelden({
  behaelter: document.querySelector('#meldung'),
  trainingLaeuft: async () => Boolean(await speicher.leseLaufendes()),
})

// Nur ein Fenster speichert. Ist es zu oder tippe ich hier auf die Taste, übernimmt dieses und liest alles frisch.
const fenster = document.querySelector('#fenster')
async function ladeAlles(darf) {
  darfSchreiben = darf
  for (const teil of document.querySelectorAll('#kein-training, #vergessen, #laufendes, #vt-inhalt, #vl-ja, #si-inhalt, #wo-inhalt, #wl-ja, #wn-form, #wr-inhalt')) teil.inert = !darfSchreiben
  await uebungen.lade() // zuerst, das Training braucht die Namen eigener Übungen
  await workouts.lade() // vor dem Training, damit die Liste schon steht, wenn die Startseite erscheint
  await training.lade(darf)
  uebungen.zeige() // beim Tauschen fehlen in der Liste die Übungen, die schon dabei sind
  geladen = true
  verlauf.vergiss()
  workouts.vergiss()
  nurImTraining()
  verlauf.zeige(location.hash)
  workouts.zeige(location.hash)
  fortschritt.zeige(location.hash)
  await sicherung.lade()
}
const hinweis = document.createElement('span')
hinweis.textContent = 'Die App ist schon in einem anderen Fenster offen. Hier kannst du nur nachsehen.'
const hierWeiter = document.createElement('button')
hierWeiter.type = 'button'
hierWeiter.textContent = 'Hier weitermachen'
hierWeiter.addEventListener('click', () => speicher.uebernimmFenster())
speicher.belegeFenster({
  beiWarten() {
    fenster.replaceChildren(hinweis, hierWeiter)
    ladeAlles(false)
  },
  beiFrei() {
    const getippt = document.activeElement === hierWeiter
    fenster.replaceChildren()
    if (getippt) zurUeberschrift()
    meldung.auffrischen()
    ladeAlles(true)
  },
})

zeigeOffline(document.querySelector('#offline'))
zeigeDauer(document.querySelector('#dauer'))
