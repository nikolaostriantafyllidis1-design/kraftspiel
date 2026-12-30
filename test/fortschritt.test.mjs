// Tests für fortschritt.js (Paket 15). Alle Eingaben sind eingefroren.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as f from '../js/fortschritt.js'

const TAG = 24 * 60 * 60 * 1000
const JETZT = new Date(2026, 11, 30, 20).getTime()
const vor = (tage) => JETZT - tage * TAG
const starr = (w) => { if (w && typeof w === 'object') { Object.freeze(w); Object.values(w).forEach(starr) } return w }
const s = (kg, wdh, mehr = {}) => ({ id: `${kg}-${wdh}`, art: 'normal', kg, wdh, sek: null, fertig: true, fertigUm: 1, ...mehr })
const t = (id, tage, uebungen) => starr({ id, name: id, start: vor(tage), ende: vor(tage) + 1, status: 'fertig',
  uebungen: Object.entries(uebungen).map(([uebungId, saetze]) => ({ uebungId, saetze })) })
const kurz = (satz) => satz && [satz.kg, satz.wdh]

test('Zeiträume: Monatsenden, lange erst mit genug Trainings', () => {
  const tag = (ms) => { const d = new Date(ms); return [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours()] }
  assert.deepEqual(tag(f.beginnVor(1, new Date(2026, 2, 31, 12).getTime())), [2026, 2, 28, 0])
  assert.deepEqual(tag(f.beginnVor(12, JETZT)), [2025, 12, 30, 0])
  assert.deepEqual(tag(f.beginnVor(3, new Date(2026, 0, 15).getTime())), [2025, 10, 15, 0])
  const ids = (tage) => f.waehlbareZeitraeume([t('neu', 0, {}), t('alt', tage, {})], JETZT).map((z) => z.id).join()
  assert.equal(ids(5), '1m,3m')
  assert.equal(ids(80), '1m,3m')
  assert.equal(ids(100), '1m,3m,6m')
  assert.equal(ids(200), '1m,3m,6m,1j')
  assert.equal(ids(400), '1m,3m,6m,1j,3j')
  assert.equal(ids(1200), '1m,3m,6m,1j,3j,5j')
  assert.equal(f.waehlbareZeitraeume([], JETZT).length, 2)
})

test('Geschätztes Maximum: Formel bis 10, eine Wiederholung ist das Gewicht selbst', () => {
  assert.equal(f.maximum(s(90, 10)), 120)
  assert.equal(f.maximum(s(100, 1)), 100)
  assert.equal(f.maximum(s(60, 11)), null)
  assert.equal(f.maximum(s(null, 8)), null)
})

test('Bester Satz je Art, bei Gleichstand der frühere', () => {
  assert.deepEqual(kurz(f.besterSatz([s(80, 8), s(85, 7), s(60, 20)], 'gewicht')), [85, 7])
  assert.deepEqual(kurz(f.besterSatz([s(60, 11), s(60, 14)], 'gewicht')), [60, 14])
  assert.deepEqual(kurz(f.besterSatz([s(null, 12), s(5, 6), s(5, 8)], 'koerpergewicht')), [5, 8])
  const [a, b] = [s(80, 8), s(80, 8)]
  assert.equal(f.besterSatz([a, b], 'gewicht'), a)
  assert.equal(f.besterSatz([], 'gewicht'), null)
})

test('Reihe: älteste zuerst, ohne Aufwärmsätze, Offenes und Unvollständiges', () => {
  const liste = [t('b', 1, { x: [s(80, 8), s(100, 5, { art: 'aufwaermen' }), s(120, 5, { fertig: false })] }), t('a', 9, { x: [s(70, 8)], y: [s(1, 1)] }),
    t('c', 3, { x: [s(null, 8)] }), t('d', 2, { y: [s(5, 5)] })]
  assert.deepEqual(f.reiheVon(liste, 'x', 'gewicht').map((r) => [r.trainingId, ...kurz(r.bester)]), [['a', 70, 8], ['b', 80, 8]])
})

test('Vergleich: die Fälle aus Regel 20', () => {
  const v = (a, b, art = 'gewicht') => f.vergleiche(s(...a), s(...b), art)
  assert.equal(v([80, 8], [80, 10]), 'staerker')
  assert.equal(v([80, 8], [82.5, 8]), 'staerker')
  assert.equal(v([80, 8], [85, 10]), 'staerker')
  assert.equal(v([80, 10], [80, 9]), 'schwaecher')
  assert.equal(v([80, 8], [80, 8]), 'gleich')
  assert.equal(v([80, 10], [85, 7]), 'gleich') // 106,7 und 104,8
  assert.equal(v([80, 10], [100, 6]), 'staerker')
  assert.equal(v([100, 6], [80, 8]), 'schwaecher')
  assert.equal(v([60, 15], [70, 10]), 'anders')
  assert.equal(v([60, 12], [60, 15]), 'staerker') // auch über 10 klar vergleichbar
  assert.equal(v([null, 8], [0, 8], 'koerpergewicht'), 'gleich')
  assert.equal(v([null, 8], [10, 5], 'koerpergewicht'), 'anders')
  assert.equal(f.vergleiche({ sek: 40 }, { sek: 50 }, 'zeit'), 'staerker')
})

test('Entwicklung: ein schlechter letzter Tag kippt nichts, ein Training ist zu wenig', () => {
  const lauf = (...saetze) => f.entwicklung(f.reiheVon(saetze.map((x, i) => t(`t${i}`, 90 - i, { x: [s(...x)] })), 'x', 'gewicht'), 'gewicht')
  assert.equal(lauf([80, 8]).stand, 'offen')
  assert.equal(lauf().jetzt, null)
  assert.equal(lauf([80, 8], [80, 7]).stand, 'schwaecher')
  assert.equal(lauf([80, 8], [85, 8], [60, 8]).stand, 'staerker')
  const vier = lauf([60, 8], [80, 8], [80, 8], [70, 8])
  assert.deepEqual([vier.stand, kurz(vier.vorher), kurz(vier.jetzt)], ['gleich', [80, 8], [80, 8]])
})

test('Bestwerte: erstes Mal zählt, keine doppelten Zeilen', () => {
  const reihe = f.reiheVon([t('a', 9, { x: [s(80, 10), s(90, 5)] }), t('b', 5, { x: [s(80, 10), s(100, 1), s(60, 15)] })], 'x', 'gewicht')
  assert.deepEqual(f.bestwerte(reihe, 'gewicht').map((e) => [e.was, e.abWdh, ...kurz(e.satz), e.trainingId]), [
    ['schwerster', undefined, 100, 1, 'b'], ['maximum', undefined, 80, 10, 'a'],
    ['abWdh', 5, 90, 5, 'a'], ['abWdh', 10, 80, 10, 'a'], ['abWdh', 12, 60, 15, 'b']])
  const klimm = f.reiheVon([t('a', 9, { x: [s(null, 12), s(10, 5)] })], 'x', 'koerpergewicht')
  assert.deepEqual(f.bestwerte(klimm, 'koerpergewicht').map((e) => [e.was, ...kurz(e.satz)]), [['wdh', null, 12], ['zusatz', 10, 5]])
  assert.deepEqual(f.bestwerte([], 'gewicht'), [])
})

test('Nach dem Training: bester Satz, sonst alle Wiederholungen, Bestwert nur mit Vorgeschichte', () => {
  const alte = [t('a', 20, { x: [s(90, 5)] }), t('b', 7, { x: [s(80, 10), s(80, 9), s(80, 8)], y: [s(50, 10)], z: [s(20, 10), s(15, 10)] })]
  const heute = (uebungen) => { const h = t('h', 0, uebungen); return f.vergleichMitLetztem(h, [h, ...alte], () => 'gewicht') }
  const [x, y, neu] = heute({ x: [s(80, 10), s(80, 10), s(80, 9)], y: [s(55, 10)], neu: [s(5, 5)], w: [s(5, 5, { art: 'aufwaermen' })] })
  assert.deepEqual([x.stand, x.dazu, x.bestwert], ['staerker', 2, false])
  assert.deepEqual([y.stand, y.dazu, y.bestwert, kurz(y.vorher)], ['staerker', 0, true, [50, 10]])
  assert.deepEqual([neu.stand, neu.bestwert], ['neu', false])
  assert.equal(heute({ w: [s(5, 5, { art: 'aufwaermen' })] }).length, 0)
  // Verschieden schwere Sätze: Die Summe sagt nichts, der beste Satz ist gleich.
  assert.deepEqual(heute({ z: [s(20, 10), s(10, 10)] }).map((e) => [e.stand, e.dazu]), [['gleich', 0]])
})

test('Insgesamt: leere Wochen dabei, Summe stimmt, kurze Zeit wird nicht kleingerechnet', () => {
  const liste = [t('a', 0, { x: [s(80, 10), s(40, 10, { art: 'aufwaermen' })] }), t('b', 7, { x: [s(null, 8)] }), t('c', 14, { x: [s(50, 2)] }), t('alt', 100, { x: [s(1, 1)] })]
  const g = f.insgesamt(liste, 3, JETZT)
  assert.equal(g.jeMonat, false)
  assert.equal(g.anzahl, 3)
  assert.equal(g.teile.length, 14)
  assert.ok(g.teile.every((x) => new Date(x.start).getDay() === 1 && new Date(x.start).getHours() === 0))
  assert.deepEqual(g.teile.slice(-3).map((x) => [x.trainings, x.saetze, x.kg]), [[1, 1, 100], [1, 1, 0], [1, 1, 800]])
  const jahr = f.insgesamt(liste, 12, JETZT)
  assert.deepEqual([jahr.jeMonat, jahr.teile.length, jahr.teile.reduce((n, x) => n + x.trainings, 0)], [true, 13, 4])
  assert.equal(f.insgesamt(liste.slice(0, 2), 3, JETZT).proWoche, 2)
  assert.equal(f.insgesamt([t('a', 0, {})], 3, JETZT).proWoche, 1)
})

test('Achse: runde Stufen, die alles einschließen', () => {
  for (const [von, bis] of [[0, 1], [0, 3], [0, 0.4], [72.5, 106.7], [80, 80], [0, 0], [0, 48250], [8, 12], [99.9, 100.1]]) {
    const a = f.achse(von, bis)
    assert.ok(a[0] <= von && a.at(-1) >= bis && a.length >= 2 && a.length <= 6, `${von}-${bis}: ${a}`)
  }
  assert.deepEqual(f.achse(0, 3), [0, 1, 2, 3])
  assert.deepEqual(f.achse(0, 1, true), [0, 1])
  assert.deepEqual(f.achse(80, 156), [80, 100, 120, 140, 160])
})

test('Verdichten: wenige Punkte bleiben, viele werden je Monat zum höchsten', () => {
  const punkte = Array.from({ length: 60 }, (_, i) => ({ x: new Date(2026, Math.floor(i / 10), 1 + (i % 10)).getTime(), y: i % 10 === 4 ? 9 : 1 }))
  assert.equal(f.verdichte(punkte.slice(0, 40)).length, 40)
  const wenige = f.verdichte(punkte)
  assert.deepEqual([wenige.length, ...new Set(wenige.map((p) => p.y))], [6, 9])
  assert.deepEqual(wenige.map((p) => p.x), wenige.map((p) => p.x).toSorted((a, b) => a - b))
})
