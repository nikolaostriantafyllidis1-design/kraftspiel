import { test } from 'node:test'
import assert from 'node:assert/strict'
import { UEBUNGEN } from '../js/uebungen.js'
import { WORKOUTS, bereicheVon, geloeschteMitgelieferte, istMitgeliefert, neuesWorkout, sichtbareWorkouts } from '../js/workouts.js'

const finde = (id) => UEBUNGEN.find((u) => u.id === id)
const ids = (liste) => liste.map((w) => w.id)

test('Die sechs mitgelieferten sind da, ihre Kennungen ändern sich nie', () => {
  assert.deepEqual(WORKOUTS.map((w) => [w.id, w.name]), [['push', 'Push'], ['pull', 'Pull'], ['beine', 'Beine'],
    ['oberkoerper', 'Oberkörper'], ['unterkoerper', 'Unterkörper'], ['ganzkoerper', 'Ganzkörper']])
})

test('Jede Übung darin gibt es, keine doppelt', () => {
  for (const { name, uebungen } of WORKOUTS) {
    for (const { uebungId } of uebungen) assert.ok(finde(uebungId), `${name}: ${uebungId}`)
    assert.equal(new Set(uebungen.map((u) => u.uebungId)).size, uebungen.length, name)
    assert.ok(uebungen.length >= 5 && uebungen.length <= 7, name)
  }
})

test('Die Hauptmuskeln passen zum Namen, und jeder wichtige kommt vor', () => {
  const beine = ['beinvorderseite', 'beinrueckseite', 'waden']
  const soll = {
    push: [['brust', 'schultern', 'trizeps'], []], pull: [['ruecken', 'bizeps'], ['schultern']], beine: [beine, ['gesaess']],
    oberkoerper: [['brust', 'ruecken', 'schultern', 'bizeps', 'trizeps'], []], unterkoerper: [[...beine, 'gesaess'], ['bauch']],
    ganzkoerper: [['brust', 'ruecken', 'schultern', 'beinvorderseite', 'beinrueckseite', 'bauch'], []],
  }
  for (const { id, uebungen } of WORKOUTS) {
    const da = new Set(uebungen.map((u) => finde(u.uebungId).muskel))
    const [muss, darf] = soll[id]
    for (const m of muss) assert.ok(da.has(m), `${id} ohne ${m}`)
    for (const m of da) assert.ok([...muss, ...darf].includes(m), `${id} mit ${m}`)
  }
})

test('Liste: Geändertes ersetzt das mitgelieferte, Gelöschtes fehlt, Eigenes steht hinten', () => {
  assert.deepEqual(sichtbareWorkouts([]), WORKOUTS)
  const pull = neuesWorkout('pull', 'Mein Pull', ['latzug-eng'])
  const plaene = [neuesWorkout('eigen-1', 'Dienstag'), { ...neuesWorkout('push', 'Push'), archiviert: true }, pull]
  assert.deepEqual(ids(sichtbareWorkouts(plaene)), ['pull', 'beine', 'oberkoerper', 'unterkoerper', 'ganzkoerper', 'eigen-1'])
  assert.equal(sichtbareWorkouts(plaene)[0], pull)
  assert.deepEqual(ids(geloeschteMitgelieferte(plaene)), ['push'])
  assert.deepEqual([istMitgeliefert('push'), istMitgeliefert('eigen-1')], [true, false])
})

test('Reihenfolge: Genanntes zuerst, der Rest wie sonst, Unbekanntes stört nicht', () => {
  const plaene = [neuesWorkout('eigen-1', 'Dienstag')]
  assert.deepEqual(ids(sichtbareWorkouts(plaene, ['eigen-1', 'weg', 'beine'])), ['eigen-1', 'beine', 'push', 'pull', 'oberkoerper', 'unterkoerper', 'ganzkoerper'])
})

test('Bereiche: jeder einmal, unbekannte Übungen fehlen', () => {
  assert.deepEqual(bereicheVon(WORKOUTS[0], finde), ['Brust', 'Schultern', 'Arme'])
  assert.deepEqual(bereicheVon(neuesWorkout('x', 'X', ['gibt-es-nicht']), finde), [])
})
