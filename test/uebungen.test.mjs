import { test } from 'node:test'
import assert from 'node:assert/strict'
import { suche } from '../js/suche.js'
import { ARTEN, BEREICHE, GERAETE, MUSKELN, UEBUNGEN } from '../js/uebungen.js'
import { ANLEITUNGEN } from '../js/anleitungen.js'
import { GEZEICHNET } from '../js/ansichten/koerper.js'

const einmalig = (werte) => assert.deepEqual(werte.filter((w, i) => werte.indexOf(w) !== i), [])
const klein = (text) => text.toLowerCase()

test('Jede Übung ist vollständig und nutzt nur bekannte Werte', () => {
  for (const u of UEBUNGEN) {
    assert.deepEqual(Object.keys(u), ['id', 'name', 'muskel', 'weitereMuskeln', 'geraet', 'art', 'suchworte'], u.id)
    assert.match(u.id, /^[a-z0-9]+(-[a-z0-9]+)*$/)
    for (const text of [u.name, ...u.suchworte]) assert.ok(text && text === text.trim() && text === text.normalize('NFC'), `${u.id}: ${text}`)
    for (const m of [u.muskel, ...u.weitereMuskeln]) assert.ok(Object.hasOwn(MUSKELN, m), `${u.id}: ${m}`)
    assert.ok(Object.hasOwn(GERAETE, u.geraet) && Object.hasOwn(ARTEN, u.art), u.id)
    einmalig([u.muskel, ...u.weitereMuskeln])
    einmalig([u.name, ...u.suchworte].map(klein))
  }
})

test('Der Gerätename zählt mit, „Glute Bridge“ führt zur Übung ohne Hantel', () => {
  for (const [text, id] of [['kniebeuge langhantel', 'kniebeuge-langhantel'], ['beinpresse maschine', 'beinpresse-maschine'],
    ['trizepsdrücken kabelzug', 'trizepsdruecken-kabelzug'], ['glute bridge', 'beckenheben']]) {
    assert.ok(suche(UEBUNGEN, text, { geraete: GERAETE }).some((u) => u.id === id), text)
  }
})

test('IDs und Namen gibt es nur einmal, zu jedem Muskel gibt es Übungen', () => {
  einmalig(UEBUNGEN.map((u) => u.id))
  einmalig(UEBUNGEN.map((u) => klein(u.name)))
  for (const muskel of Object.keys(MUSKELN)) assert.ok(UEBUNGEN.some((u) => u.muskel === muskel), muskel)
})

test('„bank“ zeigt Bankdrücken ganz oben, auch andere Schreibweisen treffen', () => {
  assert.equal(suche(UEBUNGEN, 'bank')[0].id, 'bankdruecken-langhantel')
  for (const [text, id] of [['klimmzuege', 'klimmzuege-obergriff'], ['squat', 'kniebeuge-langhantel'], ['rumaenisch', 'rumaenisches-kreuzheben-langhantel'], ['plank', 'unterarmstuetz']]) {
    assert.ok(suche(UEBUNGEN, text).some((u) => u.id === id), text)
  }
})

// Gespeicherte Trainings verweisen auf diese IDs. Neue dürfen dazukommen, keine darf verschwinden.
const VERGEBEN = `
abduktoren-maschine
adduktoren-maschine
arnold-press-kurzhantel
aufrechtes-rudern-langhantel
ausfallschritte-kurzhantel
aushaengen-klimmzugstange
bankdips
bankdruecken-kurzhantel
bankdruecken-langhantel
bankdruecken-multipresse
bauchroller
beinbeuger-liegend-maschine
beinbeuger-sitzend-maschine
beinheben-haengend
beckenheben
beinpresse-maschine
beinstrecker-maschine
brustpresse-maschine
bulgarische-kniebeuge-kurzhantel
butterfly-maschine
butterfly-reverse-maschine
crunch-kabelzug
crunch-maschine
crunches
curls-kabelzug
curls-kurzhantel
curls-langhantel
curls-maschine
curls-sz-stange
dips-barren
enges-bankdruecken-langhantel
face-pulls-kabelzug
fliegende-kabelzug
fliegende-kurzhantel
french-press-langhantel
frontheben-kurzhantel
frontkniebeuge-langhantel
goblet-squat-kurzhantel
hackenschmidt-maschine
hammercurls-kurzhantel
handgelenkcurls-langhantel
hip-thrust-langhantel
kickback-kabelzug
klimmzuege-obergriff
klimmzuege-untergriff
kniebeuge-langhantel
kniebeuge-multipresse
konzentrationscurls-kurzhantel
kreuzheben-langhantel
latzug-breit
latzug-eng
latzug-gestreckte-arme
liegestuetze
reverse-curls-langhantel
rudern-kabelzug
rudern-kurzhantel
rudern-langhantel
rudern-maschine
rueckenstrecker-koerpergewicht
rumaenisches-kreuzheben-kurzhantel
rumaenisches-kreuzheben-langhantel
schraegbankdruecken-kurzhantel
schraegbankdruecken-langhantel
schulterdruecken-kurzhantel
schulterdruecken-langhantel
schulterdruecken-maschine
schulterheben-kurzhantel
scottcurls-sz-stange
seitheben-kabelzug
seitheben-kurzhantel
seitheben-maschine
seitheben-vorgebeugt-kurzhantel
seitstuetz
swing-kettlebell
t-bar-rudern
trizepsdruecken-kabelzug
trizepsdruecken-seil
trizepsmaschine
ueberkopf-trizepsdruecken-kabelzug
ueberkopf-trizepsdruecken-kurzhantel
ueberzuege-kurzhantel
unterarmstuetz
wadenheben-sitzend-maschine
wadenheben-stehend-maschine
`.trim().split('\n')
test('Keine vergebene ID ist verschwunden', () => {
  const da = new Set(UEBUNGEN.map((u) => u.id))
  assert.deepEqual(VERGEBEN.filter((id) => !da.has(id)), [])
})

test('Jede Übung hat eine Anleitung: was sie trainiert, drei Schritte, zwei Fehler', () => {
  assert.deepEqual(Object.keys(ANLEITUNGEN).sort(), UEBUNGEN.map((u) => u.id).sort())
  for (const [id, { wirkung, schritte, fehler }] of Object.entries(ANLEITUNGEN)) {
    assert.deepEqual([schritte.length, fehler.length], [3, 2], id)
    for (const text of [wirkung, ...schritte, ...fehler]) assert.match(text, /^[A-ZÄÖÜ].{9,170}\.$/, `${id}: ${text}`)
  }
})

test('Jeder Muskel ist gezeichnet und gehört zu genau einem Bereich', () => {
  assert.deepEqual([...GEZEICHNET].sort(), Object.keys(MUSKELN).sort())
  assert.deepEqual(Object.values(BEREICHE).flatMap((b) => b.muskeln).sort(), Object.keys(MUSKELN).sort())
})

test('Mehrere Muskeln zugleich: Hauptmuskel vor Helfern', () => {
  const arme = suche(UEBUNGEN, '', { muskel: BEREICHE.arme.muskeln })
  const haupt = arme.map((u) => BEREICHE.arme.muskeln.includes(u.muskel))
  assert.ok(haupt.includes(true) && haupt.includes(false))
  assert.ok(haupt.lastIndexOf(true) < haupt.indexOf(false))
  assert.ok(arme.every((u) => [u.muskel, ...u.weitereMuskeln].some((m) => BEREICHE.arme.muskeln.includes(m))))
})
