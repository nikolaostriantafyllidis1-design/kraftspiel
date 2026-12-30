// Start und Wechsel der Bildschirme
import { fassungMelden } from './fassung-melden.js'
import { speicher } from './speicher.js'
import { zeigeDauer, zeigeOffline } from './ansichten/mehr.js'
import { trainingsansicht } from './ansichten/training.js'
import { uebungswahl } from './ansichten/uebungswahl.js'

const reiter = [...document.querySelectorAll('nav a')]
const bereiche = [...document.querySelectorAll('main > section')]

const uebungen = uebungswahl({
  beiWahl(id) {
    training.nimmUebungAuf(id)
    // Ersetzt die Liste im Verlauf, damit „Zurück“ nicht wieder dorthin führt.
    location.replace('#training')
  },
})
const training = trainingsansicht({
  findeUebung: uebungen.finde,
  oeffneWahl() { location.hash = '#uebung-dazu' },
  beiStart: () => meldung.auffrischen(),
})

// Der Bereich steht in der Adresse. So bleibt er beim Neuladen und beim Zurückgehen stehen.
// Unterseiten nennen in `data-reiter` den Reiter, zu dem sie gehören.
function zeigeBereich() {
  uebungen.stelleEin(location.hash)
  const ziel = location.hash === '#uebung-dazu' ? '#uebungen' : location.hash
  const gewaehlt = bereiche.find((b) => `#${b.id}` === ziel) ?? bereiche[0]
  for (const b of bereiche) b.hidden = b !== gewaehlt
  for (const r of reiter) {
    if (r.hash === `#${gewaehlt.dataset.reiter ?? gewaehlt.id}`) r.setAttribute('aria-current', 'page')
    else r.removeAttribute('aria-current')
  }
  scrollTo(0, 0)
  if (gewaehlt.id === 'training') training.auffrischen()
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
async function ladeAlles(darfSchreiben) {
  for (const teil of document.querySelectorAll('#kein-training, #laufendes')) teil.inert = !darfSchreiben
  await uebungen.lade() // zuerst, das Training braucht die Namen eigener Übungen
  await training.lade()
  // Nach dem Neuladen kann die Auswahl offen sein, obwohl hier nichts eingetragen werden darf.
  if (uebungen.waehltAus() && !(darfSchreiben && training.laeuft())) location.replace('#training')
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
