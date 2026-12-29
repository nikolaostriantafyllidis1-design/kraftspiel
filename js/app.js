// Start und Wechsel der Bildschirme
import { fassungMelden } from './fassung-melden.js'
import { zeigeOffline } from './ansichten/mehr.js'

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

// Trainings gibt es ab Paket 5. Dann fragt diese Funktion die Datenbank.
const trainingLaeuft = () => false

fassungMelden({ behaelter: document.querySelector('#meldung'), trainingLaeuft })
zeigeOffline(document.querySelector('#offline'))
