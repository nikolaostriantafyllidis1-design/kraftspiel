import { test } from 'node:test'
import assert from 'node:assert/strict'
import { KENNUNG, VERSION, GRENZEN, erstelleSicherung, pruefeSicherung, fasseZusammen, erinnerungFaellig, fuehreZusammen, spieleEin, leseDatei, gibAus } from '../js/sicherung.js'

const TAG = 24 * 60 * 60 * 1000
const JETZT = Date.UTC(2026, 10, 20, 18, 0)
const satz = (id, mehr = {}) => ({ id, art: 'normal', kg: 82.5, wdh: 8, sek: null, fertig: true, fertigUm: JETZT - 3 * TAG, ...mehr })
const training = (id, mehr = {}) => ({
  id, name: 'Abend', planId: null, start: JETZT - 3 * TAG - 3600_000, ende: JETZT - 3 * TAG, status: 'fertig', notiz: '',
  uebungen: [{ uebungId: 'bankdruecken-langhantel', pauseSek: 90, notiz: '', saetze: [satz('s1', { art: 'aufwaermen', kg: 40 }), satz('s2')] }], ...mehr,
})
// Erfundene Daten mit allen Arten, Randwerten und schwierigen Texten.
const beispiel = () => ({
  uebungen: [
    { id: 'eigen-1', name: '<img src=x onerror=alert(1)>', muskel: 'ruecken', weitereMuskeln: ['bizeps'], geraet: 'kabelzug', art: 'gewicht', archiviert: true },
    { id: 'eigen-2', name: 'Käfer „links“ 💪 \\ "x"\n\u2028', muskel: 'bauch', weitereMuskeln: [], geraet: '', art: 'zeit', archiviert: false },
  ],
  trainings: [
    training('t1'),
    training('t2', { name: '', notiz: '</script>\nZeile 2', uebungen: [
      { uebungId: 'eigen-1', pauseSek: null, notiz: 'eng', saetze: [satz('a', { kg: 0, wdh: 1 }), satz('b', { kg: 999.99, wdh: 999 }), satz('c', { kg: 0.07 })] },
      { uebungId: 'eigen-2', pauseSek: 0, notiz: '', saetze: [satz('d', { kg: null, wdh: null, sek: 3600 })] },
      { uebungId: 'klimmzuege-obergriff', pauseSek: 120, notiz: '', saetze: [satz('e', { kg: null })] },
    ] }),
    training('t3', { status: 'laeuft', ende: null, start: JETZT - 60_000, uebungen: [
      { uebungId: 'eigen-1', pauseSek: 90, notiz: '', saetze: [satz('f', { kg: null, wdh: null, fertig: false, fertigUm: null })] },
    ] }),
  ],
  plaene: [
    { id: 'push', name: 'Push <b>', notiz: '', archiviert: false, uebungen: [
      { uebungId: 'eigen-1', pauseSek: null, notiz: '', wdhVon: null, wdhBis: null },
      { uebungId: 'bankdruecken-langhantel', pauseSek: 120, notiz: 'eng', wdhVon: 8, wdhBis: 12 }] },
    { id: 'pull', name: 'Pull', notiz: '', archiviert: true, uebungen: [] },
    { id: 'eigen-w', name: 'Dienstag', notiz: '', archiviert: false, uebungen: [] },
  ],
  einstellungen: { standardpauseSek: 90, ton: true, letzteSicherung: null, laufendePause: { endeUm: JETZT + 30_000, satzId: 'f' }, jeUebung: { 'eigen-1': { pauseSek: 120, schrittKg: 1.25 } }, workoutFolge: ['eigen-w', 'push'] },
})
const alsText = (daten) => erstelleSicherung(daten, JETZT).text
const geaendert = (aendern) => { const datei = JSON.parse(alsText(beispiel())); aendern(datei, datei.daten); return JSON.stringify(datei) }
const abgelehnt = (dateiText, muster) => {
  const e = pruefeSicherung(dateiText)
  assert.equal(e.ok, false, 'hätte abgelehnt werden müssen')
  assert.deepEqual(Object.keys(e), ['ok', 'grund'])
  assert.match(e.grund, muster)
  assert.match(e.grund, /^[A-ZÄÖÜ].*\.$/) // ein Satz, keine Fehlermeldung aus dem Code
  assert.doesNotMatch(e.grund, /undefined|null|NaN|Error|object/)
}

test('hin und zurück ergibt genau dieselben Daten', () => {
  const daten = beispiel()
  const { text, dateiname, warnung } = erstelleSicherung(daten, JETZT)
  assert.equal(warnung, null)
  assert.match(dateiname, /^trainings-sicherung-2026-11-\d\d-\d{4}\.txt$/)
  const e = pruefeSicherung(text)
  assert.equal(e.ok, true, e.grund)
  assert.deepStrictEqual(e.daten, beispiel())
  assert.deepStrictEqual(daten, beispiel()) // Ausgeben verändert nichts
  assert.equal(e.erstelltUm, JETZT)
  assert.equal(erstelleSicherung(e.daten, JETZT).text, text) // auch die zweite Datei ist zeichengleich
})

test('leere App hin und zurück, auch ohne gespeicherte Einstellungen', () => {
  const leer = { uebungen: [], trainings: [], plaene: [], einstellungen: {} }
  assert.deepStrictEqual(pruefeSicherung(alsText(leer)).daten, leer)
})

test('Datei trägt Kennung, Datum und Versionsnummer', () => {
  const datei = JSON.parse(alsText(beispiel()))
  assert.deepEqual([datei.kennung, datei.version, datei.erstelltAm], [KENNUNG, VERSION, '2026-11-20T18:00:00.000Z'])
})

test('HTML in Namen bleibt Zeichen für Zeichen erhalten', () => {
  assert.equal(pruefeSicherung(alsText(beispiel())).daten.uebungen[0].name, '<img src=x onerror=alert(1)>')
})

test('kein JSON und abgeschnittene Datei', () => {
  const ganz = alsText(beispiel())
  for (const t of ['', 'hallo', '<html></html>', ganz.slice(0, -1), ganz.slice(0, 200), '['.repeat(200_000)]) abgelehnt(t, /beschädigt oder keine Sicherung/)
  abgelehnt(undefined, /lässt sich nicht lesen/)
})

test('unsichtbares Zeichen am Dateianfang stört nicht', () => assert.equal(pruefeSicherung('\uFEFF' + alsText(beispiel())).ok, true))

test('fremde Datei', () => {
  for (const t of ['null', '[]', '5', '{}', '{"kennung":"andere"}', '{"__proto__":{"kennung":"fitness-app-sicherung"}}']) abgelehnt(t, /keine Sicherung dieser App/)
})

test('neuere Fassung und ungültige Versionsnummer', () => {
  abgelehnt(geaendert((d) => { d.version = VERSION + 1; d.daten = 'ganz anders' }), /neueren Fassung/)
  for (const v of ['1', 0, -1, 1.5, null]) abgelehnt(geaendert((d) => { d.version = v }), /Versionsnummer/)
  abgelehnt(geaendert((d) => { delete d.version }), /Versionsnummer/)
})

test('ungültiges Datum', () => {
  for (const v of [null, 5, 'gestern', '2026-13-01T00:00:00.000Z', '2026-11-20']) abgelehnt(geaendert((d) => { d.erstelltAm = v }), /Datum/)
})

test('fehlende oder falsche Bereiche', () => {
  abgelehnt(geaendert((d) => { delete d.daten }), /Daten fehlen/)
  for (const b of ['uebungen', 'trainings', 'plaene']) for (const v of [undefined, null, {}, 'x']) abgelehnt(geaendert((_, d) => { d[b] = v }), new RegExp(b))
  abgelehnt(geaendert((_, d) => { delete d.einstellungen }), /Einstellungen fehlen/)
  abgelehnt(geaendert((_, d) => { d.trainings[0] = null }), /1\. Training/)
  abgelehnt(geaendert((datei, d) => { datei.version = 1; d.plaene = [{ id: 'p' }] }), /Pläne/)
  abgelehnt(geaendert((_, d) => { d.plaene = [{ id: 'p' }] }), /1\. Workout fehlt/)
})

test('Werte außerhalb von Regel 8', () => {
  const ersterSatz = (feld, wert) => geaendert((_, d) => { d.trainings[0].uebungen[0].saetze[0][feld] = wert })
  for (const v of [-0.01, 1000, 82.555, 0.001, '80', true, []]) abgelehnt(ersterSatz('kg', v), /1\. Training.*Gewicht/)
  for (const v of [0, -1, 1000, 8.5, '8']) abgelehnt(ersterSatz('wdh', v), /Wiederholungen/)
  for (const v of [0, 3601, 1.5, '30']) abgelehnt(ersterSatz('sek', v), /Sekunden/)
  abgelehnt(alsText(beispiel()).replace('"kg":40,', '"kg":1e999,'), /Gewicht/)
  for (const v of [0, 0.07, 1.1, 82.55, 999.99]) assert.equal(pruefeSicherung(ersterSatz('kg', v)).ok, true, String(v))
  // Alle erlaubten Gewichte: Rechenfehler bei Kommazahlen dürfen keines treffen.
  const alle = Array.from({ length: 100_000 }, (_, i) => satz(`s${i}`, { kg: Number((i / 100).toFixed(2)) }))
  const daten = beispiel(); daten.trainings[0].uebungen[0].saetze = alle
  assert.equal(erstelleSicherung(daten, JETZT).warnung, null)
})

test('jedes Feld lehnt falsche Typen und Fehlen ab', () => {
  const orte = { uebung: (d) => d.uebungen[0], training: (d) => d.trainings[0], uebungImTraining: (d) => d.trainings[0].uebungen[0], satz: (d) => d.trainings[0].uebungen[0].saetze[0], workout: (d) => d.plaene[0], uebungImWorkout: (d) => d.plaene[0].uebungen[0], pause: (d) => d.einstellungen.laufendePause }
  let gezaehlt = 0
  for (const hole of Object.values(orte)) for (const feld of Object.keys(hole(beispiel()))) {
    abgelehnt(geaendert((_, d) => { hole(d)[feld] = { a: 1 } }), /beschädigt/)
    abgelehnt(geaendert((_, d) => { delete hole(d)[feld] }), /fehlt/)
    gezaehlt++
  }
  assert.equal(gezaehlt, 7 + 8 + 4 + 7 + 5 + 5 + 2)
  for (const feld of Object.keys(beispiel().einstellungen)) abgelehnt(geaendert((_, d) => { d.einstellungen[feld] = 'x' }), /Einstellungen/)
})

test('doppelte ids', () => {
  abgelehnt(geaendert((_, d) => { d.trainings[1].id = 't1' }), /Training kommt doppelt/)
  abgelehnt(geaendert((_, d) => { d.uebungen[1].id = 'eigen-1' }), /eigene Übung kommt doppelt/)
  abgelehnt(geaendert((_, d) => { d.trainings[1].uebungen[1].uebungId = 'eigen-1' }), /Übung doppelt/)
  abgelehnt(geaendert((_, d) => { d.plaene[1].id = 'push' }), /Workout kommt doppelt/)
  abgelehnt(geaendert((_, d) => { d.plaene[0].uebungen[1].uebungId = 'eigen-1' }), /1\. Workout kommt eine Übung doppelt/)
  abgelehnt(geaendert((_, d) => { d.trainings[1].uebungen[1].saetze[0].id = 'a' }), /Satz doppelt/)
})

test('höchstens ein laufendes Training, Zustand und Ende passen zusammen', () => {
  abgelehnt(geaendert((_, d) => { d.trainings[0].status = 'laeuft'; d.trainings[0].ende = null }), /mehr als ein laufendes/)
  abgelehnt(geaendert((_, d) => { d.trainings[0].ende = null }), /Zustand und Ende/)
  abgelehnt(geaendert((_, d) => { d.trainings[2].ende = JETZT }), /Zustand und Ende/)
  abgelehnt(geaendert((_, d) => { d.trainings[2].uebungen[0].saetze[0].fertig = true }), /abgehakt, aber leer/)
})

test('übergroße Datei, gezählt in Bytes', () => {
  abgelehnt('x'.repeat(GRENZEN.bytes + 1), /zu groß/)
  abgelehnt('ä'.repeat(GRENZEN.bytes / 2 + 1), /zu groß/)
})

test('unbekannte Felder fallen weg und werden gezählt', () => {
  const e = pruefeSicherung(geaendert((datei, d) => { datei.fremd = 1; d.fremd = 1; d.trainings[0].fremd = { x: 1 }; d.trainings[0].uebungen[0].saetze[0].fremd = 1; d.einstellungen.fremd = 1 }))
  assert.equal(e.weggelassen, 5)
  assert.deepStrictEqual(e.daten, beispiel())
})

test('__proto__ und ähnliche Namen richten nichts an', () => {
  const boese = alsText(beispiel()).replaceAll('{"id":', '{"__proto__":{"boese":true},"constructor":{"prototype":{"boese":true}},"id":')
  const e = pruefeSicherung(boese)
  assert.equal(e.ok, true, e.grund)
  assert.equal({}.boese, undefined)
  assert.equal(e.daten.trainings[0].boese, undefined)
  assert.deepStrictEqual(e.daten, beispiel()) // vergleicht auch die Prototypen
  for (const id of ['__proto__', 'constructor', 'toString', '', 'a b', '"><b>', 'x'.repeat(101)]) abgelehnt(geaendert((_, d) => { d.uebungen[0].id = id }), /Kennung/)
  // Fehlt ein Feld, darf es nicht über __proto__ hereinkommen.
  abgelehnt(alsText(beispiel()).replace('"name":"Abend"', '"__proto__":{"name":"Abend"}'), /fehlt der Name/)
})

test('zufällig verfälschte Dateien: nie ein Absturz, nie etwas Ungültiges', () => {
  let zahl = 7
  const zufall = (n) => (zahl = (zahl * 48271) % 2147483647) % n
  const werte = [null, true, -1, 0, 1.005, 1e999, 1e300, '', 'x', '__proto__', [], {}, [[]], [null], 'laeuft', 'fertig']
  let durch = 0
  for (let i = 0; i < 5000; i++) {
    const t = geaendert((datei) => {
      const stellen = []
      const sammle = (o) => { for (const k of Object.keys(o)) { stellen.push([o, k]); if (o[k] && typeof o[k] === 'object') sammle(o[k]) } }
      sammle(datei)
      const [o, k] = stellen[zufall(stellen.length)]
      o[k] = werte[zufall(werte.length)]
    })
    const e = pruefeSicherung(t)
    if (e.ok) { durch++; assert.equal(erstelleSicherung(e.daten, JETZT).warnung, null) }
  }
  assert.ok(durch > 0 && durch < 5000)
})

test('Ausgeben warnt, wenn sich die Datei nicht vollständig einspielen ließe', () => {
  const falsch = beispiel(); falsch.trainings[0].uebungen[0].saetze[0].wdh = 0
  const a = erstelleSicherung(falsch, JETZT)
  assert.match(a.warnung, /nicht einspielen.*Wiederholungen/)
  assert.ok(a.text.length > 0)
  const mehr = beispiel(); mehr.trainings[0].neu = 1
  assert.match(erstelleSicherung(mehr, JETZT).warnung, /wegfallen/)
})

test('Zusammenfassung', () => {
  const z = fasseZusammen(pruefeSicherung(alsText(beispiel())))
  assert.deepEqual(z, { erstelltUm: JETZT, weggelassen: 0, trainings: 2, von: JETZT - 3 * TAG - 3600_000, bis: JETZT - 3 * TAG - 3600_000, laufendes: true, saetze: 7, eigeneUebungen: 2, workouts: 2 }) // das gelöschte zählt nicht
  const leer = fasseZusammen(pruefeSicherung(alsText({ uebungen: [], trainings: [], plaene: [], einstellungen: {} })))
  assert.deepEqual([leer.trainings, leer.von, leer.bis, leer.laufendes], [0, null, null, false])
})

test('Erinnerung nach sieben Tagen mit neuen Trainings', () => {
  const um = (ende) => training('t', { ende })
  const alt = JETZT - 7 * TAG
  assert.equal(erinnerungFaellig([], null, JETZT), false)
  assert.equal(erinnerungFaellig([um(alt + 1000)], alt, JETZT), true)
  assert.equal(erinnerungFaellig([um(alt + 1000)], alt + 1, JETZT), false) // knapp unter sieben Tagen
  assert.equal(erinnerungFaellig([um(alt - 1)], alt, JETZT), false) // nichts Neues
  assert.equal(erinnerungFaellig([training('t', { status: 'laeuft', ende: null })], alt, JETZT), false)
  assert.equal(erinnerungFaellig([um(alt), um(JETZT)], null, JETZT), true) // noch nie gesichert
  assert.equal(erinnerungFaellig([um(alt + 1)], undefined, JETZT), false)
  assert.equal(erinnerungFaellig([um(alt)], JETZT + TAG, JETZT), true) // Uhr war verstellt
})

// ---------- Zusammenführen ----------
const leer = () => ({ uebungen: [], trainings: [], plaene: [], einstellungen: {} })
const geprueft = (daten) => pruefeSicherung(alsText(daten))

test('Zusammenführen mit leerem Gerät ergibt genau die Datei', () => {
  const e = fuehreZusammen(leer(), geprueft(beispiel()))
  assert.deepStrictEqual(e.daten, { ...beispiel(), einstellungen: { ...beispiel().einstellungen, letzteSicherung: JETZT } })
  assert.deepEqual([e.neu, e.anders], [{ trainings: 3, uebungen: 2, workouts: 2 }, 0])
})

test('Zusammenführen: kein Training geht verloren, das Gerät behält seine Fassung', () => {
  const geraet = { ...leer(), trainings: [training('t1', { name: 'verbessert' }), training('neu')], uebungen: [{ ...beispiel().uebungen[0], name: 'umbenannt' }],
    einstellungen: { ton: false, letzteSicherung: 5, jeUebung: { 'eigen-1': { pauseSek: 60 } } } }
  const datei = beispiel(); datei.trainings.pop()
  datei.einstellungen.jeUebung = { 'eigen-1': { pauseSek: 180 }, 'eigen-2': { schrittKg: 5 } }
  const vorher = structuredClone(geraet)
  const e = fuehreZusammen(geraet, geprueft(datei))
  assert.deepEqual(geraet, vorher)
  assert.deepEqual(e.daten.trainings.map((t) => [t.id, t.name]), [['t1', 'verbessert'], ['neu', 'Abend'], ['t2', '']])
  assert.deepEqual(e.daten.uebungen.map((u) => u.name)[0], 'umbenannt')
  assert.equal(e.daten.uebungen.length, 2)
  assert.deepEqual([e.neu, e.anders], [{ trainings: 1, uebungen: 1, workouts: 2 }, 1])
  assert.equal(e.daten.einstellungen.ton, false)
  assert.equal(e.daten.einstellungen.standardpauseSek, 90)
  assert.deepEqual(e.daten.einstellungen.jeUebung, { 'eigen-1': { pauseSek: 60 }, 'eigen-2': { schrittKg: 5 } })
  assert.equal(e.daten.einstellungen.letzteSicherung, 5) // „neu“ steht in keiner Datei, also weiter erinnern
})

test('Zusammenführen: Workouts vom Gerät gelten, fehlende kommen dazu, die Reihenfolge bleibt', () => {
  const [push, pull, eigen] = beispiel().plaene
  const hier = { id: 'hier', name: 'Nur hier', notiz: '', archiviert: false, uebungen: [] }
  const geraet = { ...leer(), plaene: [{ ...push, name: 'Verbessert' }, hier], einstellungen: { workoutFolge: ['hier', 'push'] } }
  const vorher = structuredClone(geraet)
  const e = fuehreZusammen(geraet, geprueft(beispiel()))
  assert.deepEqual(geraet, vorher)
  assert.deepEqual(e.daten.plaene, [{ ...push, name: 'Verbessert' }, hier, pull, eigen])
  assert.deepEqual(e.daten.einstellungen.workoutFolge, ['hier', 'push', 'eigen-w'])
  assert.deepEqual([e.neu.workouts, e.andereWorkouts, e.anders], [1, 1, 0])
})

// Diese Datei ist eingefroren: So sieht eine Sicherung aus Fassung 1 aus. Nie anpassen.
test('Eine Datei aus Fassung 1 lässt sich weiter einspielen und nimmt keinem Gerät die Workouts', () => {
  const alt = '{"kennung":"fitness-app-sicherung","version":1,"erstelltAm":"2026-12-30T12:00:00.000Z","daten":{"uebungen":[{"id":"eigen-1","name":"Turm","muskel":"ruecken","weitereMuskeln":[],"geraet":"kabelzug","art":"gewicht","archiviert":false}],"trainings":[{"id":"t1","name":"Push","planId":null,"start":1000,"ende":2000,"status":"fertig","notiz":"","uebungen":[{"uebungId":"eigen-1","pauseSek":90,"notiz":"","saetze":[{"id":"s1","art":"normal","kg":82.5,"wdh":8,"sek":null,"fertig":true,"fertigUm":1500}]}]}],"plaene":[],"einstellungen":{"jeUebung":{"eigen-1":{"pauseSek":180}},"letzteSicherung":null}}}'
  const e = pruefeSicherung(alt)
  assert.equal(e.ok, true, e.grund)
  assert.equal(e.weggelassen, 0)
  assert.deepStrictEqual(e.daten, JSON.parse(alt).daten)
  const geraet = { ...leer(), plaene: beispiel().plaene, einstellungen: { workoutFolge: ['push'] } }
  const { daten, neu } = fuehreZusammen(geraet, e)
  assert.deepEqual([daten.plaene, daten.einstellungen.workoutFolge], [beispiel().plaene, ['push']])
  assert.deepEqual(neu, { trainings: 1, uebungen: 1, workouts: 0 })
})

test('Reihenfolge der Workouts: Ungültiges abgelehnt, Doppeltes fällt weg', () => {
  for (const falsch of ['push', {}, [5], ['a b'], ['__proto__'], Array(1001).fill('a')]) abgelehnt(geaendert((_, d) => { d.einstellungen.workoutFolge = falsch }), /Reihenfolge der Workouts/)
  assert.deepEqual(pruefeSicherung(geaendert((_, d) => { d.einstellungen.workoutFolge = ['a', 'b', 'a'] })).daten.einstellungen.workoutFolge, ['a', 'b'])
})

test('Zusammenführen: zweimal dieselbe Datei ändert nichts mehr', () => {
  const datei = beispiel(); datei.trainings.pop()
  const einmal = fuehreZusammen(leer(), geprueft(datei)).daten
  const nochmal = fuehreZusammen(einmal, geprueft(datei))
  assert.deepStrictEqual(nochmal.daten, einmal)
  assert.deepEqual([nochmal.neu, nochmal.anders], [{ trainings: 0, uebungen: 0, workouts: 0 }, 0])
})

test('Pause und Schritt je Übung: hin und zurück, Ungültiges abgelehnt', () => {
  const daten = beispiel(); daten.einstellungen.jeUebung = { 'bankdruecken-langhantel': { pauseSek: 0, schrittKg: 1.25 }, 'eigen-1': {} }
  assert.deepStrictEqual(geprueft(daten).daten.einstellungen, daten.einstellungen)
  for (const falsch of [[], 5, { 'a b': {} }, { a: null }, { a: { pauseSek: -1 } }, { a: { schrittKg: 0 } }, { a: { schrittKg: '5' } }]) {
    abgelehnt(geaendert((_, d) => { d.einstellungen.jeUebung = falsch }), /Einstellungen/)
  }
  abgelehnt(alsText(beispiel()).replace('"jeUebung":{', '"jeUebung":{"__proto__":{"pauseSek":5},'), /Kennung/)
})

test('Einspielen: bei Ablehnung bleibt der alte Stand', async () => {
  let stand = beispiel(); stand.trainings.pop()
  const vorher = structuredClone(stand)
  let aufrufe = 0
  const speicher = { leseAlles: async () => structuredClone(stand), ersetzeAlles: async (d) => { aufrufe++; stand = d } }
  const andere = beispiel(); andere.trainings[1].id = 't9'
  const gut = geprueft(andere)

  assert.match((await spieleEin(pruefeSicherung('kaputt'), speicher)).grund, /beschädigt/)
  assert.match((await spieleEin(gut, { ...speicher, leseAlles: async () => beispiel() })).grund, /Während eines Trainings/)
  assert.match((await spieleEin(gut, { ...speicher, ersetzeAlles: async () => { throw new Error('Voll.') } })).grund, /unverändert\. Voll\.$/)
  assert.match((await spieleEin(gut, { ...speicher, leseAlles: async () => { throw new Error('Weg.') } })).grund, /unverändert/)
  assert.equal(aufrufe, 0)
  assert.deepStrictEqual(stand, vorher)

  const e = await spieleEin(gut, speicher)
  assert.deepEqual([e.ok, e.neu.trainings, aufrufe], [true, 2, 1])
  assert.deepEqual(stand.trainings.map((t) => t.id), ['t1', 't2', 't9', 't3'])
})

test('Datei lesen: gut, zu groß, unlesbar, beschädigte Umlaute', async () => {
  const t = alsText(beispiel())
  assert.deepEqual(await leseDatei(new Blob([t])), { ok: true, text: t })
  let gelesen = false
  assert.match((await leseDatei({ size: GRENZEN.bytes + 1, arrayBuffer: async () => { gelesen = true } })).grund, /zu groß/)
  assert.equal(gelesen, false)
  assert.match((await leseDatei({ size: 1, arrayBuffer: async () => { throw new Error('weg') } })).grund, /nicht lesen/)
  assert.match((await leseDatei(new Blob([new Uint8Array([0x22, 0xe4, 0x22])]))).grund, /beschädigt/)
})

test('Ausgeben: Teilen als .txt, Abbruch, Herunterladen', async () => {
  const sicherung = erstelleSicherung(beispiel(), JETZT)
  const baue = ({ handy = true, kann = () => true, fehler = null } = {}) => {
    const merk = { geteilt: null, geladen: null }
    const link = { click() { merk.geladen = this.download }, remove() {} }
    return { merk, File, Blob, setTimeout() {}, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} },
      matchMedia: () => ({ matches: handy }), document: { createElement: () => link, body: { append() {} } },
      navigator: { canShare: ({ files }) => kann(files[0]), share: async ({ files }) => { if (fehler) throw Object.assign(new Error(), { name: fehler }); merk.geteilt = files[0] } } }
  }
  const lauf = async (wahl) => { const u = baue(wahl); return [(await gibAus(sicherung, u)).weg, u.merk] }

  let [weg, merk] = await lauf()
  assert.deepEqual([weg, merk.geteilt.name, await merk.geteilt.text()], ['geteilt', sicherung.dateiname, sicherung.text]);
  [weg, merk] = await lauf({ fehler: 'AbortError' })
  assert.deepEqual([weg, merk.geladen], ['abgebrochen', null])
  for (const wahl of [{ fehler: 'NotAllowedError' }, { kann: () => false }, { handy: false }]) {
    [weg, merk] = await lauf(wahl)
    assert.deepEqual([weg, merk.geladen], ['heruntergeladen', sicherung.dateiname])
  }
  const ohne = baue(); ohne.navigator = {}
  assert.equal((await gibAus(sicherung, ohne)).weg, 'heruntergeladen')
})

test('Notiz je Übung: übersteht die Sicherung, beim Zusammenführen gilt je Angabe das Gerät', () => {
  const datei = beispiel()
  datei.einstellungen.jeUebung = { a: { notiz: 'Sitz auf 4', pauseSek: 180 }, b: { notiz: 'alt' }, c: { notiz: 'eng' } }
  const gelesen = geprueft(datei)
  assert.deepEqual(gelesen.daten.einstellungen.jeUebung, datei.einstellungen.jeUebung)
  const geraet = { ...leer(), einstellungen: { jeUebung: { a: { pauseSek: 60 }, b: { notiz: '' } } } }
  assert.deepEqual(fuehreZusammen(geraet, gelesen).daten.einstellungen.jeUebung,
    { a: { notiz: 'Sitz auf 4', pauseSek: 60 }, b: { notiz: '' }, c: { notiz: 'eng' } })
})
