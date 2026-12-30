// Tests für js/rechnen.js, geschrieben nach dem Plan (Abschnitte 4, 5, 8), ohne Blick in den Code.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as r from '../js/rechnen.js';

// ---------- Hilfen ----------
const SEK = 1000;
const STD = 60 * 60 * SEK;
const TAG = 24 * STD;
const T0 = new Date(2026, 5, 15, 18, 0, 0).getTime();

let zaehler = 0;
const satz = (werte = {}) => ({
  id: `s${++zaehler}`, art: 'normal', kg: null, wdh: null, sek: null,
  fertig: false, fertigUm: null, ...werte,
});
const fertig = (kg, wdh, mehr = {}) => satz({ kg, wdh, fertig: true, fertigUm: T0, ...mehr });
const warm = (kg, wdh, mehr = {}) => fertig(kg, wdh, { art: 'aufwaermen', ...mehr });
const uebung = (uebungId, saetze) => ({ uebungId, pauseSek: 90, notiz: '', saetze });
const training = (start, uebungen, mehr = {}) => ({
  id: `t${++zaehler}`, name: 'Training', planId: null, start, ende: start + STD,
  status: 'fertig', notiz: '', uebungen, ...mehr,
});
const laufend = (start, uebungen) => training(start, uebungen, { status: 'laeuft', ende: null });
const letztes = (normal = [], aufwaermen = []) => ({ normal, aufwaermen });

const BANK = 'bankdruecken-langhantel';
const KNIE = 'kniebeuge-langhantel';

function angenommen(lese, faelle) {
  for (const [text, wert] of faelle) {
    test(`„${text}“ ergibt ${wert}`, () => {
      const e = lese(text);
      assert.equal(e.ok, true);
      assert.equal(e.wert, wert);
    });
  }
}
function abgelehnt(lese, texte) {
  for (const text of texte) {
    test(`„${text}“ wird abgelehnt`, () => assert.equal(lese(text).ok, false));
  }
}

// ---------- Eingaben ----------
describe('leseKg', () => {
  angenommen((t) => r.leseKg(t), [
    ['82,5', 82.5], ['82.5', 82.5], ['82,55', 82.55], ['82.55', 82.55], ['100', 100],
    ['0', 0], ['0,01', 0.01], ['999', 999], ['999,99', 999.99], ['999.99', 999.99],
  ]);
  abgelehnt((t) => r.leseKg(t), [
    '', '   ', 'abc', '-5', '-0,5', '82,555', '82.555', '999,999', '1000', '1000,00',
    '82,5kg', '8,2,5', 'NaN', 'Infinity',
  ]);
});

describe('leseWdh', () => {
  angenommen((t) => r.leseWdh(t), [['1', 1], ['8', 8], ['999', 999]]);
  abgelehnt((t) => r.leseWdh(t), ['', '   ', 'abc', '-5', '0', '1000', '8,5', '8.5', '8x', 'NaN']);
});

describe('leseSek', () => {
  angenommen((t) => r.leseSek(t), [['1', 1], ['90', 90], ['3600', 3600]]);
  abgelehnt((t) => r.leseSek(t), ['', '   ', 'abc', '-5', '0', '3601', '90s', 'NaN']);
});

// ---------- Letztes Mal ----------
describe('letztesMal', () => {
  test('ohne Trainings: zwei leere Listen', () => {
    assert.deepEqual(r.letztesMal([], BANK), letztes());
  });

  test('Übung noch nie gemacht: zwei leere Listen', () => {
    const liste = [training(T0, [uebung(KNIE, [fertig(100, 5)])])];
    assert.deepEqual(r.letztesMal(liste, BANK), letztes());
  });

  test('liefert die Sätze in ihrer Reihenfolge', () => {
    const saetze = [fertig(80, 10), fertig(82.5, 8), fertig(85, 6)];
    const liste = [training(T0, [uebung(KNIE, [fertig(100, 5)]), uebung(BANK, saetze)])];
    assert.deepEqual(r.letztesMal(liste, BANK), letztes(saetze));
  });

  test('das jüngste nach start gilt, egal wie die Liste sortiert ist', () => {
    const alt = training(T0 - 7 * TAG, [uebung(BANK, [fertig(70, 10)])]);
    const mittel = training(T0 - 3 * TAG, [uebung(BANK, [fertig(75, 10)])]);
    const neu = training(T0, [uebung(BANK, [fertig(80, 10)])]);
    for (const liste of [[alt, mittel, neu], [neu, mittel, alt], [mittel, neu, alt]]) {
      assert.deepEqual(r.letztesMal(liste, BANK).normal.map((s) => s.kg), [80]);
    }
  });

  test('start entscheidet, nicht ende', () => {
    const frueher = training(T0 - TAG, [uebung(BANK, [fertig(70, 10)])], { ende: T0 + 5 * STD });
    const spaeter = training(T0, [uebung(BANK, [fertig(80, 10)])], { ende: T0 + STD });
    for (const liste of [[frueher, spaeter], [spaeter, frueher]]) {
      assert.deepEqual(r.letztesMal(liste, BANK).normal.map((s) => s.kg), [80]);
    }
  });

  test('jüngstes Training ohne diese Übung: das davor gilt', () => {
    const mit = training(T0 - TAG, [uebung(BANK, [fertig(80, 10)])]);
    const ohne = training(T0, [uebung(KNIE, [fertig(100, 5)])]);
    for (const liste of [[mit, ohne], [ohne, mit]]) {
      assert.deepEqual(r.letztesMal(liste, BANK).normal.map((s) => s.kg), [80]);
    }
  });

  test('Übung im jüngsten Training ohne fertigen Satz: das davor gilt', () => {
    const davor = training(T0 - TAG, [uebung(BANK, [fertig(80, 10)])]);
    for (const saetze of [[], [satz({ kg: 90, wdh: 3 })]]) {
      assert.deepEqual(r.letztesMal([davor, training(T0, [uebung(BANK, saetze)])], BANK).normal.map((s) => s.kg), [80]);
    }
  });

  test('ein laufendes Training zählt nicht, das fertige davor gilt', () => {
    const davor = training(T0 - TAG, [uebung(BANK, [fertig(80, 10)])]);
    const jetzt = laufend(T0, [uebung(BANK, [fertig(90, 3)])]);
    for (const liste of [[davor, jetzt], [jetzt, davor]]) {
      assert.deepEqual(r.letztesMal(liste, BANK).normal.map((s) => s.kg), [80]);
    }
  });

  test('nur ein laufendes Training: zwei leere Listen', () => {
    assert.deepEqual(r.letztesMal([laufend(T0, [uebung(BANK, [fertig(90, 3)])])], BANK), letztes());
  });

  test('Aufwärmsätze stehen getrennt, auch wenn sie dazwischen liegen', () => {
    const a1 = warm(40, 12); const n1 = fertig(80, 10); const a2 = warm(60, 5); const n2 = fertig(82.5, 8);
    const liste = [training(T0, [uebung(BANK, [a1, n1, a2, n2])])];
    assert.deepEqual(r.letztesMal(liste, BANK), letztes([n1, n2], [a1, a2]));
  });

  test('nicht fertige Sätze fallen weg, normal wie Aufwärmen', () => {
    const a = warm(40, 12); const n1 = fertig(80, 10); const n3 = fertig(85, 6);
    const offen = satz({ kg: 82.5, wdh: 8 });
    const offenWarm = satz({ art: 'aufwaermen', kg: 60, wdh: 5 });
    const liste = [training(T0, [uebung(BANK, [a, offenWarm, n1, offen, n3])])];
    assert.deepEqual(r.letztesMal(liste, BANK), letztes([n1, n3], [a]));
  });
});

// ---------- Vorschläge ----------
describe('vorschlag', () => {
  const v = r.vorschlag;

  test('kein Vorwert und kein Satz darüber: null', () => {
    for (const feld of ['kg', 'wdh', 'sek']) assert.equal(v([satz()], 0, feld, letztes()), null);
  });

  test('kein Vorwert und Satz darüber leer: null', () => {
    for (const feld of ['kg', 'wdh', 'sek']) assert.equal(v([satz(), satz()], 1, feld, letztes()), null);
  });

  test('kein Vorwert: der Wert des Satzes darüber', () => {
    const saetze = [fertig(80, 10), satz()];
    assert.equal(v(saetze, 1, 'kg', letztes()), 80);
    assert.equal(v(saetze, 1, 'wdh', letztes()), 10);
  });

  test('Vorwert: erster Satz neben erstem Satz, zweiter neben zweitem', () => {
    const l = letztes([fertig(80, 10), fertig(82.5, 8)]);
    const saetze = [satz(), satz()];
    assert.deepEqual([0, 1].map((i) => v(saetze, i, 'kg', l)), [80, 82.5]);
    assert.deepEqual([0, 1].map((i) => v(saetze, i, 'wdh', l)), [10, 8]);
  });

  test('letztes Mal geht vor Satz darüber (Wiederholungen)', () => {
    const l = letztes([fertig(80, 10), fertig(80, 8)]);
    assert.equal(v([fertig(80, 12), satz()], 1, 'wdh', l), 8);
  });

  test('gleiches Gewicht darüber: das letzte Mal gilt weiter', () => {
    const l = letztes([fertig(80, 10), fertig(82.5, 8)]);
    assert.equal(v([fertig(80, 10), satz()], 1, 'kg', l), 82.5);
  });

  test('letztes Mal weniger Sätze als heute: danach zählt der Satz darüber', () => {
    const l = letztes([fertig(80, 10), fertig(82.5, 8)]);
    const saetze = [fertig(80, 10), fertig(82.5, 7), satz()];
    assert.equal(v(saetze, 2, 'kg', l), 82.5);
    assert.equal(v(saetze, 2, 'wdh', l), 7);
  });

  test('letztes Mal mehr Sätze als heute: überzählige stören nicht', () => {
    const l = letztes([fertig(80, 10), fertig(82.5, 8), fertig(85, 6), fertig(87.5, 4)]);
    assert.deepEqual([0, 1].map((i) => v([satz(), satz()], i, 'kg', l)), [80, 82.5]);
  });

  test('Aufwärmsätze und normale Sätze zählen getrennt', () => {
    const l = letztes([fertig(80, 10), fertig(82.5, 8)], [warm(40, 12)]);
    const saetze = [satz({ art: 'aufwaermen' }), satz(), satz()];
    assert.deepEqual([0, 1, 2].map((i) => v(saetze, i, 'kg', l)), [40, 80, 82.5]);
  });

  test('heute ohne Aufwärmsatz: der erste normale Satz bekommt den ersten normalen Vorwert', () => {
    const l = letztes([fertig(80, 10)], [warm(40, 12)]);
    assert.equal(v([satz()], 0, 'kg', l), 80);
  });

  test('Aufwärmsatz zwischen normalen Sätzen verschiebt nichts', () => {
    const l = letztes([fertig(80, 10), fertig(82.5, 8)], [warm(40, 12)]);
    const saetze = [satz(), satz({ art: 'aufwaermen' }), satz()];
    assert.deepEqual([0, 1, 2].map((i) => v(saetze, i, 'kg', l)), [80, 40, 82.5]);
  });

  test('0 kg vom letzten Mal ist ein Wert und kein Fehlen', () => {
    assert.equal(v([satz()], 0, 'kg', letztes([fertig(0, 10)])), 0);
    assert.equal(v([fertig(0, 10), satz()], 1, 'kg', letztes([fertig(0, 10), fertig(0, 8)])), 0);
  });

  test('0 kg im Satz darüber ist ein Wert und kein Fehlen', () => {
    assert.equal(v([fertig(0, 10), satz()], 1, 'kg', letztes()), 0);
  });

  test('Sekunden: letztes Mal, sonst Satz darüber', () => {
    const s60 = satz({ sek: 60, fertig: true, fertigUm: T0 });
    const s45 = satz({ sek: 45, fertig: true, fertigUm: T0 });
    const heute = [satz({ sek: 70, fertig: true, fertigUm: T0 }), satz()];
    assert.equal(v(heute, 1, 'sek', letztes([s60, s45])), 45);
    assert.equal(v(heute, 1, 'sek', letztes([s60])), 70);
  });
});

describe('vorschlag, Ausnahme beim Gewicht', () => {
  const g = (saetze, i, l, feld = 'kg') => r.vorschlag(saetze, i, feld, l);
  const eben = letztes([fertig(80, 8), fertig(80, 8), fertig(80, 7)]);
  const pyramide = letztes([fertig(60, 12), fertig(70, 10), fertig(80, 8)]);

  test('gleich schwere Sätze, heute mehr: heutiges Gewicht', () => assert.equal(g([fertig(82.5, 8), satz()], 1, eben), 82.5));
  test('gleich schwere Sätze, heute weniger: heutiges Gewicht', () => assert.equal(g([fertig(75, 8), satz()], 1, eben), 75));
  test('die Steigerung läuft bis zum dritten Satz durch', () => assert.equal(g([fertig(82.5, 8), fertig(82.5, 8), satz()], 2, eben), 82.5));
  test('Pyramide: es bleibt beim letzten Mal', () => assert.equal(g([fertig(62.5, 12), satz()], 1, pyramide), 70));
  test('schwere Sätze mit leichtem Schlusssatz: Schlusssatz bleibt', () => {
    const l = letztes([fertig(100, 5), fertig(100, 5), fertig(80, 10)]);
    assert.equal(g([fertig(102.5, 5), satz(), satz()], 1, l), 102.5);
    assert.equal(g([fertig(102.5, 5), fertig(102.5, 5), satz()], 2, l), 80);
  });
  test('gleiches Gewicht wie letztes Mal: letztes Mal', () => assert.equal(g([fertig(80, 8), satz()], 1, eben), 80));
  test('Satz darüber nicht abgehakt: letztes Mal', () => assert.equal(g([satz({ kg: 85, wdh: 8 }), satz()], 1, eben), 80));
  test('Wiederholungen bleiben beim letzten Mal', () => assert.equal(g([fertig(82.5, 5), satz()], 1, eben, 'wdh'), 8));
  test('ein Satz mehr als letztes Mal: Satz darüber', () => {
    assert.equal(g([fertig(82.5, 8), fertig(82.5, 8), fertig(82.5, 7), satz()], 3, eben), 82.5);
  });
  test('0 kg statt 10 kg Zusatz wird übernommen', () => {
    assert.equal(g([fertig(0, 10), satz()], 1, letztes([fertig(10, 8), fertig(10, 7)])), 0);
  });
  test('Aufwärmsatz ändert den normalen Satz nicht', () => {
    const l = letztes([fertig(80, 8)], [warm(80, 5)]);
    assert.equal(g([warm(50, 5), satz()], 1, l), 80);
  });
  test('gleiche Zahl bei kg und Wiederholungen: das Gewicht landet nie im Feld Wiederholungen', () => {
    assert.equal(g([fertig(12.5, 9), satz()], 1, letztes([fertig(10, 10), fertig(10, 10)]), 'wdh'), 10);
  });
  test('nur der Satz direkt darüber zählt, nicht einer weiter oben', () => {
    assert.equal(g([fertig(85, 10), satz(), satz()], 2, eben), 80);
  });
  test('verglichen wird mit derselben Stelle, nicht mit dem ersten Satz', () => {
    const treppe = letztes([fertig(80, 10), fertig(85, 8), fertig(85, 6)]);
    assert.equal(g([fertig(80, 10), fertig(87.5, 8), satz()], 2, treppe), 87.5);
    assert.equal(g([fertig(82.5, 10), satz()], 1, treppe), 85);
  });
  test('gilt auch von Aufwärmsatz zu Aufwärmsatz', () => {
    const l = letztes([fertig(80, 10)], [warm(40, 12), warm(40, 8)]);
    assert.equal(g([warm(45, 12), satz({ art: 'aufwaermen' }), satz()], 1, l), 45);
    assert.equal(g([warm(45, 12), warm(45, 8), satz()], 2, l), 80);
  });
});

// ---------- Anzahl Sätze ----------
describe('anzahlSaetze', () => {
  const mal = (n) => Array.from({ length: n }, () => fertig(80, 10));

  test('noch nie gemacht: 3', () => {
    assert.equal(r.anzahlSaetze([], BANK), 3);
    assert.equal(r.anzahlSaetze([training(T0, [uebung(KNIE, mal(5))])], BANK), 3);
  });
  for (const n of [1, 2, 5]) {
    test(`beim letzten Mal ${n}: ${n}`, () => {
      assert.equal(r.anzahlSaetze([training(T0, [uebung(BANK, mal(n))])], BANK), n);
    });
  }
  test('das jüngste Training mit dieser Übung zählt', () => {
    const liste = [
      training(T0, [uebung(KNIE, mal(1))]),
      training(T0 - 5 * TAG, [uebung(BANK, mal(2))]),
      training(T0 - TAG, [uebung(BANK, mal(4))]),
    ];
    assert.equal(r.anzahlSaetze(liste, BANK), 4);
  });
  test('ein laufendes Training zählt nicht', () => {
    const jetzt = laufend(T0, [uebung(BANK, mal(5))]);
    assert.equal(r.anzahlSaetze([jetzt], BANK), 3);
    assert.equal(r.anzahlSaetze([jetzt, training(T0 - TAG, [uebung(BANK, mal(2))])], BANK), 2);
  });
});

// ---------- Pause ----------
describe('pausenStand', () => {
  const faelle = [
    ['läuft, 90 Sekunden übrig', 90 * SEK, true, 90],
    ['läuft, 89,5 Sekunden werden 90', 89.5 * SEK, true, 90],
    ['läuft, 1001 Millisekunden werden 2', 1001, true, 2],
    ['läuft, genau 1 Sekunde', 1000, true, 1],
    ['läuft, letzte Millisekunde zeigt noch 1', 1, true, 1],
    ['genau am Ende abgelaufen', 0, false, 0],
    ['eine Millisekunde vorbei', -1, false, 0],
    ['im Hintergrund seit 10 Minuten abgelaufen', -600 * SEK, false, 0],
    ['seit einem Tag abgelaufen', -TAG, false, 0],
  ];
  for (const [name, rest, laeuft, restSek] of faelle) {
    test(name, () => {
      const e = r.pausenStand(T0 + rest, T0);
      assert.equal(e.laeuft, laeuft);
      assert.ok(e.restSek === restSek, `restSek ist ${e.restSek}, erwartet ${restSek}`);
    });
  }

  test('über Mitternacht und Jahreswechsel', () => {
    const vorher = new Date(2026, 11, 31, 23, 59, 30).getTime();
    const ende = new Date(2027, 0, 1, 0, 1, 0).getTime();
    const nachher = new Date(2027, 0, 1, 0, 0, 15).getTime();
    assert.deepEqual({ ...r.pausenStand(ende, vorher) }, { laeuft: true, restSek: 90 });
    assert.deepEqual({ ...r.pausenStand(ende, nachher) }, { laeuft: true, restSek: 45 });
    assert.equal(r.pausenStand(ende, ende + SEK).laeuft, false);
  });
});

// ---------- Letzter Haken, vergessenes Training ----------
const haken = (um, mehr = {}) => fertig(80, 10, { fertigUm: um, ...mehr });

describe('letzterHaken', () => {
  test('ohne Übungen und ohne Haken: null', () => {
    assert.equal(r.letzterHaken(laufend(T0, [])), null);
    assert.equal(r.letzterHaken(laufend(T0, [uebung(BANK, [satz(), satz({ kg: 80, wdh: 8 })])])), null);
  });
  test('der späteste Zeitpunkt über alle Übungen, nicht der letzte in der Liste', () => {
    const t = laufend(T0, [
      uebung(BANK, [haken(T0 + 5 * SEK), haken(T0 + 900 * SEK), haken(T0 + 60 * SEK)]),
      uebung(KNIE, [haken(T0 + 300 * SEK), satz()]),
    ]);
    assert.equal(r.letzterHaken(t), T0 + 900 * SEK);
  });
  test('ein Haken am Aufwärmsatz zählt auch', () => {
    const t = laufend(T0, [uebung(BANK, [haken(T0 + SEK), haken(T0 + 9 * SEK, { art: 'aufwaermen' })])]);
    assert.equal(r.letzterHaken(t), T0 + 9 * SEK);
  });
  test('ein zurückgenommener Haken zählt nicht', () => {
    const t = laufend(T0, [uebung(BANK, [haken(T0 + SEK), haken(T0 + 9 * SEK, { fertig: false })])]);
    assert.equal(r.letzterHaken(t), T0 + SEK);
  });
});

describe('istVergessen', () => {
  const grenzen = [
    ['knapp unter vier Stunden', 4 * STD - 1, false],
    ['genau vier Stunden', 4 * STD, false],
    ['knapp über vier Stunden', 4 * STD + 1, true],
  ];
  for (const [name, abstand, erwartet] of grenzen) {
    test(`${name} seit dem letzten Haken: ${erwartet}`, () => {
      const t = laufend(T0 - 3 * STD, [uebung(BANK, [haken(T0 - STD), haken(T0), satz()])]);
      assert.equal(r.istVergessen(t, T0 + abstand), erwartet);
    });
    test(`${name} seit dem Start, ohne Haken: ${erwartet}`, () => {
      assert.equal(r.istVergessen(laufend(T0, [uebung(BANK, [satz()])]), T0 + abstand), erwartet);
      assert.equal(r.istVergessen(laufend(T0, []), T0 + abstand), erwartet);
    });
  }
  test('langes Training mit frischem Haken ist nicht vergessen', () => {
    const t = laufend(T0 - 6 * STD, [uebung(BANK, [haken(T0 - 5 * STD), haken(T0 - 60 * SEK)])]);
    assert.equal(r.istVergessen(t, T0), false);
  });
});

// ---------- Reine Funktionen ----------
describe('Eingabedaten bleiben unverändert', () => {
  const beispiel = () => [
    training(T0 - 7 * TAG, [uebung(BANK, [warm(40, 12), fertig(70, 10)])]),
    training(T0 - TAG, [uebung(KNIE, [fertig(100, 5)]), uebung(BANK, [warm(40, 12), fertig(80, 10), satz(), fertig(82.5, 8)])]),
    laufend(T0, [uebung(BANK, [warm(45, 12), fertig(85, 10), satz()])]),
    training(T0 - 3 * TAG, [uebung(BANK, [fertig(75, 10)])]),
  ];
  function unveraendert(daten, tun) {
    const vorher = structuredClone(daten);
    tun();
    assert.deepEqual(daten, vorher);
  }

  test('letztesMal', () => {
    const d = beispiel(); unveraendert(d, () => r.letztesMal(d, BANK));
  });
  test('anzahlSaetze', () => {
    const d = beispiel(); unveraendert(d, () => r.anzahlSaetze(d, BANK));
  });
  test('vorschlag', () => {
    const d = { saetze: beispiel()[2].uebungen[0].saetze, l: letztes([fertig(80, 10), fertig(82.5, 8)], [warm(40, 12)]) };
    unveraendert(d, () => {
      for (const feld of ['kg', 'wdh', 'sek']) {
        d.saetze.forEach((_, i) => r.vorschlag(d.saetze, i, feld, d.l));
      }
    });
  });
  test('letzterHaken und istVergessen', () => {
    const d = beispiel()[2]; unveraendert(d, () => { r.letzterHaken(d); r.istVergessen(d, T0 + 5 * STD); });
  });
});
