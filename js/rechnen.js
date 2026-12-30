// Reine Regeln: kein Bildschirm, keine Datenbank, keine eigene Uhr.
// Zeiten sind Millisekunden. Leere Felder im Satz sind null oder fehlen.
// Regelnummern beziehen sich auf Abschnitt 5 im Umsetzungsplan.

const STANDARD_SAETZE = 3
const VERGESSEN_NACH_MS = 4 * 60 * 60 * 1000
const FELDER = ['kg', 'wdh', 'sek']

const istZahl = (wert) => Number.isFinite(wert)
const artVon = (satz) => (satz.art === 'aufwaermen' ? 'aufwaermen' : 'normal')

// --- Eingaben (Regel 8) ----------------------------------------------------
const KOMMAZAHL = /^\d+([.,]\d{1,2})?$/
const GANZE_ZAHL = /^\d+$/

// Passt der Text nicht genau, wird er abgelehnt, nie zurechtgerundet.
function lese(text, form, von, bis) {
  if (typeof text !== 'string') return { ok: false }
  const sauber = text.trim()
  if (!form.test(sauber)) return { ok: false }
  const wert = Number(sauber.replace(',', '.'))
  return wert >= von && wert <= bis ? { ok: true, wert } : { ok: false }
}

export const leseKg = (text) => lese(text, KOMMAZAHL, 0, 999.99)
export const leseWdh = (text) => lese(text, GANZE_ZAHL, 1, 999)
export const leseSek = (text) => lese(text, GANZE_ZAHL, 1, 3600)

// --- Letztes Mal (Regeln 3 und 4) ------------------------------------------
export function letztesMal(trainings, uebungId) {
  let juengstes = null
  let uebung = null
  for (const training of trainings) {
    if (training.status !== 'fertig') continue
    if (juengstes && training.start <= juengstes.start) continue
    // Ohne fertigen Satz wurde die Übung nicht gemacht. Dann gelten die Werte davor.
    const gefunden = training.uebungen.find((u) => u.uebungId === uebungId && u.saetze.some((s) => s.fertig))
    if (gefunden) {
      juengstes = training
      uebung = gefunden
    }
  }
  // Kopien, damit niemand über das Ergebnis alte Trainings verändert.
  const fertige = (uebung ? uebung.saetze : []).filter((s) => s.fertig).map((s) => ({ ...s }))
  return {
    normal: fertige.filter((s) => artVon(s) === 'normal'),
    aufwaermen: fertige.filter((s) => artVon(s) === 'aufwaermen'),
  }
}

// Zählt normale Sätze und Aufwärmsätze zusammen.
export function anzahlSaetze(trainings, uebungId) {
  const { normal, aufwaermen } = letztesMal(trainings, uebungId)
  return normal.length + aufwaermen.length || STANDARD_SAETZE
}

// --- Graue Vorschläge (Regel 5) --------------------------------------------
// „Satz darüber“ ist der nächste Satz weiter oben mit gleicher Satzart.
// Von dort zählen nur eingetragene Werte, keine grauen Vorschläge.
export function vorschlag(saetze, index, feld, letztes) {
  if (!FELDER.includes(feld)) throw new RangeError(`Unbekanntes Feld: ${feld}`)
  const satz = saetze[index]
  if (!satz) return null

  const art = artVon(satz)
  const vorher = saetze.slice(0, index).filter((s) => artVon(s) === art)
  const stelle = vorher.length
  const darueber = vorher[stelle - 1]

  const alt = letztes[art][stelle]?.[feld]
  if (istZahl(alt)) {
    // Waren beide Sätze letztes Mal gleich schwer, gilt das heute abgehakte Gewicht darüber auch hier.
    const gleichSchwer = feld === 'kg' && letztes[art][stelle - 1]?.kg === alt
    return gleichSchwer && darueber?.fertig && istZahl(darueber.kg) ? darueber.kg : alt
  }
  const oben = darueber?.[feld]
  return istZahl(oben) ? oben : null
}

// --- Zeit (Regeln 10 und 13) -----------------------------------------------
// Ohne Endzeitpunkt (null) läuft keine Pause.
export function pausenStand(endeUm, jetzt) {
  if (!istZahl(endeUm) || endeUm <= jetzt) return { laeuft: false, restSek: 0 }
  return { laeuft: true, restSek: Math.ceil((endeUm - jetzt) / 1000) }
}

export function letzterHaken(training) {
  let letzter = null
  for (const uebung of training.uebungen) {
    for (const satz of uebung.saetze) {
      if (!satz.fertig || !istZahl(satz.fertigUm)) continue
      if (letzter === null || satz.fertigUm > letzter) letzter = satz.fertigUm
    }
  }
  return letzter
}

// Genau vier Stunden gelten noch nicht als vergessen.
export function istVergessen(training, jetzt) {
  return jetzt - (letzterHaken(training) ?? training.start) > VERGESSEN_NACH_MS
}
