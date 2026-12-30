// Übersicht des laufenden Trainings (Regel 16): zu einer Übung springen, umsortieren, löschen mit „Rückgängig“ (Regel 14).
import { holeZurueck, loescheSatz, loescheUebung, verschiebeSatz, verschiebeUebung } from '../ablauf-regeln.js'
import { bau, ordnungszeile, satzName, satzText } from './teile.js'

const SPERRE_MS = 500

export function ordnenansicht({ aktuelles, nenne, springe }) {
  const saetzeTitel = document.getElementById('ordnen-saetze-titel')
  const saetzeListe = document.getElementById('ordnen-saetze')
  const dran = document.getElementById('ordnen-dran')
  const uebungenListe = document.getElementById('ordnen-uebungen')
  const leer = document.getElementById('ordnen-leer')
  const fehler = document.getElementById('ordnen-fehler')
  const hinweis = document.getElementById('ordnen-hinweis')
  let zuletzt = null // { rueckgaengig, text }, darin steckt über `vorige` auch alles davor
  let gesperrtBis = 0

  const gilt = () => zuletzt?.rueckgaengig.trainingId === aktuelles()?.training.id

  async function uebernimm(training) {
    const gesichert = aktuelles().ersetze(training)
    zeichne()
    fehler.textContent = await gesichert
  }

  function loesche(ergebnis, text) {
    // Nach dem Löschen rückt die nächste Zeile unter den Finger.
    if (performance.now() < gesperrtBis || !ergebnis.ok) return
    zuletzt = { rueckgaengig: ergebnis.rueckgaengig, text, davor: gilt() ? zuletzt : null }
    uebernimm(ergebnis.training)
    zeigeHinweis(`${text} gelöscht.`)
    hinweis.querySelector('button').focus({ preventScroll: true })
    gesperrtBis = performance.now() + SPERRE_MS
  }

  function rueckgaengig() {
    const { rueckgaengig: was, text, davor } = zuletzt
    const ergebnis = holeZurueck(aktuelles().training, was)
    zuletzt = davor
    if (ergebnis.ok) uebernimm(ergebnis.training)
    zeigeHinweis(ergebnis.ok ? `${text} ist wieder da.` : `${text} ist schon da.`)
    if (!zuletzt) document.getElementById('titel-ordnen').focus({ preventScroll: true })
  }

  function zeigeHinweis(text) {
    const taste = bau('button', { type: 'button', textContent: 'Rückgängig', onclick: rueckgaengig })
    if (zuletzt && !text.startsWith(`${zuletzt.text} gelöscht`)) taste.textContent = `Auch ${zuletzt.text} zurückholen`
    hinweis.replaceChildren(bau('span', { textContent: text }), ...(zuletzt ? [taste] : []))
  }

  function zeichne() {
    const lauf = aktuelles()
    const { training } = lauf
    const jetzige = training.uebungen.find((u) => u.uebungId === lauf.gewaehlteUebung())
    leer.hidden = training.uebungen.length > 0
    document.getElementById('ordnen-uebungen-titel').hidden = !training.uebungen.length
    dran.hidden = !jetzige
    saetzeTitel.hidden = !jetzige
    saetzeListe.hidden = !jetzige
    if (jetzige) {
      const { uebungId, saetze } = jetzige
      document.getElementById('ordnen-dran-name').textContent = nenne(uebungId)
      document.getElementById('ordnen-tauschen').href = `#uebung-tauschen/${encodeURIComponent(uebungId)}`
      saetzeTitel.textContent = `Sätze: ${nenne(uebungId)}`
      saetzeListe.replaceChildren(...saetze.map((satz, i) => ordnungszeile({
        liste: saetzeListe,
        schluessel: satz.id, stelle: i, anzahl: saetze.length,
        name: satzName(saetze, i),
        angabe: satz.fertig ? `✓ ${satzText(satz, lauf.artVon(uebungId))}` : 'offen',
        verschiebe: (nach) => uebernimm(verschiebeSatz(aktuelles().training, uebungId, satz.id, nach).training),
        // Eine Übung ohne Satz gibt es nicht: Mit dem letzten Satz geht auch sie.
        entferne: () => (saetze.length === 1 ? entferneUebung(uebungId)
          : loesche(loescheSatz(aktuelles().training, uebungId, satz.id, gilt() ? zuletzt?.rueckgaengig : null), satzName(saetze, i))),
      })))
    }
    uebungenListe.replaceChildren(...training.uebungen.map(({ uebungId, saetze }, i) => ordnungszeile({
      liste: uebungenListe,
      schluessel: uebungId, stelle: i, anzahl: training.uebungen.length,
      name: nenne(uebungId),
      angabe: `${saetze.every((s) => s.fertig) ? '✓ ' : ''}${saetze.filter((s) => s.fertig).length} von ${saetze.length} fertig`,
      ziel: '#training',
      beiTipp: () => springe(uebungId),
      verschiebe: (nach) => uebernimm(verschiebeUebung(aktuelles().training, uebungId, nach).training),
      entferne: () => entferneUebung(uebungId),
    })))
    if (jetzige) uebungenListe.children[training.uebungen.indexOf(jetzige)].querySelector('a').setAttribute('aria-current', 'true')
  }

  function entferneUebung(uebungId) {
    loesche(loescheUebung(aktuelles().training, uebungId, gilt() ? zuletzt?.rueckgaengig : null), nenne(uebungId))
  }

  return {
    zeige(adresse) {
      if (!aktuelles() || adresse !== '#ordnen') return
      if (!gilt()) zuletzt = null
      fehler.textContent = ''
      if (zuletzt) zeigeHinweis(`${zuletzt.text} gelöscht.`)
      else hinweis.replaceChildren()
      zeichne()
    },
    vergiss() { zuletzt = null },
  }
}
