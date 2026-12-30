// Eine Übung ansehen: was sie trainiert, wie sie geht, was oft schiefläuft.
import { ANLEITUNGEN } from '../anleitungen.js'
import { GERAETE, MUSKELN } from '../uebungen.js'
import { koerper } from './koerper.js'
import { bau } from './teile.js'

const EINTRAGEN = {
  kurzhantel: 'Trag das Gewicht einer Hantel ein, nicht beide zusammen.',
  langhantel: 'Zähl das Gewicht der Stange mit.',
}
function eintragen({ art, geraet }) {
  if (art === 'zeit') return 'Trag ein, wie viele Sekunden du hältst.'
  if (art === 'koerpergewicht') return 'Trag nur zusätzliches Gewicht ein. Ohne lässt du das Feld leer.'
  return EINTRAGEN[geraet]
}

const punkte = (art, texte) => bau(art, {}, ...texte.map((text) => bau('li', { textContent: text })))

// `unten`: was am Ende der Seite steht, zum Beispiel die Taste zum Hinzufügen.
export function zeigeUebung(behaelter, uebung, ...unten) {
  const weitere = uebung.weitereMuskeln ?? []
  const anleitung = ANLEITUNGEN[uebung.id]
  const legende = bau('ul', { className: 'legende' },
    bau('li', { className: 'voll' }, 'Hauptmuskel: ', bau('b', { textContent: MUSKELN[uebung.muskel] })))
  if (weitere.length) legende.append(bau('li', { className: 'halb' }, 'Hilft mit: ', bau('b', { textContent: weitere.map((m) => MUSKELN[m]).join(', ') })))
  const hinweis = eintragen(uebung)
  behaelter.replaceChildren(
    bau('p', { className: 'geraet', textContent: GERAETE[uebung.geraet] }),
    koerper(uebung.muskel, weitere), legende,
    ...(anleitung ? [
      bau('p', { className: 'wirkung', textContent: anleitung.wirkung }),
      bau('h2', { textContent: 'So geht’s' }), punkte('ol', anleitung.schritte),
      bau('h2', { textContent: 'Häufige Fehler' }), punkte('ul', anleitung.fehler),
    ] : [bau('p', { className: 'wirkung', textContent: 'Deine eigene Übung. Eine Anleitung gibt es dazu nicht.' })]),
    ...(hinweis ? [bau('h2', { textContent: 'Eintragen' }), bau('p', { textContent: hinweis })] : []),
    ...unten,
  )
}
