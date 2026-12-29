// Start und Wechsel der Bildschirme
import { fassungMelden } from './fassung-melden.js'
import { speicher } from './speicher.js'
import { zeigeDauer, zeigeOffline } from './ansichten/mehr.js'

const reiter = [...document.querySelectorAll('nav a')]

// Der Reiter steht in der Adresse. So bleibt er beim Neuladen und beim Zurückgehen stehen.
function zeigeReiter() {
  const gewaehlt = reiter.find((r) => r.hash === location.hash) ?? reiter[0]
  for (const r of reiter) {
    document.querySelector(r.hash).hidden = r !== gewaehlt
    if (r === gewaehlt) r.setAttribute('aria-current', 'page')
    else r.removeAttribute('aria-current')
  }
  scrollTo(0, 0)
}
addEventListener('hashchange', zeigeReiter)
zeigeReiter()

const meldung = fassungMelden({
  behaelter: document.querySelector('#meldung'),
  trainingLaeuft: async () => Boolean(await speicher.leseLaufendes()),
})

// Nur das erste Fenster speichert. Ist es zu, übernimmt das nächste und liest alles frisch.
const fenster = document.querySelector('#fenster')
speicher.belegeFenster({
  beiWarten() {
    fenster.textContent = 'Die App ist schon in einem anderen Fenster offen. Hier kannst du nur nachsehen.'
  },
  beiFrei() {
    fenster.textContent = ''
    meldung.auffrischen()
  },
})

zeigeOffline(document.querySelector('#offline'))
zeigeDauer(document.querySelector('#dauer'))
