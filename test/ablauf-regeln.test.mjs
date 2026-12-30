// Tests für ablauf-regeln.js (Paket 8). Alle Eingaben sind eingefroren: Wer sie verändert, fällt durch.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as a from '../js/ablauf-regeln.js';

// ---------- Hilfen ----------
const MIN = 60 * 1000;
const STD = 60 * MIN;
const T0 = new Date(2026, 5, 15, 18, 0, 0).getTime();
const BANK = 'bankdruecken-langhantel';
const KNIE = 'kniebeuge-langhantel';
const RUDERN = 'rudern-langhantel';

function starr(wert) {
  if (wert && typeof wert === 'object' && !Object.isFrozen(wert)) {
    Object.freeze(wert);
    Object.values(wert).forEach(starr);
  }
  return wert;
}
const offen = (id, mehr = {}) => ({
  id, art: 'normal', kg: null, wdh: null, sek: null, fertig: false, fertigUm: null, ...mehr,
});
const fertig = (id, fertigUm = T0 + 10 * MIN, mehr = {}) =>
  offen(id, { kg: 80, wdh: 8, fertig: true, fertigUm, ...mehr });
const uebung = (uebungId, saetze, mehr = {}) => ({ uebungId, pauseSek: 90, notiz: '', saetze, ...mehr });
const laufend = (uebungen, mehr = {}) => starr({
  id: 't1', name: 'Training', planId: null, start: T0, ende: null, status: 'laeuft', notiz: '', uebungen, ...mehr,
});
const satzIds = (t, uebungId = BANK) => t.uebungen.find((u) => u.uebungId === uebungId).saetze.map((s) => s.id).join(' ');
const uebungIds = (t) => t.uebungen.map((u) => u.uebungId);
const gut = (e) => { assert.equal(e.ok, true, `abgelehnt: ${e.grund}`); return starr(e); };
const abgelehnt = (e, grund) => assert.deepEqual(e, { ok: false, grund });
const vier = () => laufend([uebung(BANK, ['a', 'b', 'c', 'd'].map((id) => offen(id)))]);
const drei = () => laufend([
  uebung(BANK, [fertig('b1')], { pauseSek: 180, notiz: 'eng greifen' }), uebung(KNIE, [offen('k1')]), uebung(RUDERN, [offen('r1')]),
]);

// ---------- Anlegen ----------
describe('neuesTraining', () => {
  test('hat alle Felder aus dem Plan', () => {
    assert.deepEqual(a.neuesTraining({ id: 't9', jetzt: T0 }), {
      id: 't9', name: 'Training', planId: null, start: T0, ende: null, status: 'laeuft', notiz: '', uebungen: [],
    });
  });
  test('übernimmt einen Namen ohne Leerzeichen am Rand', () => {
    assert.equal(a.neuesTraining({ id: 't', jetzt: T0, name: '  Beine ' }).name, 'Beine');
    assert.equal(a.neuesTraining({ id: 't', jetzt: T0, name: '   ' }).name, 'Training');
  });
  test('zwei Trainings teilen sich keine Liste', () => {
    assert.notEqual(a.neuesTraining({ id: '1', jetzt: T0 }).uebungen, a.neuesTraining({ id: '2', jetzt: T0 }).uebungen);
  });
});

// ---------- Löschen und Rückgängig ----------
describe('Satz löschen und zurückholen', () => {
  for (const id of ['a', 'b', 'c', 'd']) {
    test(`Satz ${id} kommt genau an die alte Stelle`, () => {
      const vorher = vier();
      const weg = gut(a.loescheSatz(vorher, BANK, id));
      assert.equal(satzIds(weg.training), 'a b c d'.split(' ').filter((x) => x !== id).join(' '));
      assert.deepEqual(gut(a.holeZurueck(weg.training, weg.rueckgaengig)).training, vorher);
    });
  }
  test('alle Werte samt Haken kommen zurück', () => {
    const vorher = laufend([uebung(BANK, [fertig('a', T0 + 5, { art: 'aufwaermen', kg: 42.5 }), offen('b')])]);
    const weg = gut(a.loescheSatz(vorher, BANK, 'a'));
    assert.deepEqual(gut(a.holeZurueck(weg.training, weg.rueckgaengig)).training, vorher);
  });
  test('der einzige Satz: die Übung bleibt leer stehen, der Satz kommt zurück', () => {
    const vorher = laufend([uebung(BANK, [offen('a')])]);
    const weg = gut(a.loescheSatz(vorher, BANK, 'a'));
    assert.equal(satzIds(weg.training), '');
    assert.equal(satzIds(gut(a.holeZurueck(weg.training, weg.rueckgaengig)).training), 'a');
  });
  test('ein neuer Satz am Ende verschiebt die alte Stelle nicht', () => {
    const weg = gut(a.loescheSatz(vier(), BANK, 'd'));
    const mehr = starr({ ...weg.training, uebungen: [uebung(BANK, [...weg.training.uebungen[0].saetze, offen('neu')])] });
    assert.equal(satzIds(gut(a.holeZurueck(mehr, weg.rueckgaengig)).training), 'a b c d neu');
  });
  test('nach Umordnen steht er hinter seinem alten Vorgänger', () => {
    const weg = gut(a.loescheSatz(vier(), BANK, 'c'));
    const um = gut(a.verschiebeSatz(weg.training, BANK, 'b', 0));
    assert.equal(satzIds(gut(a.holeZurueck(um.training, weg.rueckgaengig)).training), 'b c a d');
  });
  test('Änderungen dazwischen bleiben erhalten', () => {
    const weg = gut(a.loescheSatz(vier(), BANK, 'b'));
    const um = starr({ ...weg.training, name: 'Neu', uebungen: [uebung(BANK, weg.training.uebungen[0].saetze.map((s) => (s.id === 'c' ? fertig('c') : s)))] });
    const da = gut(a.holeZurueck(um, weg.rueckgaengig)).training;
    assert.equal(da.name, 'Neu');
    assert.equal(da.uebungen[0].saetze[2].fertig, true);
  });
  // Jede Reihenfolge, in der drei von vier Sätzen gelöscht und zurückgeholt werden können.
  test('drei Löschungen kommen in jeder Reihenfolge richtig zurück', () => {
    const folgen = (liste) => (liste.length < 2 ? [liste] : liste.flatMap((x) => folgen(liste.filter((y) => y !== x)).map((r) => [x, ...r])));
    let geprueft = 0;
    for (const bleibt of ['a', 'b', 'c', 'd']) {
      const weg = ['a', 'b', 'c', 'd'].filter((x) => x !== bleibt);
      for (const hin of folgen(weg)) for (const her of folgen(weg)) {
        let t = vier();
        let vorige = null;
        const zettel = {};
        for (const id of hin) {
          const e = gut(a.loescheSatz(t, BANK, id, vorige));
          t = e.training;
          vorige = zettel[id] = e.rueckgaengig;
        }
        for (const id of her) t = gut(a.holeZurueck(t, zettel[id])).training;
        assert.equal(satzIds(t), 'a b c d', `gelöscht ${hin}, geholt ${her}`);
        geprueft++;
      }
    }
    assert.equal(geprueft, 144);
  });
  test('Doppeltipp auf Rückgängig oder Löschen ändert nichts', () => {
    const weg = gut(a.loescheSatz(vier(), BANK, 'b'));
    const da = gut(a.holeZurueck(weg.training, weg.rueckgaengig));
    abgelehnt(a.holeZurueck(da.training, weg.rueckgaengig), 'schon-da');
    abgelehnt(a.loescheSatz(weg.training, BANK, 'b'), 'fehlt');
    abgelehnt(a.loescheSatz(weg.training, KNIE, 'a'), 'fehlt');
  });
  test('ist die Übung weg, muss sie zuerst zurück', () => {
    const satzWeg = gut(a.loescheSatz(vier(), BANK, 'b'));
    const allesWeg = gut(a.loescheUebung(satzWeg.training, BANK, satzWeg.rueckgaengig));
    abgelehnt(a.holeZurueck(allesWeg.training, satzWeg.rueckgaengig), 'uebung-fehlt');
    const uebungDa = gut(a.holeZurueck(allesWeg.training, allesWeg.rueckgaengig));
    assert.deepEqual(gut(a.holeZurueck(uebungDa.training, satzWeg.rueckgaengig)).training, vier());
  });
  test('ein altes Rückgängig wirkt nicht im nächsten Training', () => {
    const weg = gut(a.loescheSatz(vier(), BANK, 'b'));
    abgelehnt(a.holeZurueck(laufend([uebung(BANK, [])], { id: 't2' }), weg.rueckgaengig), 'anderes-training');
  });
});

describe('Übung löschen und zurückholen', () => {
  for (const id of [BANK, KNIE, RUDERN]) {
    test(`${id} kommt mit Pause, Notiz und Sätzen zurück`, () => {
      const weg = gut(a.loescheUebung(drei(), id));
      assert.equal(weg.training.uebungen.length, 2);
      assert.deepEqual(gut(a.holeZurueck(weg.training, weg.rueckgaengig)).training, drei());
    });
  }
  test('inzwischen neu gewählt: eine Übung, alte Sätze zuerst, neue eingetragene dahinter', () => {
    const weg = gut(a.loescheUebung(drei(), BANK));
    const neu = starr({ ...weg.training, uebungen: [...weg.training.uebungen, uebung(BANK, [fertig('n1'), offen('n2', { kg: 60 }), offen('n3')])] });
    const da = gut(a.holeZurueck(neu, weg.rueckgaengig)).training;
    assert.deepEqual(uebungIds(da), [BANK, KNIE, RUDERN]);
    assert.equal(satzIds(da), 'b1 n1 n2');
    assert.equal(da.uebungen[0].notiz, 'eng greifen');
  });
  test('Doppeltipp ändert nichts, auch bei leerer Übung', () => {
    const weg = gut(a.loescheUebung(drei(), BANK));
    const da = gut(a.holeZurueck(weg.training, weg.rueckgaengig));
    abgelehnt(a.holeZurueck(da.training, weg.rueckgaengig), 'schon-da');
    abgelehnt(a.loescheUebung(weg.training, BANK), 'fehlt');
    const leer = gut(a.loescheUebung(laufend([uebung(BANK, [])]), BANK));
    const leerDa = gut(a.holeZurueck(leer.training, leer.rueckgaengig));
    abgelehnt(a.holeZurueck(leerDa.training, leer.rueckgaengig), 'schon-da');
  });
});

// ---------- Umordnen ----------
describe('Umordnen', () => {
  for (const [id, nach, soll] of [['a', 2, 'b c a d'], ['d', 0, 'd a b c'], ['b', 1, 'a b c d'], ['a', 99, 'b c d a'], ['c', -1, 'c a b d']]) {
    test(`Satz ${id} nach ${nach}`, () => assert.equal(satzIds(gut(a.verschiebeSatz(vier(), BANK, id, nach)).training), soll));
  }
  test('Übung verschieben nimmt alles mit', () => {
    const t = gut(a.verschiebeUebung(drei(), BANK, 2)).training;
    assert.deepEqual(uebungIds(t), [KNIE, RUDERN, BANK]);
    assert.deepEqual(t.uebungen[2], drei().uebungen[0]);
  });
  test('Unbekanntes wird abgelehnt', () => {
    abgelehnt(a.verschiebeSatz(vier(), BANK, 'x', 0), 'fehlt');
    abgelehnt(a.verschiebeSatz(vier(), KNIE, 'a', 0), 'fehlt');
    abgelehnt(a.verschiebeUebung(drei(), 'x', 0), 'fehlt');
    assert.throws(() => a.verschiebeSatz(vier(), BANK, 'a', undefined), RangeError);
  });
});

// ---------- Abschluss und Beenden ----------
const gemischt = () => laufend([
  uebung(BANK, [fertig('w', T0 + 5 * MIN, { art: 'aufwaermen' }), fertig('b1', T0 + 9 * MIN), offen('b2', { kg: 80 }), offen('b3')]),
  uebung(KNIE, [offen('k1')]), uebung(RUDERN, []),
]);

describe('abschluss', () => {
  test('nennt Name, Dauer, fertige und offene Sätze', () => {
    assert.deepEqual(a.abschluss(gemischt(), T0 + 45 * MIN), {
      name: 'Training', dauerMs: 45 * MIN, fertige: 2, davonAufwaermen: 1, offeneZahl: 3, speicherbar: true,
      offene: [
        { uebungId: BANK, anzahl: 2, uebungFaelltWeg: false },
        { uebungId: KNIE, anzahl: 1, uebungFaelltWeg: true },
        { uebungId: RUDERN, anzahl: 0, uebungFaelltWeg: true },
      ],
    });
  });
  test('keine Übung: nicht speicherbar', () => {
    const e = a.abschluss(laufend([]), T0);
    assert.deepEqual([e.fertige, e.offeneZahl, e.speicherbar, e.offene], [0, 0, false, []]);
  });
  test('Uhr zurückgestellt: Dauer nie unter null', () => assert.equal(a.abschluss(gemischt(), T0 - STD).dauerMs, 0));
  test('sagt dasselbe voraus, was beende wirklich tut', () => {
    const t = gemischt();
    const vorher = a.abschluss(t, T0 + STD);
    const danach = gut(a.beende(t, T0 + STD)).training;
    assert.equal(danach.uebungen.flatMap((u) => u.saetze).length, vorher.fertige);
    assert.equal(danach.ende - danach.start, vorher.dauerMs);
    const weg = vorher.offene.filter((o) => o.uebungFaelltWeg).map((o) => o.uebungId);
    assert.deepEqual(uebungIds(danach), uebungIds(t).filter((id) => !weg.includes(id)));
  });
});

describe('beende', () => {
  test('entfernt offene Sätze und leere Übungen, setzt Ende und Status', () => {
    const t = gut(a.beende(gemischt(), T0 + STD)).training;
    assert.deepEqual([t.status, t.ende, t.start, t.id], ['fertig', T0 + STD, T0, 't1']);
    assert.deepEqual(uebungIds(t), [BANK]);
    assert.equal(satzIds(t), 'w b1');
  });
  test('ohne Übung, ohne Satz, nur offene Sätze: kein Speichern', () => {
    for (const u of [[], [uebung(BANK, [])], [uebung(BANK, [offen('x', { kg: 80, wdh: 8 })])]]) abgelehnt(a.beende(laufend(u), T0 + STD), 'kein-fertiger-satz');
  });
  test('Haken zurückgenommen: kein Speichern, auch wenn die Zeit noch dasteht', () => {
    abgelehnt(a.beende(laufend([uebung(BANK, [fertig('x', T0 + 1, { fertig: false })])]), T0 + STD), 'kein-fertiger-satz');
  });
  test('nur Aufwärmsätze: wird gespeichert', () => {
    assert.equal(satzIds(gut(a.beende(laufend([uebung(BANK, [fertig('w', T0, { art: 'aufwaermen' })])]), T0 + STD)).training), 'w');
  });
  test('Name aus dem Fenster, leer wird „Training“', () => {
    assert.equal(gut(a.beende(gemischt(), T0, ' Brust ')).training.name, 'Brust');
    assert.equal(gut(a.beende(gemischt(), T0, '  ')).training.name, 'Training');
  });
  test('zweimal beenden ändert das Ende nicht mehr', () => {
    abgelehnt(a.beende(gut(a.beende(gemischt(), T0 + STD)).training, T0 + 2 * STD), 'laeuft-nicht');
  });
  test('Ende nie vor dem Start', () => assert.equal(gut(a.beende(gemischt(), T0 - STD)).training.ende, T0));
});

// ---------- Vergessenes Training ----------
describe('vergessenes Training', () => {
  const HAKEN = T0 + 9 * MIN;
  test('fragt erst nach mehr als vier Stunden', () => {
    assert.equal(a.mussFragen(gemischt(), HAKEN + 4 * STD), false);
    assert.equal(a.mussFragen(gemischt(), HAKEN + 4 * STD + 1), true);
  });
  test('ohne Haken zählt der Start, ein zurückgenommener Haken zählt nicht', () => {
    const t = laufend([uebung(BANK, [fertig('x', T0 + STD, { fertig: false })])]);
    assert.equal(a.mussFragen(t, T0 + 4 * STD + 1), true);
  });
  test('fertige Trainings fragen nie', () => {
    assert.equal(a.mussFragen(gut(a.beende(gemischt(), HAKEN)).training, HAKEN + 9 * STD), false);
  });
  test('nach „Fortsetzen“ fragt sie erst nach weiteren vier Stunden', () => {
    const jetzt = HAKEN + 10 * STD;
    assert.equal(a.mussFragen(gemischt(), jetzt + 1, jetzt), false);
    assert.equal(a.mussFragen(gemischt(), jetzt + 4 * STD, jetzt), false);
    assert.equal(a.mussFragen(gemischt(), jetzt + 4 * STD + 1, jetzt), true);
  });
  test('Ende: vergessen gilt der letzte Haken, sonst jetzt', () => {
    const spaet = HAKEN + 10 * STD;
    assert.equal(a.endeVon(gemischt(), HAKEN + STD), HAKEN + STD);
    assert.equal(a.endeVon(gemischt(), spaet), HAKEN);
    assert.equal(a.endeVon(gemischt(), spaet + 1, spaet), spaet + 1);
  });
  test('Ende nie vor dem Start, ohne Haken oder ohne Zeit gilt der Start', () => {
    for (const s of [offen('x'), fertig('x', T0 - STD), fertig('x', null)]) {
      assert.equal(a.endeVon(laufend([uebung(BANK, [s])]), T0 + 9 * STD), T0);
    }
    assert.equal(a.endeVon(gemischt(), T0 - STD), T0);
  });
});

// ---------- Eingetippt, aber nicht abgehakt ----------
describe('zaehleMit', () => {
  test('nur die genannten offenen Sätze zählen mit, mit ihren Werten', () => {
    const t = starr(a.zaehleMit(gemischt(), new Map([['b2', { kg: 80, wdh: 7 }]]), T0 + STD));
    const b2 = t.uebungen[0].saetze[2];
    assert.deepEqual([b2.kg, b2.wdh, b2.fertig, b2.fertigUm], [80, 7, true, T0 + STD]);
    assert.equal(satzIds(gut(a.beende(t, T0 + STD)).training), 'w b1 b2');
  });
  test('ein schon abgehakter Satz bleibt, wie er ist', () => {
    const t = a.zaehleMit(gemischt(), new Map([['b1', { kg: 1, wdh: 1 }]]), T0 + STD);
    assert.deepEqual(t, gemischt());
  });
  test('macht ein Training ohne Haken speicherbar', () => {
    const t = laufend([uebung(BANK, [offen('x', { kg: 80 })])]);
    assert.equal(a.abschluss(t, T0).speicherbar, false);
    assert.equal(a.abschluss(a.zaehleMit(t, new Map([['x', { kg: 80, wdh: 8 }]]), T0), T0).speicherbar, true);
  });
});

// ---------- Verlauf ----------
describe('Verlauf', () => {
  let nr = 0;
  const neueId = (vorsilbe = '') => `${vorsilbe}neu${++nr}`;
  test('wiederholen: gleiche Übungen und Satzarten, keine Werte, keine Notizen, neue Kennungen', () => {
    const alt = starr(gut(a.beende(laufend([
      uebung(BANK, [fertig('w', T0, { art: 'aufwaermen' }), fertig('b1')], { pauseSek: 180, notiz: 'eng' }), uebung(KNIE, [fertig('k1')]),
    ], { name: 'Beine', notiz: 'müde' }), T0 + STD)).training);
    const neu = a.wiederhole(alt, { neueId, jetzt: T0 + 48 * STD });
    assert.deepEqual([neu.name, neu.notiz, neu.status, neu.start, neu.ende], ['Beine', '', 'laeuft', T0 + 48 * STD, null]);
    assert.deepEqual(neu.uebungen.map((u) => [u.uebungId, u.pauseSek, u.notiz, u.saetze.map((s) => s.art).join()]), [[BANK, 180, '', 'aufwaermen,normal'], [KNIE, 90, '', 'normal']]);
    const saetze = neu.uebungen.flatMap((u) => u.saetze);
    assert.ok(saetze.every((s) => !s.fertig && s.kg === null && s.wdh === null && s.sek === null && s.fertigUm === null));
    assert.equal(new Set([neu.id, alt.id, ...saetze.map((s) => s.id), 'w', 'b1', 'k1']).size, 8);
  });
  test('aus einem Workout: Sätze wie beim letzten Mal, sonst drei, nie Werte', () => {
    const alt = gut(a.beende(laufend([uebung(BANK, [fertig('w', T0, { art: 'aufwaermen' }), fertig('b1')])]), T0 + STD)).training;
    const workout = starr({ id: 'push', name: 'Push', notiz: '', archiviert: false, uebungen: [{ uebungId: KNIE }, { uebungId: BANK }] });
    const neu = a.trainingAus(workout, { neueId, jetzt: T0 + 48 * STD, fertige: [alt], pauseFuer: (id) => (id === BANK ? 180 : 90) });
    assert.deepEqual([neu.name, neu.planId, neu.status, neu.start, neu.ende], ['Push', 'push', 'laeuft', T0 + 48 * STD, null]);
    assert.deepEqual(neu.uebungen.map((u) => [u.uebungId, u.pauseSek, u.saetze.map((s) => s.art).join()]), [[KNIE, 90, 'normal,normal,normal'], [BANK, 180, 'aufwaermen,normal']]);
    const saetze = neu.uebungen.flatMap((u) => u.saetze);
    assert.ok(saetze.every((s) => !s.fertig && s.kg === null && s.wdh === null && s.sek === null && s.fertigUm === null));
    assert.equal(new Set([neu.id, ...saetze.map((s) => s.id)]).size, 6);
  });
  test('Workout: Übung löschen, umordnen und zurückholen geht auch ohne Sätze', () => {
    const w = starr({ id: 'w', uebungen: ['a', 'b', 'c'].map((uebungId) => ({ uebungId, wdhVon: 8 })) });
    const weg = gut(a.loescheUebung(w, 'b'));
    assert.deepEqual(uebungIds(weg.training), ['a', 'c']);
    const gedreht = gut(a.verschiebeUebung(weg.training, 'c', 0)).training;
    const da = gut(a.holeZurueck(gedreht, weg.rueckgaengig)).training;
    assert.deepEqual(da.uebungen, [{ uebungId: 'c', wdhVon: 8 }, { uebungId: 'a', wdhVon: 8 }, { uebungId: 'b', wdhVon: 8 }]);
    assert.equal(a.holeZurueck(da, weg.rueckgaengig).ok, false);
  });
  test('unvollständige Sätze und Übungen ohne Satz bleiben draußen', () => {
    const t = laufend([uebung(BANK, [fertig('b1'), offen('b2')]), uebung(KNIE, [offen('k1')])]);
    assert.deepEqual(uebungIds(a.nurFertiges(t)), [BANK]);
    assert.equal(satzIds(a.nurFertiges(t)), 'b1');
  });
});

// ---------- Tauschen und Übersicht ----------
describe('tauscheUebung', () => {
  const neueIds = () => { let n = 0; return (vor) => `${vor}${++n}`; };
  const presse = starr(uebung('brustpresse-maschine', [offen('p1'), offen('p2'), offen('p3')]));
  test('ohne fertigen Satz: gleicher Platz, die alte ist weg', () => {
    const e = gut(a.tauscheUebung(drei(), KNIE, presse, neueIds()));
    assert.deepEqual(uebungIds(e.training), [BANK, 'brustpresse-maschine', RUDERN]);
    assert.equal(satzIds(e.training, 'brustpresse-maschine'), 'p1 p2 p3');
  });
  test('mit fertigem Satz: er bleibt, die neue folgt mit den restlichen normalen Sätzen', () => {
    const t = laufend([uebung(BANK, [fertig('b1'), offen('w', { art: 'aufwaermen' }), offen('b2', { kg: 80 }), offen('b3')]), uebung(KNIE, [offen('k1')])]);
    const e = gut(a.tauscheUebung(t, BANK, presse, neueIds()));
    assert.deepEqual(uebungIds(e.training), [BANK, 'brustpresse-maschine', KNIE]);
    assert.equal(satzIds(e.training), 'b1');
    assert.deepEqual(e.training.uebungen[1].saetze.map((s) => [s.art, s.kg, s.fertig]), [['normal', null, false], ['normal', null, false]]);
  });
  test('alle Sätze fertig: die neue bekommt ihre übliche Zahl', () => {
    const e = gut(a.tauscheUebung(drei(), BANK, presse, neueIds()));
    assert.equal(satzIds(e.training, 'brustpresse-maschine'), 'p1 p2 p3');
  });
  test('schon dabei oder unbekannt: abgelehnt', () => {
    abgelehnt(a.tauscheUebung(drei(), BANK, uebung(KNIE, []), neueIds()), 'schon-da');
    abgelehnt(a.tauscheUebung(drei(), 'gibt-es-nicht', presse, neueIds()), 'fehlt');
  });
});

test('danach: nächste Übung mit offenen Sätzen, erst dahinter, dann von vorn', () => {
  assert.equal(a.danach(drei(), BANK), KNIE);
  assert.equal(a.danach(drei(), RUDERN), KNIE);
  assert.equal(a.danach(laufend([uebung(BANK, [offen('b')])]), BANK), null);
  assert.equal(a.danach(laufend([]), BANK), null);
});
