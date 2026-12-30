// Regeln für den Fortschritt: bester Satz, Vergleich, Bestwerte, Zeiträume.
// Reine Funktionen: kein Bildschirm, keine Datenbank, keine eigene Uhr. Zeiten sind Millisekunden.
// Regelnummern beziehen sich auf Abschnitt 5 im Umsetzungsplan.

const HOECHSTENS_WDH = 10 // darüber wird die Schätzung ungenau
const FAST_GLEICH = 0.025
const WOCHE = 7 * 24 * 60 * 60 * 1000

// --- Zeiträume (Regel 21) ----------------------------------------------------
export const ZEITRAEUME = [
  { id: '1m', name: '1 Monat', monate: 1 }, { id: '3m', name: '3 Monate', monate: 3 }, { id: '6m', name: '6 Monate', monate: 6 },
  { id: '1j', name: '1 Jahr', monate: 12 }, { id: '3j', name: '3 Jahre', monate: 36 }, { id: '5j', name: '5 Jahre', monate: 60 },
]

// Derselbe Tag vor so vielen Monaten, null Uhr. Gibt es ihn dort nicht, der letzte des Monats.
export function beginnVor(monate, jetzt) {
  const heute = new Date(jetzt)
  const letzter = new Date(heute.getFullYear(), heute.getMonth() - monate + 1, 0).getDate()
  return new Date(heute.getFullYear(), heute.getMonth() - monate, Math.min(heute.getDate(), letzter)).getTime()
}

export function waehlbareZeitraeume(trainings, jetzt) {
  const aeltestes = trainings.reduce((min, t) => Math.min(min, t.start), Infinity)
  return ZEITRAEUME.filter((_, i) => i < 2 || aeltestes < beginnVor(ZEITRAEUME[i - 1].monate, jetzt))
}

// --- Bester Satz (Regel 19) --------------------------------------------------
const zahl = (wert) => (Number.isFinite(wert) ? wert : 0)
const formel = (kg, wdh) => (wdh === 1 ? kg : kg * (1 + wdh / 30))

export const maximum = ({ kg, wdh }) => (Number.isFinite(kg) && wdh >= 1 && wdh <= HOECHSTENS_WDH ? formel(kg, wdh) : null)

function rang(satz, art) {
  if (art === 'zeit') return [satz.sek]
  if (art === 'koerpergewicht') return [zahl(satz.kg), satz.wdh]
  return [formel(satz.kg, Math.min(satz.wdh, HOECHSTENS_WDH)), satz.wdh]
}
const mehr = (a, b) => { const i = a.findIndex((w, stelle) => w !== b[stelle]); return i >= 0 && a[i] > b[i] }

// Bei Gleichstand der frühere.
export const besterSatz = (saetze, art) =>
  saetze.reduce((bester, satz) => (!bester || mehr(rang(satz, art), rang(bester, art)) ? satz : bester), null)

const NOETIG = { gewicht: ['kg', 'wdh'], koerpergewicht: ['wdh'], zeit: ['sek'] }

// Alle Trainings mit dieser Übung, das älteste zuerst: [{ trainingId, start, saetze, bester }]
export function reiheVon(trainings, uebungId, art) {
  return trainings.flatMap((t) => {
    const saetze = (t.uebungen.find((u) => u.uebungId === uebungId)?.saetze ?? [])
      .filter((s) => s.fertig && s.art !== 'aufwaermen' && NOETIG[art].every((feld) => Number.isFinite(s[feld])))
    return saetze.length ? [{ trainingId: t.id, start: t.start, saetze, bester: besterSatz(saetze, art) }] : []
  }).sort((a, b) => a.start - b.start)
}

// --- Vergleich (Regel 20) ----------------------------------------------------
// Liefert 'staerker', 'gleich', 'schwaecher' oder 'anders', wenn es sich nicht vergleichen lässt.
export function vergleiche(alt, neu, art) {
  if (art === 'zeit') return stand(neu.sek - alt.sek)
  const kg = Math.sign(zahl(neu.kg) - zahl(alt.kg))
  const wdh = Math.sign(neu.wdh - alt.wdh)
  if (kg * wdh >= 0) return stand(kg + wdh)
  const [vorher, nachher] = [maximum(alt), maximum(neu)]
  if (art !== 'gewicht' || vorher === null || nachher === null) return 'anders'
  return Math.abs(nachher - vorher) <= vorher * FAST_GLEICH ? 'gleich' : stand(nachher - vorher)
}
const stand = (unterschied) => (unterschied > 0 ? 'staerker' : unterschied < 0 ? 'schwaecher' : 'gleich')

export function entwicklung(reihe, art) {
  if (reihe.length < 2) return { stand: 'offen', vorher: null, jetzt: reihe[0]?.bester ?? null }
  const aus = (teil) => besterSatz(teil.map((r) => r.bester), art)
  const vorher = aus(reihe.slice(0, reihe.length >= 4 ? 2 : 1))
  const jetzt = aus(reihe.slice(reihe.length >= 3 ? -2 : -1))
  return { stand: vergleiche(vorher, jetzt, art), vorher, jetzt }
}

// --- Bestwerte ---------------------------------------------------------------
// Das erste Mal zählt. Liefert [{ was, abWdh?, satz, trainingId, start }].
export function bestwerte(reihe, art) {
  const alle = reihe.flatMap(({ trainingId, start, saetze }) => saetze.map((satz) => ({ satz, trainingId, start })))
  const hoechster = (was, wert, passt = () => true) => {
    const bester = alle.filter((e) => passt(e.satz)).reduce((b, e) => (!b || mehr(wert(e.satz), wert(b.satz)) ? e : b), null)
    return bester ? [{ was, ...bester }] : []
  }
  if (art === 'zeit') return hoechster('zeit', (s) => [s.sek])
  if (art === 'koerpergewicht') {
    return [...hoechster('wdh', (s) => [s.wdh, zahl(s.kg)]), ...hoechster('zusatz', (s) => [s.kg, s.wdh], (s) => s.kg > 0)]
  }
  const schwerster = hoechster('schwerster', (s) => [s.kg, s.wdh])
  const liste = [...schwerster, ...hoechster('maximum', (s) => [maximum(s)], (s) => maximum(s) !== null)]
  // Gilt dasselbe Gewicht auch für mehr Wiederholungen, steht nur die höhere Zahl da.
  let zuletzt = null
  const abWdh = [12, 10, 8, 5].flatMap((ab) => {
    const [e] = hoechster('abWdh', (s) => [s.kg, s.wdh], (s) => s.wdh >= ab)
    if (!e || e.satz.kg === zuletzt || e.satz === schwerster[0].satz) return []
    zuletzt = e.satz.kg
    return [{ ...e, abWdh: ab }]
  })
  return [...liste, ...abWdh.reverse()]
}

// --- Nach dem Training (Regel 23) --------------------------------------------
// Vergleicht jede Übung mit dem letzten Mal davor. `artVon(uebungId, saetze)` liefert die Art der Übung.
export function vergleichMitLetztem(training, trainings, artVon) {
  const davor = trainings.filter((t) => t.id !== training.id && t.start < training.start)
  return training.uebungen.flatMap(({ uebungId, saetze }) => {
    const art = artVon(uebungId, saetze)
    const [heute] = reiheVon([training], uebungId, art)
    if (!heute) return []
    const frueher = reiheVon(davor, uebungId, art)
    const letztes = frueher.at(-1)
    if (!letztes) return [{ uebungId, art, stand: 'neu', jetzt: heute.bester, vorher: null, dazu: 0, bestwert: false }]
    let stufe = vergleiche(letztes.bester, heute.bester, art)
    let dazu = 0
    const feld = art === 'zeit' ? 'sek' : 'wdh'
    const gleicherSatz = zahl(letztes.bester.kg) === zahl(heute.bester.kg) && letztes.bester[feld] === heute.bester[feld]
    const gleichSchwer = new Set([...letztes.saetze, ...heute.saetze].map((s) => zahl(s.kg))).size === 1
    if (gleicherSatz && gleichSchwer) {
      const summe = (r) => r.saetze.reduce((n, s) => n + s[feld], 0)
      dazu = summe(heute) - summe(letztes)
      stufe = stand(dazu)
    }
    return [{ uebungId, art, stand: stufe, jetzt: heute.bester, vorher: letztes.bester, dazu, bestwert: istBestwert(heute, frueher, art) }]
  })
}

function istBestwert(heute, frueher, art) {
  const masse = art === 'zeit' ? [(s) => s.sek] : art === 'koerpergewicht' ? [(s) => s.wdh, (s) => zahl(s.kg)] : [(s) => s.kg, (s) => maximum(s) ?? 0]
  const hoechstes = (reihe, mass) => reihe.reduce((max, r) => Math.max(max, ...r.saetze.map(mass)), 0)
  return masse.some((mass) => hoechstes([heute], mass) > hoechstes(frueher, mass))
}

// --- Insgesamt (Regel 22) ----------------------------------------------------
function anfangVon(ms, jeMonat) {
  const d = new Date(ms)
  return new Date(d.getFullYear(), d.getMonth(), jeMonat ? 1 : d.getDate() - ((d.getDay() + 6) % 7)).getTime()
}
function naechster(ms, jeMonat) {
  const d = new Date(ms)
  return new Date(d.getFullYear(), d.getMonth() + (jeMonat ? 1 : 0), jeMonat ? 1 : d.getDate() + 7).getTime()
}

// Je Woche oder Monat ein Eintrag, auch für leere: { jeMonat, anzahl, proWoche, teile: [{ start, trainings, saetze, kg }] }
export function insgesamt(trainings, monate, jetzt) {
  const beginn = beginnVor(monate, jetzt)
  const jeMonat = monate >= 12
  const drin = trainings.filter((t) => t.start >= beginn && t.start <= jetzt)
  const teile = []
  for (let start = anfangVon(beginn, jeMonat); start <= jetzt; start = naechster(start, jeMonat)) teile.push({ start, trainings: 0, saetze: 0, kg: 0 })
  for (const t of drin) {
    const teil = teile.findLast((x) => x.start <= t.start)
    const saetze = t.uebungen.flatMap((u) => u.saetze).filter((s) => s.fertig && s.art !== 'aufwaermen')
    teil.trainings++
    teil.saetze += saetze.length
    teil.kg += saetze.reduce((summe, s) => summe + zahl(s.kg) * zahl(s.wdh), 0)
  }
  // Wer erst seit zwei Wochen dabei ist, wird nicht an drei Monaten gemessen.
  const aeltestes = trainings.reduce((min, t) => Math.min(min, t.start), jetzt)
  const wochen = Math.max(1, (jetzt - Math.max(beginn, aeltestes)) / WOCHE)
  return { jeMonat, anzahl: drin.length, proWoche: drin.length / wochen, teile }
}

// --- Lange Kurven ------------------------------------------------------------
// Bei sehr vielen Trainings bleibt je Monat der höchste Punkt, sonst wird die Linie zum Zickzack.
export function verdichte(punkte, hoechstens = 40) {
  if (punkte.length <= hoechstens) return punkte
  const jeMonat = new Map()
  for (const punkt of punkte) {
    const monat = anfangVon(punkt.x, true)
    if (!(jeMonat.get(monat)?.y >= punkt.y)) jeMonat.set(monat, punkt)
  }
  return [...jeMonat.values()]
}

// --- Achse -------------------------------------------------------------------
// Runde Zahlen von knapp unter `von` bis knapp über `bis`. `ganz`: keine halben Trainings.
export function achse(von, bis, ganz = false) {
  const spanne = bis - von || Math.max(Math.abs(bis) * 0.1, 1)
  const zehner = 10 ** Math.floor(Math.log10(spanne / 2))
  const schritt = [1, 2, 5, 10].map((n) => n * zehner).find((s) => spanne / s <= 4 && (!ganz || s >= 1))
  const stufen = []
  const glatt = (w) => Math.round(w * 1e6) / 1e6
  for (let n = Math.floor(von / schritt); ; n++) {
    stufen.push(glatt(n * schritt))
    if (n * schritt >= bis && stufen.length > 1) return stufen
  }
}
