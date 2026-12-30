import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aehnliche, suche } from '../js/suche.js';

const u = (id, name, muskel, mehr = {}) => ({
  id, name, muskel, weitereMuskeln: [], geraet: 'langhantel', art: 'gewicht',
  archiviert: false, suchworte: [], ...mehr,
});

const LISTE = [
  u('schraegbank', 'Schrägbankdrücken', 'brust', { weitereMuskeln: ['schulter'] }),
  u('latzug', 'Latzug', 'ruecken', { weitereMuskeln: ['bizeps'], suchworte: ['Rückentraining'] }),
  u('bank-kh', 'Bankdrücken mit Kurzhanteln', 'brust', { suchworte: ['Flachbank'] }),
  u('bank-lh', 'Bankdrücken mit Langhantel', 'brust', { weitereMuskeln: ['trizeps'] }),
  u('dips', 'Dips', 'trizeps', { weitereMuskeln: ['brust'], suchworte: ['Barren', 'Bankdips'] }),
  u('fuss', 'Fußheben', 'waden', { art: 'koerpergewicht' }),
  u('ueberzug', 'Überzüge', 'ruecken'),
  u('kickback', 'Kickback', 'trizeps', { suchworte: ['Trizepsstrecken', 'Hantelbank'] }),
  u('alt', 'Bankdrücken alt', 'brust', { archiviert: true }),
];
const ids = (text, wahl, liste = LISTE) => suche(liste, text, wahl).map((x) => x.id);
const NACH_NAME = ['bank-kh', 'bank-lh', 'dips', 'fuss', 'kickback', 'latzug', 'schraegbank', 'ueberzug'];

test('„bank“: Wortanfang vor mittendrin, darin Name vor Suchwort', () => {
  assert.deepEqual(ids('bank'), ['bank-kh', 'bank-lh', 'dips', 'schraegbank', 'kickback']);
});

test('Groß- und Kleinschreibung ist egal', () => {
  for (const t of ['BANK', 'Bank', 'bAnK']) assert.deepEqual(ids(t), ids('bank'));
});

test('Umlaute und ß in allen Schreibweisen, in Eingabe und Name', () => {
  for (const t of ['schräg', 'schraeg', 'schrag', 'SCHRÄG']) assert.deepEqual(ids(t), ['schraegbank'], t);
  for (const t of ['überzüge', 'ueberzuege', 'uberzuge', 'überzuege']) assert.deepEqual(ids(t), ['ueberzug'], t);
  for (const t of ['fuß', 'fuss', 'FUẞ', 'FUSS']) assert.deepEqual(ids(t), ['fuss'], t);
  const liste = ['Stößel', 'Stoessel', 'Stossel'].map((n, i) => u(`s${i}`, n, 'x'));
  for (const t of ['stößel', 'stoessel', 'stossel']) assert.equal(ids(t, {}, liste).length, 3, t);
});

test('zerlegte Umlaute (Buchstabe plus Zeichen) werden gefunden', () => {
  assert.deepEqual(ids('Überzüge'.normalize('NFD')), ['ueberzug']);
});

test('jeder angefangene Umlaut trifft schon beim Tippen', () => {
  for (const wort of ['überzüge', 'ueberzuege', 'uberzuge']) {
    for (let n = 1; n <= wort.length; n++) {
      assert.ok(ids(wort.slice(0, n)).includes('ueberzug'), wort.slice(0, n));
    }
  }
});

test('echtes „ue“ im Wort stört nicht', () => {
  const liste = [u('quer', 'Querheben', 'x')];
  for (const t of ['quer', 'que', 'er', 'erheben']) assert.deepEqual(ids(t, {}, liste), ['quer'], t);
});

test('mehrere Wörter in beliebiger Reihenfolge, alle müssen vorkommen', () => {
  assert.deepEqual(ids('bank kurz'), ['bank-kh']);
  assert.deepEqual(ids('  kurz   bank '), ['bank-kh']);
  assert.deepEqual(ids('kickback trizepsstrecken'), ['kickback']);
  assert.deepEqual(ids('bank rudern'), []);
});

test('Wortanfang im Suchwort steht vor einem Treffer mitten im Namen', () => {
  assert.deepEqual(ids('rücken'), ['latzug', 'bank-kh', 'bank-lh', 'schraegbank']);
});

test('Gleichstand: Name, dann ID, unabhängig von der Eingabereihenfolge', () => {
  const liste = [u('c', 'Rudern', 'x'), u('a', 'Rudern', 'x'), u('b', 'Rudern', 'x')];
  assert.deepEqual(ids('rud', {}, liste), ['a', 'b', 'c']);
  assert.deepEqual(ids('rud', {}, [...liste].reverse()), ['a', 'b', 'c']);
  for (const t of ['', 'bank', 'e']) assert.deepEqual(ids(t, {}, [...LISTE].reverse()), ids(t));
});

test('leerer Text zeigt alle nach Name', () => {
  for (const t of ['', '   ', undefined, null]) assert.deepEqual(ids(t), NACH_NAME);
  assert.deepEqual(suche(LISTE, '').length, LISTE.length - 1);
});

test('Umlaute stehen im Alphabet bei ihrem Grundbuchstaben', () => {
  const liste = [u('1', 'Zug', 'x'), u('2', 'Übung', 'x'), u('3', 'Ultra', 'x'), u('4', 'Arm', 'x')];
  assert.deepEqual(ids('', {}, liste), ['4', '2', '3', '1']);
});

test('Filter: Hauptmuskel vor weiteren, auch zusammen mit Text', () => {
  assert.deepEqual(ids('', { muskel: 'brust' }), ['bank-kh', 'bank-lh', 'schraegbank', 'dips']);
  assert.deepEqual(ids('bank', { muskel: 'brust' }), ['bank-kh', 'bank-lh', 'schraegbank', 'dips']);
  assert.deepEqual(ids('', { muskel: 'trizeps' }), ['dips', 'kickback', 'bank-lh']);
  assert.deepEqual(ids('', { muskel: 'gibtsnicht' }), []);
  for (const muskel of ['', null, undefined]) assert.deepEqual(ids('', { muskel }), NACH_NAME);
});

test('archivierte erscheinen nie', () => {
  for (const [t, w] of [['', {}], ['bankdrücken alt', {}], ['', { muskel: 'brust' }], ['', { zuletzt: ['alt'] }]]) {
    assert.ok(!ids(t, w).includes('alt'));
  }
});

test('zuletzt benutzte zuerst, jüngste oben, nur wenn sie zur Suche passen', () => {
  const zuletzt = ['ueberzug', 'schraegbank', 'unbekannt'];
  assert.deepEqual(ids('', { zuletzt }),
    ['ueberzug', 'schraegbank', 'bank-kh', 'bank-lh', 'dips', 'fuss', 'kickback', 'latzug']);
  assert.deepEqual(ids('bank', { zuletzt }), ['schraegbank', 'bank-kh', 'bank-lh', 'dips', 'kickback']);
  assert.deepEqual(ids('', { muskel: 'brust', zuletzt: ['dips'] }), ['dips', 'bank-kh', 'bank-lh', 'schraegbank']);
});

test('Sonderzeichen: kein Absturz, sie trennen nur Wörter', () => {
  for (const z of '.*+?^${}()|[]\\/<>"\'&%#-_,;:!~`€😀\u0000\ud800') {
    assert.deepEqual(ids(z), NACH_NAME, JSON.stringify(z));
    assert.deepEqual(ids(`${z}bank${z}`), ids('bank'), JSON.stringify(z));
  }
  assert.deepEqual(ids('bank-kurz'), ['bank-kh']);
  assert.deepEqual(ids('<img src=x onerror=alert(1)>'), []);
  assert.deepEqual(ids('constructor'), []);
});

test('Übungen ohne suchworte und weitereMuskeln gehen (eigene Übungen laut Plan)', () => {
  const liste = [{ id: 'eigen', name: 'Mein Rudern', muskel: 'ruecken', archiviert: false }];
  assert.deepEqual(ids('rudern', {}, liste), ['eigen']);
  assert.deepEqual(ids('', { muskel: 'brust' }, liste), []);
});

test('Eingabe bleibt unverändert, Ergebnis enthält dieselben Objekte', () => {
  const vorher = structuredClone(LISTE);
  const zuletzt = Object.freeze(['dips']);
  const ergebnis = suche(Object.freeze([...LISTE]), 'dips', { zuletzt });
  assert.deepEqual(LISTE, vorher);
  assert.equal(ergebnis[0], LISTE[4]);
  assert.deepEqual(suche([], 'bank'), []);
});

test('Ähnliche: gleicher Hauptmuskel, gleiche helfende zuerst, nie sie selbst, Vorhandenes oder Ausgeblendetes', () => {
  const u = (id, muskel, weitereMuskeln, mehr = {}) => ({ id, name: id, muskel, weitereMuskeln, ...mehr });
  const bank = u('bank', 'brust', ['trizeps', 'schultern']);
  const liste = [bank, u('fliegende', 'brust', ['schultern']), u('schraeg', 'brust', ['schultern', 'trizeps']), u('presse', 'brust', ['trizeps', 'schultern']),
    u('dabei', 'brust', ['trizeps', 'schultern']), u('weg', 'brust', ['trizeps', 'schultern'], { archiviert: true }), u('seil', 'trizeps', []), { id: 'eigen', name: 'eigen', muskel: 'brust' }];
  const ids = (wahl) => aehnliche(bank, liste, wahl).map((x) => x.id);
  assert.deepEqual(ids({ ausser: ['dabei'] }), ['presse', 'schraeg', 'fliegende', 'eigen']);
  assert.deepEqual(ids({ zuletzt: ['presse'] }).slice(0, 2), ['presse', 'dabei']);
});
