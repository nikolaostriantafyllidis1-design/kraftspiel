import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { dateien, istAktuell, schreiben, sollInhalt } from '../werkzeug/fassung.mjs';

const APP = join(import.meta.dirname, '..');

test('sw.js passt zu den Dateien der App', () => {
  assert.ok(istAktuell(APP), 'sw.js ist veraltet. Bitte ausführen: ../Heller/node/node.exe werkzeug/fassung.mjs');
});

// Ab hier: Prüft das Werkzeug selbst an einer kleinen Wegwerf-App.
function wegwerfApp(t) {
  const wurzel = mkdtempSync(join(tmpdir(), 'fassung-'));
  t.after(() => rmSync(wurzel, { recursive: true, force: true }));
  const lege = (pfad, inhalt) => {
    mkdirSync(dirname(join(wurzel, pfad)), { recursive: true });
    writeFileSync(join(wurzel, pfad), inhalt);
  };
  lege('sw.js', readFileSync(join(APP, 'sw.js')));
  lege('index.html', '<p>eins</p>\n<p>zwei</p>\n');
  lege('js/app.js', 'let a = 1;\nlet b = 2;\n');
  lege('js/ansichten/mehr.js', 'let c = 3;\n');
  lege('symbole/bild.png', Buffer.from([1, 13, 10, 2, 200]));
  lege('STAND.md', 'nicht Teil der App');
  lege('test/x.test.mjs', '');
  lege('.git/config', '');
  schreiben(wurzel);
  return { wurzel, lege, fassung: () => sollInhalt(wurzel).fassung };
}

test('nach dem Schreiben ist alles aktuell, ein zweites Mal ändert nichts', (t) => {
  const { wurzel } = wegwerfApp(t);
  assert.ok(istAktuell(wurzel));
  const vorher = readFileSync(join(wurzel, 'sw.js'));
  schreiben(wurzel);
  assert.deepEqual(readFileSync(join(wurzel, 'sw.js')), vorher);
});

test('Liste: nur App-Dateien, Pfade mit „/“, sortiert', (t) => {
  const { wurzel } = wegwerfApp(t);
  assert.deepEqual(dateien(wurzel), ['index.html', 'js/ansichten/mehr.js', 'js/app.js', 'symbole/bild.png']);
});

for (const [was, aendern] of [
  ['Text geändert', ({ lege }) => lege('js/app.js', 'let a = 9;\n')],
  ['Bild geändert', ({ lege }) => lege('symbole/bild.png', Buffer.from([1, 10, 2, 200]))],
  ['Datei dazu', ({ lege }) => lege('css/app.css', '')],
  ['Datei weg', ({ wurzel }) => rmSync(join(wurzel, 'js/ansichten/mehr.js'))],
  ['sw.js selbst geändert', ({ wurzel, lege }) => lege('sw.js', `${readFileSync(join(wurzel, 'sw.js'), 'utf8')}// neu\n`)],
]) {
  test(`schlägt an: ${was}`, (t) => {
    const app = wegwerfApp(t);
    const vorher = app.fassung();
    aendern(app);
    assert.equal(istAktuell(app.wurzel), false);
    assert.notEqual(app.fassung(), vorher);
  });
}

test('Zeilenenden ändern nichts, auch nicht in sw.js', (t) => {
  const app = wegwerfApp(t);
  const vorher = app.fassung();
  for (const pfad of ['index.html', 'js/app.js', 'sw.js']) {
    app.lege(pfad, readFileSync(join(app.wurzel, pfad), 'utf8').replaceAll('\n', '\r\n'));
  }
  assert.ok(istAktuell(app.wurzel));
  assert.equal(app.fassung(), vorher);
});

test('meldet unbekannte Dateiarten und ungünstige Namen', (t) => {
  const { wurzel, lege } = wegwerfApp(t);
  lege('js/daten.xyz', '');
  assert.throws(() => dateien(wurzel), /Unbekannte Dateiart: js\/daten\.xyz/);
  rmSync(join(wurzel, 'js/daten.xyz'));
  lege('js/_hilfe.js', '');
  assert.throws(() => dateien(wurzel), /Dateiname nicht erlaubt/);
});
