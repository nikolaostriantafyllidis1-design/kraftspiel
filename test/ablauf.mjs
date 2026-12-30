// Prüft die App in Edge an einer Kopie, in einem Unterordner einer Adresse wie später online.
//   ../Heller/node/node.exe test/ablauf.mjs [Ordner für Bilder]
// Ohne Angabe läuft alles. Mit TEIL=training, TEIL=workouts und TEIL=geruest laufen drei Teile gleichzeitig.
// NUR="Pause|Beenden" führt nur Schritte aus, deren Name passt.
// Der Server hört nur auf 127.0.0.1, auf einem freien Port, und endet mit der Prüfung.
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { dateien, schreiben } from '../werkzeug/fassung.mjs';

const APP = join(import.meta.dirname, '..');
const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT ?? join(APP, '../Heller/heller-website/node_modules/playwright'));

const kopie = mkdtempSync(join(tmpdir(), 'ablauf-'));
const profil = mkdtempSync(join(tmpdir(), 'profil-'));
for (const pfad of [...dateien(APP), 'sw.js']) cpSync(join(APP, pfad), join(kopie, pfad));

const ARTEN = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
const UNTERORDNER = '/ein/unterordner/';
const gesperrt = new Set();
const anfragen = [];
let server;
let port = 0;

async function serverAn() {
  if (server?.listening) return;
  server = createServer((anfrage, antwort) => {
    const pfad = new URL(anfrage.url, 'http://x').pathname;
    anfragen.push(pfad);
    const innen = pfad.startsWith(UNTERORDNER) ? pfad.slice(UNTERORDNER.length) || 'index.html' : null;
    const datei = innen && !innen.includes('..') ? join(kopie, innen) : null;
    if (!datei || gesperrt.has(innen) || !existsSync(datei) || !statSync(datei).isFile()) return antwort.writeHead(404).end();
    // Wie bei GitHub Pages: Der Browser darf Dateien zehn Minuten lang behalten.
    antwort.writeHead(200, { 'Content-Type': ARTEN[extname(datei)], 'Cache-Control': 'max-age=600' });
    antwort.end(readFileSync(datei));
  });
  await new Promise((fertig, fehler) => server.once('error', fehler).listen(port, '127.0.0.1', fertig));
  port = server.address().port;
}
async function serverAus() {
  const zu = new Promise((fertig) => server.close(fertig));
  server.closeAllConnections();
  await zu;
}

function ersetze(text, alt, neu) {
  assert.equal(text.split(alt).length, 2, `In der App nicht genau einmal gefunden: ${alt}`);
  return text.replace(alt, () => neu);
}
function neueFassung(stand) {
  for (const pfad of ['index.html', 'js/app.js']) {
    const inhalt = readFileSync(join(APP, pfad), 'utf8');
    writeFileSync(join(kopie, pfad), pfad === 'index.html'
      ? ersetze(inhalt, 'id="titel-training">Training<', `id="titel-training">Stand ${stand}<`)
      : `${ersetze(inhalt, 'fassungMelden({', 'window.probeMeldung = fassungMelden({')}\ndocument.body.dataset.skript = '${stand}';\n`);
  }
  return schreiben(kopie).fassung;
}

const konsole = [];
let browser;
async function browserAn() {
  browser = await chromium.launchPersistentContext(profil, { channel: 'msedge', headless: true, viewport: { width: 375, height: 700 } });
  browser.setDefaultTimeout(10000);
  browser.on('page', (seite) => {
    // Die Download-Leiste von Edge meldet Eigenes, das hat mit der App nichts zu tun.
    seite.on('console', (m) => ['error', 'warning'].includes(m.type()) && !m.text().startsWith('The resource edge://') && konsole.push(m.text()));
    seite.on('pageerror', (f) => konsole.push(String(f)));
  });
}
const oeffne = async (zusatz = '') => {
  const seite = await browser.newPage();
  await seite.goto(`http://127.0.0.1:${port}${UNTERORDNER}${zusatz}`);
  return seite;
};
// Text der Seite und Kennung des Skripts zusammen: So fällt auf, wenn sich Fassungen mischen.
const stand = async (seite) => `${await seite.textContent('#titel-training')}/${await seite.evaluate(() => document.body.dataset.skript)}`;
const meldung = (seite) => seite.textContent('#meldung');
const speicher = (seite) => seite.evaluate(() => caches.keys());
const markiere = (seite) => seite.evaluate(() => { window.nichtNeuGeladen = true; });
const unberuehrt = (seite) => seite.evaluate(() => window.nichtNeuGeladen === true);
const suche = (seite) => seite.evaluate(async () => {
  const r = await navigator.serviceWorker.getRegistration();
  await r.update().catch(() => {});
  const neue = r.installing;
  if (neue) await new Promise((f) => neue.addEventListener('statechange', () => neue.state !== 'installing' && f()));
  await new Promise((f) => setTimeout(f, 200));
});
// Beginnt ein echtes Training oder verwirft das laufende, im Speicher der App selbst.
const PROBE = { id: 'probe', name: '', planId: null, start: 1, ende: null, status: 'laeuft', notiz: '', uebungen: [] };
const wechsel = (seite) => seite.evaluate(async (probe) => {
  const { speicher } = await import(new URL('js/speicher.js', document.baseURI));
  if (await speicher.leseLaufendes()) await speicher.verwerfeLaufendes(probe.id);
  else await speicher.starteTraining(probe);
  return window.probeMeldung.auffrischen();
}, PROBE);
const warteAufMeldung = (seite) => seite.waitForSelector('#meldung button', { timeout: 5000 });

const BILDER = process.argv[2];
let fehlgeschlagen = 0;
let teil = 'immer'; // wozu die folgenden Schritte gehören
async function schritt(name, tun) {
  if (process.env.TEIL && teil !== 'immer' && teil !== process.env.TEIL) return;
  if (process.env.NUR && teil !== 'immer' && !new RegExp(process.env.NUR).test(name)) return;
  try {
    await tun();
    console.log(`geht        ${name}`);
  } catch (fehler) {
    fehlgeschlagen++;
    console.log(`geht nicht  ${name}\n${fehler.message}`);
  }
}

const FREMD = ['anderes-projekt-v1', 'fitness-app|/ein/|abc', 'fitness-app|/ein/unterordner/tiefer/|abc'];
const eigener = (fassung) => `fitness-app|${UNTERORDNER}|${fassung}`;

try {
  let fassung = neueFassung(1);
  await serverAn();
  await browserAn();
  let seite;

  await schritt('Erster Besuch: eingerichtet, keine Meldung', async () => {
    seite = await oeffne();
    await seite.evaluate(() => navigator.serviceWorker.ready);
    await seite.evaluate(async (namen) => {
      for (const name of namen) await (await caches.open(name)).put('/fremd', new Response('fremd'));
    }, FREMD);
    await seite.waitForTimeout(300);
    assert.equal(await stand(seite), 'Stand 1/1');
    assert.equal(await meldung(seite), '');
    assert.deepEqual((await speicher(seite)).sort(), [...FREMD, eigener(fassung)].sort());
  });

  await schritt('Zweites Fenster: Hinweis, speichert nichts, übernimmt nach dem Schließen des ersten', async () => {
    const zweite = await oeffne();
    const starte = () => zweite.evaluate(async (probe) => {
      const { speicher } = await import(new URL('js/speicher.js', document.baseURI));
      return speicher.starteTraining(probe).then(() => 'ok', (fehler) => fehler.code);
    }, PROBE);
    await zweite.waitForFunction(() => /anderen Fenster/.test(document.querySelector('#fenster').textContent), null, { timeout: 5000 });
    assert.equal(await seite.textContent('#fenster'), '');
    assert.equal(await starte(), 'anderes-fenster');
    const wartet = (s) => s.waitForSelector('#fenster button', { timeout: 5000 });
    const arbeitet = (s) => s.waitForSelector('#fenster:empty', { state: 'attached', timeout: 5000 });
    if (BILDER) await zweite.screenshot({ path: join(BILDER, 'zweites-fenster.png') });
    assert.ok((await zweite.locator('#fenster button').boundingBox()).height >= 48);
    await zweite.click('#fenster button');
    await Promise.all([arbeitet(zweite), wartet(seite)]);
    assert.equal(await zweite.evaluate(() => document.activeElement.id), 'titel-training');
    await seite.click('#fenster button');
    await Promise.all([arbeitet(seite), wartet(zweite)]);
    assert.equal(await starte(), 'anderes-fenster');
    await seite.close();
    await zweite.waitForFunction(() => document.querySelector('#fenster').textContent === '', null, { timeout: 5000 });
    assert.equal(await starte(), 'ok');
    seite = zweite;
  });
  await schritt('Neu geladen: Das laufende Training ist noch da', async () => {
    await seite.reload();
    const laufendes = await seite.evaluate(async () => (await import(new URL('js/speicher.js', document.baseURI))).speicher.leseLaufendes());
    assert.deepEqual(laufendes, PROBE);
    await seite.waitForFunction(() => document.querySelector('#dauer').textContent !== 'Wird geprüft …', null, { timeout: 5000 });
    await wechsel(seite);
  });

  teil = 'geruest';
  await schritt('Übungen: Suche, Filter, eigene Übung sofort da, Name bleibt Text, Zurück führt nicht ins Formular', async () => {
    const treffer = () => seite.locator('#treffer b').allTextContents();
    await seite.click('nav >> text=Mehr');
    await seite.click('#mehr >> text=Übungen');
    assert.equal(await seite.textContent('nav [aria-current]'), 'Mehr');
    const alle = (await treffer()).length;
    await seite.fill('#suchtext', 'bank');
    assert.equal((await treffer())[0], 'Bankdrücken');
    await seite.click('#muskelwahl >> text=Bauch');
    assert.deepEqual(await treffer(), []);
    assert.match(await seite.textContent('#trefferzahl'), /„Bauch“.*„Alle“/);
    await seite.click('#muskelwahl >> text=Alle');

    const boese = '<img src=x onerror=alert(1)>';
    await seite.fill('#suchtext', boese);
    await seite.click('#neu-oeffnen');
    await seite.waitForSelector('#uebung-neu:not([hidden])');
    assert.equal(await seite.inputValue('#neu-name'), boese);
    assert.equal(await seite.evaluate(() => document.activeElement.id), 'titel-neu');
    await seite.click('#neu button');
    assert.match(await seite.textContent('#neu-fehler'), /Muskel/);
    await seite.selectOption('#neu-muskel', 'brust');
    await seite.fill('#neu-name', ' bankDRÜCKEN ');
    await seite.click('#neu button');
    assert.equal(await seite.textContent('#neu-fehler'), '„Bankdrücken“ gibt es schon.');
    await seite.fill('#neu-name', boese);
    await seite.click('#neu button');
    await seite.waitForSelector('#uebungen:not([hidden])', { timeout: 5000 });
    assert.deepEqual(await treffer(), [boese]);
    assert.equal(await seite.evaluate(() => document.activeElement.id), 'titel-uebungen');
    assert.equal(await seite.locator('#treffer img').count(), 0);
    await seite.goBack();
    assert.equal(await seite.isVisible('#titel-uebungen'), true);

    await seite.reload();
    await seite.waitForFunction((n) => document.querySelectorAll('#treffer li').length === n, alle + 1, { timeout: 5000 });
    await seite.click('nav >> text=Training');
  });

  await schritt('Eigene Übung umbenennen: nur eigene änderbar, gleiche Namen abgelehnt, bleibt nach Neuladen', async () => {
    await seite.click('nav >> text=Mehr');
    await seite.click('#mehr >> text=Übungen');
    await seite.fill('#suchtext', 'kniebeuge langhantel');
    await seite.click('#treffer a');
    await seite.waitForSelector('#uebung:not([hidden]) .wirkung');
    assert.equal(await seite.locator('#uebung-aendern').count(), 0);
    await seite.click('#uebung .zurueck');
    await seite.fill('#suchtext', 'img');
    await seite.click('#treffer a');
    await seite.click('#uebung-aendern');
    assert.equal(await seite.inputValue('#neuer-name'), '<img src=x onerror=alert(1)>');
    assert.equal(await seite.textContent('nav [aria-current]'), 'Mehr');
    if (BILDER) await seite.screenshot({ path: join(BILDER, 'umbenennen.png') });
    for (const [name, grund] of [['  ', /Namen/], ['bankdrücken', /„Bankdrücken“ gibt es schon/]]) {
      await seite.fill('#neuer-name', name);
      await seite.click('#umbenennen .haupt');
      assert.match(await seite.textContent('#name-fehler'), grund);
    }
    await seite.fill('#neuer-name', ' Rudern am Turm ');
    await seite.click('#umbenennen .haupt');
    await seite.waitForSelector('#uebungen:not([hidden])', { timeout: 5000 });
    assert.deepEqual(await seite.locator('#treffer b').allTextContents(), ['Rudern am Turm']);
    if (BILDER) await seite.screenshot({ path: join(BILDER, 'eigene.png') });
    // Dieselbe Übung darf ihren Namen behalten.
    await seite.click('#treffer a');
    await seite.click('#uebung-aendern');
    await seite.click('#umbenennen .haupt');
    await seite.waitForSelector('#uebungen:not([hidden])', { timeout: 5000 });
    await seite.click('#treffer a');
    await seite.click('#uebung-aendern');
    await seite.reload();
    await seite.waitForSelector('#uebungen:not([hidden])', { timeout: 5000 });
    await seite.fill('#suchtext', 'Turm');
    await seite.waitForSelector('#treffer a', { timeout: 5000 });
    assert.equal(await seite.textContent('#treffer a b'), 'Rudern am Turm');
    await seite.click('nav >> text=Training');
  });

  await schritt('Eigene Übung ausblenden: weg aus der Liste, rückgängig, neu angelegt ist sie dieselbe', async () => {
    const namen = () => seite.locator('#treffer b').allTextContents();
    const kennungen = () => seite.evaluate(async () => (await (await import(new URL('js/speicher.js', document.baseURI))).speicher.leseUebungen()).map((u) => [u.id, u.archiviert]));
    const blendeAus = async () => {
      await seite.click('#treffer a');
      await seite.click('#uebung-aendern');
      await seite.click('#ausblenden');
      await seite.waitForSelector('#uebungen:not([hidden])', { timeout: 5000 });
    };
    await seite.click('nav >> text=Mehr');
    await seite.click('#mehr >> text=Übungen');
    await seite.fill('#suchtext', 'Rudern am Turm');
    const vorher = await kennungen();
    await seite.click('#treffer a');
    await seite.click('#uebung-aendern');
    if (BILDER) await seite.screenshot({ path: join(BILDER, 'aendern.png') });
    await seite.goBack();
    await seite.goBack();
    await seite.waitForSelector('#uebungen:not([hidden])', { timeout: 5000 });
    await blendeAus();
    assert.deepEqual(await namen(), []);
    assert.match(await seite.textContent('#ausgeblendet'), /„Rudern am Turm“ ist ausgeblendet/);
    if (BILDER) await seite.screenshot({ path: join(BILDER, 'ausgeblendet.png') });
    await seite.click('#ausgeblendet button');
    await seite.waitForSelector('#treffer a', { timeout: 5000 });
    assert.deepEqual(await kennungen(), vorher);
    assert.equal(await seite.evaluate(() => document.activeElement.id), 'titel-uebungen');

    await blendeAus();
    await seite.reload();
    await seite.waitForTimeout(300);
    await seite.fill('#suchtext', 'Rudern am Turm');
    assert.equal(await seite.locator('#treffer a').count(), 0);
    await seite.click('#neu-oeffnen');
    await seite.selectOption('#neu-muskel', 'brust');
    await seite.click('#neu button');
    await seite.waitForSelector('#uebungen:not([hidden])', { timeout: 5000 });
    assert.deepEqual(await namen(), ['Rudern am Turm']);
    assert.deepEqual(await kennungen(), vorher);
    await seite.click('nav >> text=Training');
  });

  await schritt('Speicher gesperrt: Meldung schon auf der Startseite, sie bleibt beim Suchen stehen', async () => {
    const s = await browser.newPage();
    await s.addInitScript(() => { IDBFactory.prototype.open = () => { throw new DOMException('', 'SecurityError'); }; });
    await s.goto(`http://127.0.0.1:${port}${UNTERORDNER}`);
    await s.waitForFunction(() => document.querySelector('#speicherfehler').textContent, null, { timeout: 5000 });
    const text = await s.textContent('#speicherfehler');
    await s.click('nav >> text=Mehr');
    await s.click('#mehr >> text=Übungen');
    await s.fill('#suchtext', 'bank');
    assert.equal(await s.isVisible('#speicherfehler'), true);
    assert.equal(await s.textContent('#speicherfehler'), text);
    assert.equal(await s.textContent('#treffer b'), 'Bankdrücken');
    await s.close();
  });

  const masse = (s) => s.evaluate(() => {
    const flaechen = [...document.querySelectorAll('a, button, input, select, textarea')].map((x) => x.getBoundingClientRect()).filter((r) => r.width);
    return { quer: document.documentElement.scrollWidth - innerWidth, tipp: Math.min(...flaechen.flatMap((r) => [r.width, r.height])) };
  });
  await schritt('Vier Reiter: Wechsel, Zurück, Neuladen, je nur ein Bereich', async () => {
    const s = await oeffne();
    const sichtbar = async () => {
      // Der Wechsel folgt kurz nach dem Tipp. Erst messen, wenn Adresse und Bereich zusammenpassen.
      await s.waitForFunction(() => document.querySelector('main > section:not([hidden])').id === (location.hash.slice(1) || 'training'));
      return s.evaluate(() => [...document.querySelectorAll('section')].filter((x) => x.checkVisibility()).map((x) => x.id).join() + '|' + document.querySelector('nav [aria-current]').textContent);
    };
    assert.equal(await sichtbar(), 'training|Training');
    await s.click('nav >> text=Verlauf');
    assert.equal(await sichtbar(), 'verlauf|Verlauf');
    await s.click('nav >> text=Fortschritt');
    assert.equal(await sichtbar(), 'fortschritt|Fortschritt');
    await s.goBack();
    assert.equal(await sichtbar(), 'verlauf|Verlauf');
    await s.click('nav >> text=Mehr');
    assert.equal(await sichtbar(), 'mehr|Mehr');
    assert.match(await s.textContent('#offline'), /^Bereit/);
    await s.reload();
    assert.equal(await sichtbar(), 'mehr|Mehr');
    await s.goBack();
    assert.equal(await sichtbar(), 'verlauf|Verlauf');
    await s.close();
  });
  await schritt('320 bis 430 px und Laptop: kein seitliches Scrollen, Tippflächen ab 48 px', async () => {
    const s = await oeffne();
    for (const [breite, hoehe] of [[320, 568], [375, 667], [390, 844], [430, 932], [1280, 800]]) {
      await s.setViewportSize({ width: breite, height: hoehe });
      for (const ziel of ['#training', '#verlauf', '#fortschritt', '#mehr', '#uebungen', '#uebung-neu', '#uebung-name', '#uebung/ueberkopf-trizepsdruecken-kurzhantel', 'testseite.html']) {
        await s.goto(`http://127.0.0.1:${port}${UNTERORDNER}${ziel}`);
        if (ziel.endsWith('html')) await s.waitForSelector('html[data-bereit]');
        const m = await masse(s);
        assert.ok(m.quer <= 0 && m.tipp >= 48, `${breite} ${ziel} ${JSON.stringify(m)}`);
        if (BILDER) await s.screenshot({ path: join(BILDER, `${breite}-${ziel.replace(/\W|html/g, '')}.png`) });
      }
    }
    await s.close();
  });

  teil = 'training';
  // --- Training: Sätze eintragen ---------------------------------------------
  const laufendes = () => seite.evaluate(async () => (await import(new URL('js/speicher.js', document.baseURI))).speicher.leseLaufendes());
  // Gespeichert wird sofort, aber nicht im selben Augenblick.
  const BANKID = 'bankdruecken-langhantel';
  const beginneAufTraining = async () => { await seite.click('nav >> text=Training'); await beginne(); };
  const wartetBis = async (tun) => { for (let i = 0; i < 40; i++) { if (await tun()) return; await seite.waitForTimeout(50); } throw new Error(`Kam nicht: ${tun}`); };
  const satz = async (u, i) => (await laufendes()).uebungen[u].saetze[i];
  const zahl = (name) => seite.locator(`[data-feld="${name}"] input`);
  const grau = (name) => zahl(name).getAttribute('placeholder');
  const kachel = (i) => seite.locator('.kacheln button').nth(i);
  const haupt = () => seite.locator('.lauf .haupt');
  const istDa = (id) => seite.waitForSelector(`#${id}:not([hidden])`);
  const hake = async (mal = 1) => { for (; mal > 0; mal--) { await haupt().click(); await seite.waitForTimeout(550); } };
  const bild = (name) => BILDER && seite.screenshot({ path: join(BILDER, `${name}.png`) });
  const beginne = async () => { await seite.click('#training-starten'); await seite.waitForSelector('.lauf'); };
  const nimm = async (id, suchwort) => {
    await seite.locator('.lauf button').filter({ hasText: 'Übung hinzufügen', visible: true }).click();
    await istDa('uebungen');
    if (suchwort) await seite.fill('#suchtext', suchwort);
    await seite.click(`#treffer [data-id="${id}"]`);
    await istDa('training');
  };
  const fertige = () => seite.evaluate(async () => (await import(new URL('js/speicher.js', document.baseURI))).speicher.leseFertige());
  // Speichern und Verwerfen reagieren in der ersten halben Sekunde nicht, gegen Doppeltipps.
  const zumBeenden = async () => { await seite.click('.lauf >> text=Beenden'); await istDa('beenden'); await seite.waitForTimeout(550); };
  const beende = async () => {
    await zumBeenden();
    await seite.click('#beenden-speichern');
    await seite.waitForSelector('#training:not([hidden]) #kein-training:not([hidden])');
    await seite.waitForTimeout(550);
  };
  // Verwirft das laufende, löscht die fertigen Trainings und die eigenen Workouts, damit jeder Schritt leer beginnt.
  const raeumeAuf = async () => {
    await seite.evaluate(async () => {
      const { speicher } = await import(new URL('js/speicher.js', document.baseURI));
      const t = await speicher.leseLaufendes();
      if (t) await speicher.verwerfeLaufendes(t.id);
      for (const f of await speicher.leseFertige()) await speicher.loescheFertiges(f.id);
      await speicher.loeschePlaene((await speicher.lesePlaene()).map((p) => p.id));
      await speicher.setzeEinstellungen({ workoutFolge: [] });
    });
    await seite.goto(`http://127.0.0.1:${port}${UNTERORDNER}`);
    await seite.reload();
    await seite.waitForSelector('#kein-training:not([hidden])');
  };

  await schritt('Training: drei Übungen mit je drei Sätzen, alle drei Arten, Neuladen mittendrin', async () => {
    await raeumeAuf();
    await bild('t1-start');
    await beginne();
    assert.equal(await seite.evaluate(() => document.activeElement.textContent), 'Übung hinzufügen');
    await bild('t2-leer');
    await seite.click('.lauf .haupt');
    await istDa('uebungen');
    assert.equal(await seite.textContent('nav [aria-current]'), 'Training');
    await bild('t3-auswahl');
    await seite.goBack();
    await istDa('training');

    await nimm('schulterdruecken-kurzhantel', 'schulterdrücken');
    assert.equal((await laufendes()).uebungen[0].saetze.length, 3);
    assert.match(await seite.textContent('[data-feld="kg"] span'), /eine Hantel/);
    await zahl('kg').fill('22,5');
    await zahl('wdh').fill('10');
    await hake();
    assert.equal(await grau('kg'), '22,5');
    await zahl('kg').pressSequentially('25');
    const vorher = await laufendes();
    await seite.reload();
    await seite.waitForSelector('.lauf');
    assert.deepEqual(await laufendes(), vorher);
    assert.equal(await zahl('kg').inputValue(), '25');
    assert.equal(await kachel(1).getAttribute('aria-current'), 'true');
    await bild('t4-satz2');
    await hake(2);

    await nimm('klimmzuege-obergriff', 'klimmzüge');
    assert.equal(await seite.textContent('.lauf .alt'), 'Letztes Mal –');
    await zahl('wdh').fill('8');
    await bild('t5-klimmzuege');
    await hake(3);
    await nimm('unterarmstuetz', 'unterarm');
    assert.equal(await seite.isVisible('.lauf .ohne'), false);
    await zahl('sek').fill('45');
    await bild('t6-zeit');
    await hake(3);
    const werte = (await laufendes()).uebungen.map((u) => u.saetze.map((x) => [x.kg, x.wdh, x.sek, x.fertig]));
    assert.deepEqual(werte, [
      [[22.5, 10, null, true], [25, 10, null, true], [25, 10, null, true]],
      Array(3).fill([null, 8, null, true]), Array(3).fill([null, null, 45, true])]);
    assert.equal(await seite.textContent('.lauf .status'), 'Alle Sätze sind fertig.');
    await bild('t7-alles-fertig');
    // Dieselbe Übung ein zweites Mal gewählt: springt zur vorhandenen.
    await nimm('schulterdruecken-kurzhantel', 'schulterdrücken');
    assert.equal((await laufendes()).uebungen.length, 3);
    assert.equal(await seite.textContent('.lauf h2'), 'Schulterdrücken mit Kurzhanteln');
  });

  await schritt('Training: letztes Mal, Aufwärmsatz wieder vorbereitet, heutiges Gewicht, „Ohne Zusatzgewicht“', async () => {
    await raeumeAuf();
    await beginne();
    await nimm('bankdruecken-langhantel', 'bank');
    await seite.click('.lauf .art');
    await zahl('kg').fill('40'); await zahl('wdh').fill('10'); await hake();
    await zahl('kg').fill('80'); await zahl('wdh').fill('8'); await hake(2);
    await nimm('klimmzuege-obergriff', 'klimmzüge');
    await zahl('kg').fill('5'); await zahl('wdh').fill('6'); await hake(3);
    await beende();

    await beginne();
    await nimm('bankdruecken-langhantel');
    assert.deepEqual((await laufendes()).uebungen[0].saetze.map((x) => x.art), ['aufwaermen', 'normal', 'normal']);
    assert.equal(await seite.textContent('.lauf .alt'), 'Letztes Mal 40 × 10');
    await hake();
    await zahl('kg').fill('82.5'); await hake();
    assert.deepEqual([await grau('kg'), await grau('wdh')], ['82,5', '8']);
    assert.equal(await seite.textContent('.lauf .alt'), 'Letztes Mal 80 × 8');
    await bild('t8-letztes-mal');
    await hake();
    await nimm('klimmzuege-obergriff');
    assert.equal(await grau('kg'), '5');
    await seite.click('.lauf .ohne');
    assert.equal(await seite.isDisabled('.lauf .ohne'), true);
    await bild('t9-ohne');
    await hake(3);
    assert.deepEqual((await laufendes()).uebungen[1].saetze.map((x) => [x.kg, x.wdh, x.fertig]), Array(3).fill([0, 6, true]));
    assert.equal(await kachel(0).locator('span').textContent(), '6 Wdh.');
  });

  await schritt('Training: Pflichtfeld, Ungültiges, Doppeltipp, Haken zurück, geleertes Feld', async () => {
    await raeumeAuf();
    await beginne();
    await nimm('bankdruecken-langhantel');
    await haupt().click();
    assert.equal(await seite.locator('.lauf .fehlt').count(), 2);
    assert.equal((await satz(0, 0)).fertig, false);
    await bild('t10-pflichtfeld');
    for (const text of ['abc', '-5', '82,555']) {
      await zahl('kg').fill(text);
      await seite.locator('[data-feld="kg"] button').last().click();
      assert.equal((await satz(0, 0)).kg, null);
      assert.equal(await zahl('kg').inputValue(), text);
    }
    await zahl('kg').fill('80'); await zahl('wdh').fill('8');
    await seite.evaluate(() => { const t = document.querySelector('.lauf .haupt'); t.click(); t.click(); });
    assert.deepEqual((await laufendes()).uebungen[0].saetze.map((x) => x.fertig), [true, false, false]);
    await seite.evaluate(() => { const t = document.querySelectorAll('.kacheln button')[2]; t.click(); t.click(); });
    assert.equal((await satz(0, 2)).art, 'normal');
    await seite.waitForTimeout(550);

    await kachel(0).click();
    const { fertigUm } = await satz(0, 0);
    await zahl('kg').fill('');
    assert.equal((await satz(0, 0)).fertig, false);
    await zahl('kg').pressSequentially('82,5');
    assert.deepEqual([(await satz(0, 0)).fertig, (await satz(0, 0)).fertigUm, (await satz(0, 0)).kg], [true, fertigUm, 82.5]);
    await hake();
    assert.deepEqual([(await satz(0, 0)).fertig, (await satz(0, 0)).fertigUm], [false, null]);
  });

  await schritt('Training: eigene Übung mittendrin angelegt ist gleich dabei, Name bleibt Text', async () => {
    const name = '<img src=x onerror=alert(2)>';
    await seite.click('.lauf .hinzu');
    await istDa('uebungen');
    await seite.fill('#suchtext', name);
    await seite.click('#neu-oeffnen');
    await istDa('uebung-neu');
    assert.equal(await seite.textContent('nav [aria-current]'), 'Training');
    await seite.selectOption('#neu-muskel', 'brust');
    await seite.click('#neu button');
    await istDa('training');
    assert.equal(await seite.textContent('.lauf h2'), name);
    assert.equal(await seite.locator('.lauf img').count(), 0);
    await seite.reload();
    await seite.waitForSelector('.lauf');
    await seite.click('[aria-label="Nächste Übung"]');
    assert.equal(await seite.textContent('.lauf h2'), name);
    // Unter „Mehr“ ist die Liste wieder zum Ansehen da.
    await seite.click('nav >> text=Mehr');
    await seite.click('#mehr >> text=Übungen');
    assert.equal(await seite.locator('#treffer button').count(), 0);
    assert.equal(await seite.textContent('#titel-uebungen'), 'Übungen');
    await seite.click('nav >> text=Training');
  });

  await schritt('Training: Speichern schlägt fehl, deutliche Meldung, danach wieder gut', async () => {
    const stelle = (kaputt) => seite.evaluate(async (k) => {
      const { speicher } = await import(new URL('js/speicher.js', document.baseURI));
      window.echt ??= speicher.speichereLaufendes;
      speicher.speichereLaufendes = k ? async () => { throw new Error('Der Speicher auf dem Handy ist voll.'); } : window.echt;
    }, kaputt);
    await seite.click('[aria-label="Vorige Übung"]');
    await stelle(true);
    await zahl('kg').fill('50');
    assert.match(await seite.locator('.lauf .stoerung').innerText(), /Nicht gespeichert.*voll/);
    await bild('t11-stoerung');
    await stelle(false);
    await zahl('kg').fill('51');
    await seite.locator('.lauf .stoerung').waitFor({ state: 'hidden' });
    assert.equal((await laufendes()).uebungen[0].saetze.some((x) => x.kg === 51), true);
  });

  await schritt('Training: zweites Fenster trägt nichts ein, „Hier weitermachen“ zeigt den neuesten Stand', async () => {
    const zweite = await oeffne('#uebung-dazu');
    await zweite.waitForSelector('#fenster button');
    await zweite.waitForSelector('#training:not([hidden]) .lauf');
    assert.equal(await zweite.evaluate(() => document.querySelector('#laufendes').inert), true);
    await zahl('kg').fill('52');
    await zweite.click('#fenster button');
    await zweite.waitForFunction(() => !document.querySelector('#laufendes').inert && document.querySelector('[data-feld="kg"] input').value === '52');
    await zweite.close();
    await seite.waitForFunction(() => !document.querySelector('#laufendes').inert);
  });

  // --- Training führen: jeder Weg heraus ---------------------------------------
  const trage = async (kg, wdh) => { await zahl('kg').fill(kg); await zahl('wdh').fill(wdh); };
  // Verschiebt Beginn und Haken des laufenden Trainings um Stunden zurück.
  const altere = (stunden) => seite.evaluate(async (ms) => {
    const { speicher } = await import(new URL('js/speicher.js', document.baseURI));
    const t = await speicher.leseLaufendes();
    t.start -= ms;
    for (const s of t.uebungen.flatMap((u) => u.saetze)) if (s.fertigUm) s.fertigUm -= ms;
    await speicher.speichereLaufendes(t);
    return t;
  }, stunden * 3600000);

  await schritt('Beenden: Name, eingetippter Satz zählt auf Wunsch mit, offene fallen weg, Doppeltipp startet nichts', async () => {
    await raeumeAuf();
    await beginne();
    await nimm('bankdruecken-langhantel');
    await trage('80', '8'); await hake();
    await zahl('wdh').fill('7');
    await kachel(2).click();
    await trage('60', '12');
    await nimm('unterarmstuetz');
    await seite.click('.lauf >> text=Beenden');
    await istDa('beenden');
    // Gleich nach dem Öffnen zählt kein Tipp.
    await seite.evaluate(() => document.querySelector('#beenden-speichern').click());
    assert.equal((await fertige()).length, 0);
    assert.equal(await seite.textContent('#ende-saetze'), '3 Sätze');
    assert.deepEqual(await seite.locator('#nachtrag b').allTextContents(), ['80 × 7', '60 × 12']);
    await seite.locator('#nachtrag input').last().uncheck();
    assert.equal(await seite.textContent('#ende-saetze'), '2 Sätze');
    assert.equal(await seite.innerText('#offene b'), '4 offene Sätze fallen weg');
    assert.match(await seite.textContent('#offene'), /Bankdrücken: 1 Satz.*Unterarmstütz: 3 Sätze, damit die ganze Übung/);
    await seite.fill('#trainingsname', 'Brust <b>');
    await seite.press('#trainingsname', 'Enter');
    assert.equal(await seite.isVisible('#titel-beenden'), true);
    await bild('u1-beenden');
    await wartetBis(async () => (await laufendes()).name === 'Brust <b>');
    await seite.reload();
    await seite.waitForSelector('#beenden:not([hidden]) #nachtrag input');
    assert.equal(await seite.inputValue('#trainingsname'), 'Brust <b>');
    await seite.locator('#nachtrag input').last().uncheck();
    await seite.waitForTimeout(550);
    await seite.click('#beenden-speichern');
    await seite.waitForSelector('#training:not([hidden]) #kein-training:not([hidden])');
    await seite.evaluate(() => document.querySelector('#training-starten').click());
    await seite.waitForTimeout(300);
    assert.equal(await laufendes(), null);
    assert.equal(await seite.textContent('#start-hinweis'), 'Gespeichert: Brust <b>, 2 Sätze in unter 1 Min.');
    await bild('u2-gespeichert');
    const [t, ...rest] = await fertige();
    assert.deepEqual([rest.length, t.name, t.status, t.uebungen.length], [0, 'Brust <b>', 'fertig', 1]);
    assert.deepEqual(t.uebungen[0].saetze.map((s) => [s.kg, s.wdh, s.fertig, s.fertigUm <= t.ende]), [[80, 8, true, true], [80, 7, true, true]]);
    await seite.click('nav >> text=Verlauf');
    await wartetBis(async () => await seite.locator('#verlauf-liste b').allTextContents().then((n) => n.join()) === 'Brust <b>');
    await seite.click('nav >> text=Training');
    await seite.waitForTimeout(550); // Schutz vor dem Doppeltipp abwarten
    // Die Übung steht beim nächsten Mal vorn in der Liste.
    await beginne();
    await seite.click('.lauf .haupt');
    assert.equal(await seite.locator('#treffer b').first().textContent(), 'Bankdrücken');
  });

  await schritt('Beenden: ohne fertigen Satz kein Speichern, halber Satz wird genannt, Speicherfehler lässt alles stehen', async () => {
    await raeumeAuf();
    await beginne();
    await zumBeenden();
    assert.equal(await seite.isVisible('#nichts-fertig'), true);
    await bild('u3-nichts-fertig');
    await seite.click('#beenden-speichern');
    await seite.waitForSelector('#training:not([hidden]) .lauf');
    await nimm('klimmzuege-obergriff');
    await zahl('kg').fill('5');
    await zumBeenden();
    assert.match(await seite.textContent('#unvollstaendig'), /Klimmzüge, Satz 1/);
    assert.equal(await seite.textContent('#beenden-speichern'), 'Weiter trainieren');
    await seite.click('#beenden .zurueck');
    await zahl('wdh').fill('6'); await hake();
    await zumBeenden();
    await seite.evaluate(async () => {
      const { speicher } = await import(new URL('js/speicher.js', document.baseURI));
      speicher.beendeTraining = async () => { throw new Error('Der Speicher auf dem Handy ist voll.'); };
    });
    await seite.click('#beenden-speichern');
    await seite.waitForFunction(() => /voll/.test(document.querySelector('#beenden-fehler').textContent));
    assert.equal(await seite.isEnabled('#beenden-speichern'), true);
    assert.equal((await laufendes()).uebungen[0].saetze[0].fertig, true);
    await seite.reload();
    // Die 0 aus „Ohne Zusatzgewicht“ allein gilt nicht als eingetippt.
    await seite.click('#beenden .zurueck');
    await seite.click('.lauf .ohne');
    await zahl('wdh').fill('5'); await hake();
    await zumBeenden();
    assert.equal(await seite.locator('#nachtrag input').count(), 0);
  });

  await schritt('Verwerfen: erst nach Rückfrage, Behalten ändert nichts, Zurück öffnet danach kein Fenster', async () => {
    await seite.click('#beenden >> text=Training verwerfen');
    await istDa('verwerfen');
    await seite.evaluate(() => document.querySelector('#verwerfen-ja').click());
    await seite.waitForTimeout(550);
    assert.match(await seite.textContent('#verwerfen-text'), /^2 fertige Sätze gehen verloren/);
    await bild('u4-verwerfen');
    const vorher = await laufendes();
    await seite.click('#verwerfen >> text=Behalten');
    await seite.waitForSelector('#training:not([hidden]) .lauf');
    assert.deepEqual(await laufendes(), vorher);
    await zumBeenden();
    await seite.click('#beenden >> text=Training verwerfen');
    await seite.waitForTimeout(550);
    await seite.click('#verwerfen-ja');
    await seite.waitForSelector('#training:not([hidden]) #kein-training:not([hidden])');
    assert.equal(await seite.textContent('#start-hinweis'), 'Training verworfen');
    assert.equal(await laufendes(), null);
    assert.equal((await fertige()).length, 0);
    await seite.goBack();
    await seite.waitForSelector('#training:not([hidden])');
    await seite.waitForTimeout(200);
    assert.equal(await seite.isVisible('#titel-beenden'), false);
  });

  await schritt('Vergessenes Training: Frage, Fortsetzen, Beenden mit dem letzten Haken als Ende', async () => {
    await raeumeAuf();
    await beginne();
    await nimm('bankdruecken-langhantel');
    await altere(3.9);
    await seite.reload();
    await seite.waitForSelector('.lauf');
    assert.equal(await seite.isVisible('#vergessen'), false);
    await altere(10);
    await seite.reload();
    await seite.waitForSelector('#vergessen:not([hidden])');
    assert.match(await seite.textContent('#vergessen-text'), /noch keinen Satz abgehakt/);
    assert.equal(await seite.isVisible('.lauf'), false);
    await seite.click('#fortsetzen');
    await trage('80', '8'); await hake();
    const alt = await altere(24);
    const { fertigUm } = alt.uebungen[0].saetze[0];
    await seite.reload();
    await seite.waitForSelector('#vergessen:not([hidden])');
    assert.match(await seite.textContent('#vergessen-text'), /letzter Haken war gestern um \d\d:\d\d Uhr/);
    await bild('u5-vergessen');
    await seite.click('#vergessen >> text=Training verwerfen');
    await seite.click('#verwerfen >> text=Behalten');
    await seite.click('#vergessen-beenden');
    await istDa('beenden');
    assert.match(await seite.textContent('#ende-wann'), /Ende gestern um/);
    await seite.waitForTimeout(550);
    await seite.click('#beenden-speichern');
    await seite.waitForSelector('#training:not([hidden]) #kein-training:not([hidden])');
    const [t] = await fertige();
    assert.equal(t.ende, fertigUm);
  });

  await schritt('Vergessenes Training: Die App war nur im Hintergrund, die Frage kommt beim Zurückkehren', async () => {
    await raeumeAuf();
    await beginne();
    await nimm('bankdruecken-langhantel');
    await trage('80', '8'); await hake();
    const kehreZurueck = (stunden) => seite.evaluate((ms) => {
      window.echteUhr ??= Date.now;
      Date.now = () => window.echteUhr() + ms;
      document.dispatchEvent(new Event('visibilitychange'));
    }, stunden * 3600000);
    await kehreZurueck(3.9);
    assert.equal(await seite.isVisible('#vergessen'), false);
    await kehreZurueck(4.1);
    assert.equal(await seite.isVisible('#vergessen'), true);
    await seite.click('#fortsetzen');
    assert.equal(await seite.isVisible('.lauf'), true);
    await kehreZurueck(8);
    assert.equal(await seite.isVisible('#vergessen'), false);
    await kehreZurueck(8.2);
    assert.equal(await seite.isVisible('#vergessen'), true);
  });

  await schritt('Ordnen: Sätze und Übungen verschieben, löschen, mehrfach zurückholen, alles gespeichert', async () => {
    await raeumeAuf();
    await beginne();
    await nimm('klimmzuege-obergriff');
    await nimm('unterarmstuetz');
    await nimm('bankdruecken-langhantel');
    await trage('80', '8'); await hake();
    const ids = async () => (await laufendes()).uebungen.map((u) => u.uebungId.split('-')[0]).join();
    const saetze = async () => (await laufendes()).uebungen.find((u) => u.uebungId === 'bankdruecken-langhantel')?.saetze.map((s) => s.id);
    const [a, b, c] = await saetze();
    const tippe = async (name) => { await seite.click(`[aria-label="${name}"]`); await seite.waitForTimeout(50); };
    const loesche = async (name) => { await tippe(`${name} löschen`); await seite.waitForTimeout(550); };
    await seite.click('.lauf >> text=Übersicht');
    await istDa('ordnen');
    assert.equal(await seite.textContent('#ordnen-saetze-titel'), 'Sätze: Bankdrücken');

    await tippe('Bankdrücken nach oben');
    assert.equal(await ids(), 'klimmzuege,bankdruecken,unterarmstuetz');
    assert.equal(await seite.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Bankdrücken nach oben');
    await tippe('Bankdrücken nach oben');
    assert.equal(await seite.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Bankdrücken nach unten');
    await tippe('Satz 1 nach unten');
    assert.deepEqual(await saetze(), [b, a, c]);

    // Doppeltipp: Der zweite trifft die nachgerückte Zeile und zählt nicht.
    await seite.evaluate(() => { for (let i = 0; i < 2; i++) document.querySelector('[aria-label="Satz 1 löschen"]').click(); });
    assert.deepEqual(await saetze(), [a, c]);
    await seite.waitForTimeout(550);
    await loesche('Satz 1');
    await loesche('Satz 1'); // der letzte Satz nimmt die Übung mit
    assert.equal(await ids(), 'klimmzuege,unterarmstuetz');
    await bild('u6-ordnen');
    for (const soll of [[c], [a, c], [b, a, c]]) {
      await seite.click('#ordnen-hinweis button');
      await seite.waitForTimeout(50);
      assert.deepEqual(await saetze(), soll);
    }
    assert.equal(await ids(), 'bankdruecken,klimmzuege,unterarmstuetz');
    assert.equal(await seite.locator('#ordnen-hinweis button').count(), 0);
    assert.equal((await laufendes()).uebungen[0].saetze[1].fertig, true);

    // Alles gelöscht: Das Training läuft weiter, „Rückgängig“ bleibt erreichbar.
    for (const name of ['Bankdrücken', 'Klimmzüge', 'Unterarmstütz']) await loesche(name);
    assert.equal(await seite.isVisible('#ordnen-leer'), true);
    await seite.click('#ordnen .zurueck');
    assert.equal(await haupt().textContent(), 'Übung hinzufügen');
    await seite.click('.lauf >> text=Übersicht');
    await seite.click('#ordnen-hinweis button');
    await seite.click('#ordnen .zurueck');
    await seite.waitForSelector('#training:not([hidden])');
    assert.equal(await seite.textContent('.lauf h2'), 'Unterarmstütz');
    await seite.reload();
    await seite.waitForSelector('.lauf');
    assert.equal(await ids(), 'unterarmstuetz');
  });

  await schritt('Übersicht: zeigt den Stand, ein Tipp springt zum ersten offenen Satz, „Danach“ stimmt', async () => {
    await raeumeAuf();
    await beginne();
    for (const id of ['bankdruecken-langhantel', 'klimmzuege-obergriff', 'unterarmstuetz']) await nimm(id);
    assert.equal(await seite.textContent('.lauf .folgt'), 'Danach: Bankdrücken');
    await seite.click('.lauf >> text=Übersicht'); await istDa('ordnen');
    assert.equal(await seite.textContent('#ordnen-uebungen [aria-current] b'), 'Unterarmstütz');
    await seite.click('#ordnen-uebungen >> text=Bankdrücken'); await istDa('training');
    assert.equal(await seite.textContent('.lauf h2'), 'Bankdrücken');
    assert.equal(await seite.textContent('.lauf .folgt'), 'Danach: Klimmzüge');
    // Der zweite Tipp eines Doppeltipps hakt nichts ab.
    await haupt().click();
    await seite.waitForTimeout(550);
    await trage('80', '8'); await hake();
    await seite.click('.lauf >> text=Übersicht'); await istDa('ordnen');
    assert.equal(await seite.locator('#ordnen-uebungen li').first().locator('span').textContent(), '1 von 3 fertig');
    await bild('s1-uebersicht');
    await seite.click('#ordnen-uebungen >> text=Klimmzüge'); await istDa('training');
    await seite.waitForTimeout(550);
    await seite.click('.lauf >> text=Übersicht'); await istDa('ordnen');
    await seite.click('#ordnen-uebungen >> text=Bankdrücken'); await istDa('training');
    assert.equal(await kachel(1).getAttribute('aria-current'), 'true');
  });

  await schritt('Tauschen: nur heute, fertige Sätze bleiben, ähnliche oben, schon Vorhandenes springt, Zurück tauscht nicht noch einmal', async () => {
    await raeumeAuf();
    await seite.click('[data-workout="push"]');
    await seite.waitForSelector('.lauf');
    await seite.waitForTimeout(550);
    const ids = async () => (await laufendes()).uebungen.map((u) => u.uebungId);
    const vorher = await ids();
    const zumTauschen = async () => {
      await seite.click('.lauf >> text=Übersicht'); await istDa('ordnen');
      await seite.click('#ordnen-tauschen'); await istDa('uebungen');
    };
    await zumTauschen();
    assert.equal(await seite.textContent('#titel-uebungen'), 'Übung tauschen');
    assert.equal(await seite.textContent('nav [aria-current]'), 'Training');
    const oben = () => seite.locator('#treffer ul').first().locator('b').allTextContents();
    const erste = await oben();
    assert.equal(await seite.locator('#treffer h2').first().textContent(), 'Ähnlich wie Bankdrücken');
    assert.ok(erste.includes('Brustpresse') && !erste.includes('Bankdrücken') && !erste.includes('Kurzhantel-Schrägbankdrücken'), erste.join());
    await bild('s2-tauschen');
    await seite.reload();
    await seite.waitForSelector('#treffer h2');
    await wartetBis(async () => (await oben()).join() === erste.join());
    // Über die Seite der Übung geht es ebenso.
    await seite.locator('[aria-label="Brustpresse ansehen"]').first().click(); await istDa('uebung');
    await seite.click('#uebung-nehmen'); await istDa('training');
    assert.equal(await seite.textContent('.lauf h2'), 'Brustpresse');
    assert.equal(await seite.textContent('.lauf .status'), 'Heute statt Bankdrücken.');
    await bild('s3-getauscht');
    assert.deepEqual(await ids(), ['brustpresse-maschine', ...vorher.slice(1)]);
    await seite.goto(`http://127.0.0.1:${port}${UNTERORDNER}#uebung-tauschen/${BANKID}`);
    await istDa('training');
    await wartetBis(() => seite.evaluate(() => location.hash === '#training'));

    await seite.waitForTimeout(550);
    await trage('50', '10'); await hake();
    await zumTauschen();
    await seite.click(`#treffer [data-id="${BANKID}"]`); await istDa('training');
    assert.deepEqual((await laufendes()).uebungen.slice(0, 2).map((u) => [u.uebungId, u.saetze.map((s) => s.fertig)]),
      [['brustpresse-maschine', [true]], [BANKID, [false, false]]]);
    assert.equal(await seite.getAttribute('.pausenuhr', 'data-zustand'), 'laeuft'); // die Pause gehört zu einem Satz, den es noch gibt
    await seite.waitForTimeout(550);
    await zumTauschen();
    await seite.locator('#treffer [data-id="butterfly-maschine"]').first().click(); await istDa('training');
    assert.equal(await seite.textContent('.lauf h2'), 'Butterfly');
    assert.equal((await ids()).length, 7);
    // Das Workout selbst bleibt, wie es war.
    assert.equal((await seite.evaluate(async () => (await import(new URL('js/speicher.js', document.baseURI))).speicher.lesePlaene())).length, 0);
    await raeumeAuf();
  });

  await schritt('Notiz: gilt je Übung, bleibt Text, steht nach Neuladen und im nächsten Training wieder da', async () => {
    await raeumeAuf();
    await beginne();
    await nimm(BANKID);
    await seite.click('.pausenwahl'); await istDa('einstellen');
    await seite.locator('#notiz').pressSequentially('Sitz auf 4 <b>');
    await bild('s4-notiz');
    await seite.click('#einstellen .zurueck'); await istDa('training');
    assert.equal(await seite.textContent('.lauf .notiz'), 'Notiz: Sitz auf 4 <b>');
    await bild('s5-notiz-im-training');
    await seite.reload();
    await seite.waitForSelector('.lauf');
    assert.equal(await seite.textContent('.lauf .notiz'), 'Notiz: Sitz auf 4 <b>');
    await nimm('klimmzuege-obergriff');
    assert.equal(await seite.isVisible('.lauf .notiz'), false);
    await zahl('wdh').fill('8'); await hake();
    // Während der Pause führt der Weg über die Übersicht.
    await seite.click('.lauf >> text=Übersicht'); await istDa('ordnen');
    await seite.click('#ordnen-dran >> text=Notiz und Pause'); await istDa('einstellen');
    assert.equal(await seite.inputValue('#notiz'), '');
    await seite.click('#einstellen .zurueck'); await istDa('training');
    await beende();
    await beginne();
    await nimm(BANKID);
    assert.equal(await seite.textContent('.lauf .notiz'), 'Notiz: Sitz auf 4 <b>');
    await seite.click('.pausenwahl'); await istDa('einstellen');
    await seite.fill('#notiz', '');
    await seite.click('#einstellen .zurueck'); await istDa('training');
    assert.equal(await seite.isVisible('.lauf .notiz'), false);
    await seite.evaluate(async () => (await import(new URL('js/speicher.js', document.baseURI))).speicher.setzeEinstellungen({ jeUebung: {} }));
    await raeumeAuf();
  });

  // --- Pause ---------------------------------------------------------------------
  // Stellt die Uhr der Seite vor und tut so, als käme die App aus dem Hintergrund zurück.
  const stelleVor = (sek) => seite.evaluate((ms) => {
    window.echteUhr ??= Date.now;
    window.vor = (window.vor ?? 0) + ms;
    Date.now = () => window.echteUhr() + window.vor;
    document.dispatchEvent(new Event('visibilitychange'));
  }, sek * 1000);
  const uhrStand = () => seite.getAttribute('.pausenuhr', 'data-zustand');
  const rest = async () => { const [m, s] = (await seite.textContent('.pausenuhr b')).split(':').map(Number); return m * 60 + s; };
  const etwa = (ist, soll) => assert.ok(ist <= soll && ist >= soll - 2, `${ist} statt etwa ${soll}`);
  const signale = () => seite.evaluate(() => window.signale);
  const pauseGespeichert = () => seite.evaluate(async () => (await (await import(new URL('js/speicher.js', document.baseURI))).speicher.leseEinstellungen()).laufendePause);
  const zaehleSignale = () => seite.addInitScript(() => {
    window.signale = { ton: 0, vibration: 0, wach: 0 };
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...w) { window.signale.ton++; return start.apply(this, w); };
    Navigator.prototype.vibrate = () => { window.signale.vibration++; return true; };
    WakeLock.prototype.request = async () => {
      window.signale.wach++;
      const griff = new EventTarget();
      griff.release = async () => { window.signale.wach--; griff.dispatchEvent(new Event('release')); };
      return griff;
    };
  });

  await schritt('Pause: startet mit dem Haken, ±15, Neuladen, pünktliches Ende mit genau einem Signal', async () => {
    await zaehleSignale();
    await raeumeAuf();
    assert.equal((await signale()).wach, 0);
    await beginne();
    await nimm('bankdruecken-langhantel');
    assert.equal((await signale()).wach, 1);
    assert.match(await seite.textContent('.pausenwahl'), /Pause 1:30, Schritt 2,5 kg/);
    await trage('80', '8');
    const lage = () => seite.evaluate(() => [...document.querySelectorAll('.lauf input, .lauf .haupt, .kacheln')].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect().top));
    const vorher = await lage();
    await hake();
    assert.deepEqual(await lage(), vorher);
    etwa(await rest(), 90);
    await bild('p1-laeuft');
    await seite.click('.pausenuhr >> text=+15'); etwa(await rest(), 105);
    await seite.click('.pausenuhr >> text=−15'); await seite.click('.pausenuhr >> text=−15'); etwa(await rest(), 75);
    const { satzId, endeUm } = await pauseGespeichert();
    assert.equal(satzId, (await satz(0, 0)).id);
    await seite.reload();
    await seite.waitForSelector('.pausenuhr[data-zustand="laeuft"]');
    etwa(await rest(), 75);
    assert.equal((await pauseGespeichert()).endeUm, endeUm);
    await kachel(2).click(); // Der erste Tipp gibt nach dem Neuladen den Ton wieder frei.
    await stelleVor(await rest() - 2);
    assert.equal(await uhrStand(), 'laeuft');
    await seite.waitForSelector('.pausenuhr[data-zustand="vorbei"]', { timeout: 5000 });
    await seite.waitForTimeout(1300);
    const { ton, vibration } = await signale();
    assert.deepEqual([ton, vibration], [3, 1]); // ein Signal aus drei Tönen
    await bild('p2-vorbei');
    await seite.click('.pausenuhr >> text=Weiter');
    assert.equal(await uhrStand(), 'aus');
    assert.equal(await pauseGespeichert(), null);
  });

  await schritt('Pause: Haken zurück und Löschen stoppen nur die eigene, zwei Minuten im Hintergrund, Hinweis in anderen Reitern', async () => {
    await raeumeAuf();
    await beginne();
    await nimm('bankdruecken-langhantel');
    await trage('80', '8'); await hake(2);
    await kachel(0).click(); await hake();
    assert.equal(await uhrStand(), 'laeuft');
    await kachel(1).click(); await hake();
    assert.equal(await uhrStand(), 'aus');
    await hake();
    assert.equal(await uhrStand(), 'laeuft');
    await seite.click('.lauf >> text=Übersicht');
    await seite.waitForSelector('#pausenhinweis');
    assert.match(await seite.textContent('#pausenhinweis'), /^Pause 1:/);
    await seite.click('[aria-label="Satz 2 löschen"]');
    assert.equal(await seite.isVisible('#pausenhinweis'), false);
    await seite.waitForFunction(async () => (await (await import(new URL('js/speicher.js', document.baseURI))).speicher.leseEinstellungen()).laufendePause === null);
    await seite.click('#ordnen .zurueck');
    await kachel(0).click();
    await hake();
    await stelleVor(120);
    assert.equal(await seite.textContent('.pausenuhr b'), 'Pause vorbei');
    assert.match(await seite.textContent('.pausenuhr span'), /^seit 0:3[0-2]$/);
    assert.equal((await signale()).ton, 0);
    await seite.click('nav >> text=Mehr');
    assert.equal(await seite.textContent('#pausenhinweis'), 'Pause vorbei');
    await bild('p3-hinweis');
    await seite.click('#pausenhinweis');
    await beende();
    assert.equal(await uhrStand().catch(() => 'aus'), 'aus');
    assert.equal(await seite.evaluate(() => document.documentElement.classList.contains('pause-vorbei')), false);
    assert.equal(await pauseGespeichert(), null);
    assert.equal((await signale()).wach, 0);
  });

  await schritt('Pause und Schritt je Übung: gelten nur für diese, auch im nächsten Training, ohne Pause, ohne Ton', async () => {
    await raeumeAuf();
    await beginne();
    await nimm('bankdruecken-langhantel');
    await seite.click('.pausenwahl');
    await istDa('einstellen');
    for (let i = 0; i < 6; i++) await seite.click('#pause-mehr');
    await seite.click('#schritt-mehr');
    assert.deepEqual([await seite.textContent('#pause-wert'), await seite.textContent('#schritt-wert')], ['3:00', '5 kg']);
    await seite.click('#pausenton');
    await bild('p4-einstellen');
    await seite.click('#einstellen .zurueck');
    await trage('80', '8');
    await seite.locator('[data-feld="kg"] button').last().click();
    assert.equal(await zahl('kg').inputValue(), '85');
    await hake();
    etwa(await rest(), 180);
    await nimm('unterarmstuetz');
    assert.equal(await seite.isVisible('.pausenwahl'), false);
    await seite.click('.pausenuhr >> text=Weiter');
    assert.equal(await seite.locator('.pausenwahl span').first().textContent(), 'Pause 1:30');
    await seite.click('.pausenwahl');
    assert.equal(await seite.isVisible('#schritt-zeile'), false);
    for (let i = 0; i < 6; i++) await seite.click('#pause-weniger');
    assert.equal(await seite.textContent('#pause-wert'), 'Keine');
    await seite.click('#einstellen .zurueck');
    await zahl('sek').fill('45'); await hake();
    assert.equal(await uhrStand(), 'aus');
    await beende();
    await beginne();
    await nimm('bankdruecken-langhantel');
    assert.match(await seite.textContent('.pausenwahl'), /Pause 3:00, Schritt 5 kg/);
    await seite.reload();
    await seite.waitForSelector('.lauf');
    await hake();
    await stelleVor(await rest() - 1);
    await seite.waitForSelector('.pausenuhr[data-zustand="vorbei"]', { timeout: 5000 });
    await seite.waitForTimeout(300);
    const { ton, vibration } = await signale();
    assert.deepEqual([ton, vibration], [0, 1]);
    // Aufräumen: übliche Werte für die nächsten Schritte
    await seite.evaluate(async () => (await import(new URL('js/speicher.js', document.baseURI))).speicher.setzeEinstellungen({ jeUebung: {}, ton: true }));
    await raeumeAuf();
  });

  await schritt('Pause im zweiten Fenster: erst nach „Hier weitermachen“, dann mit derselben Restzeit', async () => {
    await beginne();
    await nimm('bankdruecken-langhantel');
    await trage('80', '8'); await hake();
    const zweite = await oeffne();
    await zweite.waitForSelector('#fenster button');
    await zweite.waitForSelector('.lauf', { state: 'attached' });
    assert.equal(await zweite.getAttribute('.pausenuhr', 'data-zustand'), 'aus');
    await zweite.click('#fenster button');
    await zweite.waitForSelector('.pausenuhr[data-zustand="laeuft"]');
    await seite.waitForFunction(() => document.querySelector('.pausenuhr').dataset.zustand === 'aus');
    assert.notEqual(await pauseGespeichert(), null);
    await zweite.close();
    await seite.waitForSelector('.pausenuhr[data-zustand="laeuft"]');
  });

  // --- Übungsliste und Übungsseite ---------------------------------------------------
  await schritt('Übungsliste: nach Muskeln gruppiert, Tasten für Bereiche, zuletzt benutzte oben, Stelle bleibt', async () => {
    await raeumeAuf();
    const gruppen = () => seite.locator('#treffer h2').allTextContents();
    await seite.click('nav >> text=Mehr');
    await seite.click('#mehr >> text=Übungen');
    assert.deepEqual((await gruppen()).slice(0, 3), ['Brust', 'Rücken', 'Schultern']);
    assert.equal((await gruppen()).length, 12);
    await bild('l1-liste');
    await seite.click('#muskelwahl >> text=Arme');
    assert.deepEqual(await gruppen(), ['Bizeps', 'Trizeps', 'Unterarme', 'Arme arbeiten mit']);
    assert.equal(await seite.getAttribute('#muskelwahl [value="arme"]', 'aria-pressed'), 'true');
    await bild('l2-arme');
    await seite.fill('#suchtext', 'curl');
    assert.deepEqual(await gruppen(), []);
    await seite.fill('#suchtext', '');
    await seite.click('#muskelwahl >> text=Alle');
    const ziel = seite.locator('#treffer a[href="#uebung/beinpresse-maschine"]');
    await ziel.scrollIntoViewIfNeeded();
    const stelle = await seite.evaluate(() => scrollY);
    assert.ok(stelle > 500);
    await ziel.click();
    await istDa('uebung');
    assert.equal(await seite.evaluate(() => scrollY), 0);
    await seite.click('#uebung .zurueck');
    await istDa('uebungen');
    assert.ok(Math.abs(await seite.evaluate(() => scrollY) - stelle) < 5);

    await beginneAufTraining();
    await nimm(BANKID); await trage('80', '8'); await hake(); await beende();
    await seite.click('nav >> text=Mehr');
    await seite.click('#mehr >> text=Übungen');
    await wartetBis(async () => (await gruppen())[0] === 'Zuletzt benutzt');
    assert.equal(await seite.locator('#treffer ul').first().locator('b').allTextContents().then((n) => n.join()), 'Bankdrücken');
    assert.match(await seite.textContent('#trefferzahl'), /^8\d Übungen$/); // doppelt gezeigt, einmal gezählt
  });

  await schritt('Übungsseite: Muskeln, Zeichnung, Anleitung, im Training und beim Auswählen erreichbar', async () => {
    await raeumeAuf();
    await seite.goto(`http://127.0.0.1:${port}${UNTERORDNER}#uebung/bankdruecken-kurzhantel`);
    await istDa('uebung');
    assert.equal(await seite.textContent('#titel-uebung'), 'Kurzhantel-Bankdrücken');
    assert.deepEqual(await seite.locator('.legende li').allTextContents(), ['Hauptmuskel: Brust', 'Hilft mit: Trizeps, Schultern']);
    const muskeln = (klasse) => seite.evaluate((k) => [...new Set([...document.querySelectorAll(`.koerper .${k}`)].map((p) => p.dataset.muskel))].sort().join(), klasse);
    assert.deepEqual([await muskeln('haupt-muskel'), await muskeln('hilfs-muskel')], ['brust', 'schultern,trizeps']);
    assert.equal(await seite.locator('#uebung-inhalt ol li').count(), 3);
    assert.match(await seite.textContent('#uebung-inhalt'), /Gewicht einer Hantel/);
    assert.equal(await seite.locator('#uebung-nehmen').count(), 0);
    if (BILDER) await seite.screenshot({ path: join(BILDER, 'l3-seite.png'), fullPage: true });
    await seite.reload();
    await seite.waitForSelector('#uebung:not([hidden]) .koerper');

    await beginneAufTraining();
    await seite.locator('.lauf button').filter({ hasText: 'Übung hinzufügen', visible: true }).click();
    await istDa('uebungen');
    await bild('l4-auswahl');
    await seite.click('[aria-label="Butterfly ansehen"]');
    await istDa('uebung');
    assert.equal((await laufendes()).uebungen.length, 0); // Ansehen nimmt nichts auf
    assert.equal(await seite.textContent('nav [aria-current]'), 'Training');
    await bild('l5-hinzufuegen');
    await seite.click('#uebung .zurueck');
    await istDa('uebungen');
    assert.equal(await seite.textContent('#titel-uebungen'), 'Übung hinzufügen');
    await seite.click('[aria-label="Butterfly ansehen"]');
    await seite.click('#uebung-nehmen');
    await istDa('training');
    assert.equal(await seite.textContent('.lauf h2'), 'Butterfly');
    await zahl('kg').fill('45');
    await bild('l6-training');
    await seite.click('.zur-uebung');
    await istDa('uebung');
    assert.equal(await seite.textContent('#titel-uebung'), 'Butterfly');
    assert.equal(await seite.textContent('nav [aria-current]'), 'Training');
    assert.equal(await seite.locator('#uebung-nehmen').count(), 0);
    await seite.click('#uebung .zurueck');
    await istDa('training');
    assert.equal(await zahl('kg').inputValue(), '45');
    for (const falsch of ['gibt-es-nicht', '%E0%A4%A']) {
      await seite.goto(`http://127.0.0.1:${port}${UNTERORDNER}#uebung/${falsch}`);
      await wartetBis(async () => /gibt es nicht/.test(await seite.textContent('#uebung-inhalt')));
    }
  });

  // --- Verlauf --------------------------------------------------------------------
  // Legt fertige Trainings direkt im Speicher ab: [Name, Tage her, [[Übung, [[Art, kg, Wdh., Sek.]…]]…]]
  const legeAb = (liste) => seite.evaluate(async (alle) => {
    const { speicher, neueId } = await import(new URL('js/speicher.js', document.baseURI));
    for (const [name, tage, uebungen] of alle) {
      const start = new Date(2026, 5, 20, 18, 0).getTime() - tage * 86400000;
      const t = { id: neueId(), name, planId: null, start, ende: null, status: 'laeuft', notiz: '', uebungen: uebungen.map(([uebungId, saetze]) => ({
        uebungId, pauseSek: null, notiz: '', saetze: saetze.map(([art, kg, wdh, sek = null]) => ({ id: neueId(), art, kg, wdh, sek, fertig: true, fertigUm: start + 1000 })) })) };
      await speicher.starteTraining(t);
      await speicher.beendeTraining({ ...t, ende: start + 45 * 60000, status: 'fertig' });
    }
  }, liste);
  const BANK = 'bankdruecken-langhantel';
  const zweiTrainings = async () => {
    await raeumeAuf();
    await legeAb([['Oberkörper', 7, [[BANK, [['aufwaermen', 40, 10], ['normal', 80, 8], ['normal', 80, 7]]], ['klimmzuege-obergriff', [['normal', null, 8]]]]],
      ['Beine <i>', 9, [['unterarmstuetz', [['normal', null, null, 45]]]]]]);
    await seite.click('nav >> text=Verlauf');
    await seite.waitForSelector('#verlauf-liste a');
  };
  const oeffneTraining = async (name) => { await seite.locator('#verlauf-liste a').filter({ hasText: name }).click(); await seite.waitForSelector('#verlauf-training:not([hidden]) .vt-satz input'); };
  const alsWerte = async (name) => (await fertige()).find((t) => t.name === name)?.uebungen.map((u) => u.saetze.map((s) => [s.art[0], s.kg, s.wdh, s.sek].join('/')).join(' '));
  const eingabe = (name) => seite.locator(`#vt-uebungen [aria-label="${name}"]`).first();

  await schritt('Verlauf: Liste, Einzelansicht, Neuladen, Zurück, Zahl ändern wirkt auf „Letztes Mal“', async () => {
    await zweiTrainings();
    assert.deepEqual(await seite.locator('#verlauf-liste b').allTextContents(), ['Oberkörper', 'Beine <i>']);
    assert.match(await seite.locator('#verlauf-liste span').first().textContent(), /Sa\., 13\. Juni 2026 · 45 Min\. · 4 Sätze/);
    await bild('v1-liste');
    await oeffneTraining('Oberkörper');
    assert.equal(await seite.textContent('nav [aria-current]'), 'Verlauf');
    assert.equal(await seite.textContent('#titel-vt'), 'Oberkörper');
    await bild('v2-einzel');
    await seite.reload();
    await seite.waitForSelector('#verlauf-training:not([hidden]) .vt-satz input');
    await eingabe('Satz 1, Gewicht').fill('82,5');
    await wartetBis(async () => (await alsWerte('Oberkörper'))[0] === 'a/40/10/ n/82.5/8/ n/80/7/');
    // Ungültiges und Leeres wird abgelehnt, der alte Wert bleibt.
    for (const falsch of ['abc', '']) {
      await eingabe('Satz 2, Wiederholungen').fill(falsch);
      await eingabe('Satz 2, Wiederholungen').blur();
      assert.match(await seite.locator('.vt-klage:not(:empty)').textContent(), /Gespeichert bleibt 7/);
    }
    // Beim Tippen war schon ein Zwischenwert gespeichert, am Ende steht Unsinn: Es gilt wieder der alte.
    await eingabe('Satz 2, Wiederholungen').fill('5');
    await wartetBis(async () => (await alsWerte('Oberkörper'))[0].endsWith('n/80/5/'));
    await eingabe('Satz 2, Wiederholungen').fill('5x');
    await eingabe('Satz 2, Wiederholungen').blur();
    await wartetBis(async () => (await alsWerte('Oberkörper'))[0] === 'a/40/10/ n/82.5/8/ n/80/7/');
    await seite.goBack();
    await seite.waitForSelector('#verlauf:not([hidden])');
    await seite.click('nav >> text=Training');
    await beginne();
    await nimm(BANK);
    await kachel(1).click();
    assert.equal(await seite.textContent('.lauf .alt'), 'Letztes Mal 82,5 × 8');
  });

  // --- Fortschritt ------------------------------------------------------------------
  // Wie legeAb, aber von heute aus gezählt, denn der Fortschritt rechnet mit dem heutigen Tag.
  const legeVorTagen = (liste) => legeAb(liste.map(([name, tage, uebungen]) => [name, tage - Math.round((Date.now() - new Date(2026, 5, 20, 18, 0).getTime()) / 86400000) + 1, uebungen]));
  const druck = (...saetze) => [BANK, saetze.map(([kg, wdh]) => ['normal', kg, wdh])];
  const pillen = (id) => seite.locator(`#${id} button`).allTextContents();

  await schritt('Fortschritt: Überblick, Zeiträume, Kurve und Bestwerte stimmen mit dem Verlauf überein', async () => {
    await raeumeAuf();
    await seite.click('nav >> text=Fortschritt');
    await seite.waitForSelector('#fs-leer:not([hidden])');
    await legeVorTagen([
      ['Alt', 200, [druck([60, 8])]],
      ['A', 40, [druck([75, 10], [75, 9]), ['klimmzuege-obergriff', [['normal', null, 8]]], ['unterarmstuetz', [['normal', null, null, 60]]]]],
      ['B', 20, [druck([77.5, 10]), ['klimmzuege-obergriff', [['normal', null, 8]]]]],
      ['C <i>', 3, [[BANK, [['aufwaermen', 140, 1], ['normal', 80, 10], ['normal', 80, 8]]], ['unterarmstuetz', [['normal', null, null, 45]]], ['butterfly-maschine', [['normal', 40, 12]]]]]]);
    await seite.click('nav >> text=Verlauf');
    await seite.click('nav >> text=Fortschritt');
    await seite.waitForSelector('#fs-inhalt:not([hidden])');
    assert.deepEqual(await pillen('fs-zeitraum'), ['1 Monat', '3 Monate', '6 Monate', '1 Jahr']);
    assert.equal(await seite.textContent('#fs-zeitraum [aria-pressed="true"]'), '3 Monate');
    assert.deepEqual((await seite.locator('#fs-stand dd').allTextContents()).map((x) => x.trim()), ['1 ↗', '1 →', '1 ↘']);
    assert.match(await seite.textContent('#fs-anzahl'), /^3 Trainings, im Schnitt 0,2 pro Woche$/);
    assert.deepEqual(await seite.locator('#fs-uebungen h3').allTextContents(), ['Stärker', 'Gleich', 'Schwächer', 'Noch zu wenig Daten']);
    assert.match(await seite.locator('#fs-uebungen a').first().textContent(), /^Bankdrücken80 kg × 10, vorher 75 × 10$/);
    await bild('f1-ueberblick');
    if (BILDER) await seite.screenshot({ path: join(BILDER, 'f1-ganz.png'), fullPage: true });
    // Die Balken zählen so viel wie der Verlauf.
    const summe = async () => {
      const [zahl, letzte] = [seite.locator('#fs-balken .diagramm'), []];
      await zahl.focus(); await seite.keyboard.press('Home');
      for (let i = 0; i < Number(await zahl.getAttribute('aria-valuemax')); i++) { letzte.push(parseFloat((await seite.textContent('#fs-balken .ablesen b')).replace('.', ''))); await seite.keyboard.press('ArrowRight'); }
      return letzte.reduce((a, b) => a + b, 0);
    };
    assert.equal(await summe(), 3);
    await seite.click('#fs-mass >> text=Sätze');
    assert.equal(await summe(), 10);
    await seite.click('#fs-mass >> text=Gewicht');
    assert.equal(await summe(), 750 + 675 + 775 + 800 + 640 + 480);
    await seite.click('#fs-zeitraum >> text=1 Jahr');
    assert.match(await seite.textContent('#fs-anzahl'), /^4 Trainings/);
    assert.match(await seite.locator('#fs-uebungen a').first().textContent(), /vorher 75 × 10|vorher 60 × 8/);

    await seite.locator('#fs-uebungen a').first().click();
    await seite.waitForSelector('#fu-inhalt:not([hidden]) .diagramm');
    assert.equal(await seite.textContent('nav [aria-current]'), 'Fortschritt');
    assert.equal(await seite.textContent('#fu-zeitraum [aria-pressed="true"]'), '1 Jahr'); // die Wahl gilt weiter
    assert.equal(await seite.textContent('#fu-kurve .ablesen b'), 'etwa 107 kg');
    assert.deepEqual(await seite.locator('#fu-bestwerte b').allTextContents(), ['80 kg × 10', 'etwa 107 kg, aus 80 × 10']);
    assert.equal(await seite.locator('#fu-letzte li').count(), 4);
    assert.equal(await seite.locator('#fu-letzte b').first().textContent(), '80 × 10, 80 × 8');
    await bild('f2-uebung');
    if (BILDER) await seite.screenshot({ path: join(BILDER, 'f2-ganz.png'), fullPage: true });
    await seite.click('#fu-kurven >> text=Gewicht');
    // Antippen am linken Rand zeigt das älteste Training.
    const kasten = await seite.locator('#fu-kurve .diagramm').boundingBox();
    await seite.mouse.click(kasten.x + 50, kasten.y + 80);
    assert.equal(await seite.textContent('#fu-kurve .ablesen b'), '60 kg × 8');
    await seite.click('#fu-zeitraum >> text=1 Monat');
    assert.equal(await seite.textContent('#fu-kurve .ablesen b'), '80 kg × 10');
    // Eine Korrektur im Verlauf ändert auch den Fortschritt.
    await seite.locator('#fu-letzte a').first().click();
    await seite.waitForSelector('#verlauf-training:not([hidden]) .vt-satz input');
    await eingabe('Satz 1, Gewicht').fill('85');
    await seite.waitForTimeout(200);
    await seite.goBack();
    await wartetBis(async () => (await seite.locator('#fu-bestwerte b').first().textContent()) === '85 kg × 10');
    await seite.reload();
    await seite.waitForSelector('#fu-inhalt:not([hidden])');
    await seite.goto(`http://127.0.0.1:${port}${UNTERORDNER}#fortschritt-uebung/klimmzuege-obergriff`);
    await wartetBis(async () => (await seite.textContent('#titel-fu')) === 'Klimmzüge');
    assert.equal(await seite.isVisible('#fu-kurven'), false);
    for (const falsch of ['gibt-es-nicht', '%E0%A4%A']) {
      await seite.goto(`http://127.0.0.1:${port}${UNTERORDNER}#fortschritt-uebung/${falsch}`);
      await seite.waitForSelector('#fu-leer:not([hidden])');
    }
  });

  await schritt('Fortschritt: Nach dem Training steht der Vergleich da, bis es weitergeht', async () => {
    await raeumeAuf();
    await legeVorTagen([['A', 7, [druck([80, 8], [80, 8]), ['unterarmstuetz', [['normal', null, null, 45]]]]]]);
    await seite.reload();
    await seite.waitForSelector('#kein-training:not([hidden])');
    await beginne();
    await nimm(BANK); await trage('80', '9'); await hake();
    await nimm('unterarmstuetz'); await hake();
    await nimm('butterfly-maschine'); await trage('40', '12'); await hake();
    await beende();
    assert.deepEqual(await seite.locator('#vergleich-liste li').allTextContents(), [
      'BankdrückenBesser: 80 kg × 9 statt 80 × 8Neuer Bestwert', 'UnterarmstützGleich: 45 s', 'ButterflyZum ersten Mal: 40 kg × 12']);
    await bild('f3-vergleich');
    await beginne();
    await zumBeenden();
    await seite.click('#beenden >> text=Training verwerfen'); await istDa('verwerfen'); await seite.waitForTimeout(550);
    await seite.click('#verwerfen-ja');
    await seite.waitForSelector('#kein-training:not([hidden])');
    assert.equal(await seite.isVisible('#vergleich'), false);
  });

  await schritt('Fortschritt bei 320 bis 430 px mit fünf Jahren: kein Querlauf, Tippflächen ab 48 px, schnell da', async () => {
    await raeumeAuf();
    await seite.evaluate(async ([bank, lang]) => {
      const { speicher } = await import(new URL('js/speicher.js', document.baseURI));
      const trainings = [];
      for (let i = 0; i < 500; i++) {
        const start = Date.now() - (i * 3.6 + 1) * 86400000;
        const satz = (n, kg, wdh) => ({ id: `s${i}-${n}`, art: 'normal', kg, wdh, sek: null, fertig: true, fertigUm: start });
        trainings.push({ id: `t${i}`, name: 'Lang', planId: null, start, ende: start + 3600000, status: 'fertig', notiz: '', uebungen: [bank, lang].map((uebungId, u) => ({ uebungId, pauseSek: null, notiz: '',
          saetze: [0, 1, 2].map((n) => satz(`${u}-${n}`, 120 - Math.round(i / 10) - (i % 3) * 2.5, 6 + (i % 4))) })) });
      }
      await speicher.ersetzeAlles({ ...(await speicher.leseAlles()), trainings });
    }, [BANK, 'ueberkopf-trizepsdruecken-kurzhantel']);
    const fehler = [];
    for (const [breite, hoehe] of [[320, 568], [375, 667], [430, 932]]) {
      await seite.setViewportSize({ width: breite, height: hoehe });
      for (const ziel of ['#fortschritt', `#fortschritt-uebung/${BANK}`]) {
        await seite.goto(`http://127.0.0.1:${port}${UNTERORDNER}#mehr`);
        const beginn = Date.now();
        await seite.goto(`http://127.0.0.1:${port}${UNTERORDNER}${ziel}`);
        await seite.locator('section:not([hidden]) .diagramm').waitFor();
        if (Date.now() - beginn > 2000) fehler.push(`${breite} ${ziel}: ${Date.now() - beginn} ms`);
        await seite.locator('section:not([hidden]) .wahlreihe').first().getByText('5 Jahre').click();
        const m = await masse(seite);
        if (m.quer > 0 || m.tipp < 48) fehler.push(`${breite} ${ziel}: ${JSON.stringify(m)}`);
        if (BILDER) await seite.screenshot({ path: join(BILDER, `f4-${breite}-${ziel.includes('/') ? 'uebung' : 'ueberblick'}.png`) });
      }
    }
    await seite.setViewportSize({ width: 375, height: 700 });
    await seite.evaluate(async () => { const { speicher } = await import(new URL('js/speicher.js', document.baseURI)); await speicher.ersetzeAlles({ ...(await speicher.leseAlles()), trainings: [] }); });
    await raeumeAuf();
    assert.deepEqual(fehler, []);
  });

  await schritt('Verlauf: Satz und Übung nachtragen, Aufwärmsatz, löschen und zurückholen, letzter Satz bleibt', async () => {
    await zweiTrainings();
    await oeffneTraining('Oberkörper');
    await seite.click('[aria-label="Satz bei Bankdrücken nachtragen"]');
    await wartetBis(async () => (await alsWerte('Oberkörper'))[0].endsWith('n/80/7/ n/80/7/'));
    await eingabe('Satz 3, Wiederholungen').fill('5');
    await seite.click('[aria-label="Aufwärmsatz, wieder normal"]');
    await wartetBis(async () => (await alsWerte('Oberkörper'))[0] === 'n/40/10/ n/80/8/ n/80/7/ n/80/5/');

    await seite.click('#vt-uebung-dazu');
    await istDa('uebungen');
    assert.equal(await seite.textContent('nav [aria-current]'), 'Verlauf');
    await seite.fill('#suchtext', 'kniebeuge');
    await seite.click('#treffer [data-id="kniebeuge-langhantel"]');
    await istDa('verlauf-training');
    const knie = seite.locator('[data-uebung="kniebeuge-langhantel"]');
    await knie.locator('input').first().fill('100');
    assert.match(await knie.locator('.vt-klage').textContent(), /Noch nicht gespeichert/);
    // Eine andere Änderung speichert den halben Satz nicht heimlich mit.
    await eingabe('Satz 1, Wiederholungen').fill('11');
    await wartetBis(async () => (await alsWerte('Oberkörper'))[0].startsWith('n/40/11/'));
    assert.equal((await alsWerte('Oberkörper')).length, 2);
    await knie.locator('input').first().focus();
    await bild('v3-nachtragen');
    await knie.locator('input').last().fill('5');
    await wartetBis(async () => (await alsWerte('Oberkörper'))[2] === 'n/100/5/');
    assert.equal(await knie.locator('.vt-klage').textContent(), '');

    // Auch über die Seite einer Übung und über „Eigene anlegen“ bleibt das Training offen.
    await seite.click('#vt-uebung-dazu');
    await istDa('uebungen');
    await seite.click('[aria-label="Dips ansehen"]');
    await seite.click('#uebung-nehmen');
    await istDa('verlauf-training');
    await seite.locator('[data-uebung="dips-barren"] input').last().fill('9');
    await wartetBis(async () => (await alsWerte('Oberkörper'))[3] === 'n//9/');
    await seite.click('#vt-uebung-dazu');
    await seite.click('#neu-oeffnen');
    await seite.fill('#neu-name', `Eigene ${Date.now()}`);
    await seite.selectOption('#neu-muskel', 'brust');
    await seite.click('#neu button');
    await istDa('verlauf-training');
    await seite.locator('.vt-uebung').last().locator('input').first().fill('30');
    await seite.locator('.vt-uebung').last().locator('input').last().fill('12');
    await wartetBis(async () => (await alsWerte('Oberkörper'))[4] === 'n/30/12/');

    const vorher = await alsWerte('Oberkörper');
    await seite.waitForTimeout(550);
    await seite.click('[aria-label="Satz 2 löschen"]');
    await seite.waitForTimeout(550);
    await seite.click('[aria-label="Bankdrücken löschen"]');
    await wartetBis(async () => (await alsWerte('Oberkörper')).length === 4);
    await bild('v4-geloescht');
    await seite.click('#vt-hinweis button');
    await seite.click('#vt-hinweis button');
    await wartetBis(async () => JSON.stringify(await alsWerte('Oberkörper')) === JSON.stringify(vorher));

    await seite.click('#verlauf-training .zurueck');
    await oeffneTraining('Beine');
    await seite.waitForTimeout(550);
    await seite.click('[aria-label="Satz 1 löschen"]');
    assert.match(await seite.textContent('#vt-hinweis'), /letzte Satz/);
    assert.deepEqual(await alsWerte('Beine <i>'), ['n///45']);
  });

  await schritt('Verlauf: Name und Zeit ändern, Unmögliches ablehnen, Liste sortiert sich neu', async () => {
    await zweiTrainings();
    await oeffneTraining('Beine');
    await seite.click('#vt-inhalt summary');
    await bild('v5-name-zeit');
    await seite.fill('#vt-name', 'Bauch');
    await seite.fill('#vt-ende', '2026-06-01T10:00');
    await seite.locator('#vt-ende').blur();
    assert.match(await seite.textContent('#vt-zeit-klage'), /vor dem Beginn/);
    await seite.fill('#vt-ende', '2026-06-18T19:30');
    await seite.fill('#vt-beginn', '2026-06-18T18:20');
    await seite.locator('#vt-beginn').blur();
    assert.equal(await seite.textContent('#vt-zeit-klage'), '');
    assert.match(await seite.textContent('#vt-summe'), /^1 Std\. 10 Min\., 1 Satz$/);
    await wartetBis(async () => (await fertige())[0].name === 'Bauch');
    await seite.click('#verlauf-training .zurueck');
    await wartetBis(async () => (await seite.locator('#verlauf-liste b').allTextContents()).join() === 'Bauch,Oberkörper');
  });

  await schritt('Verlauf: Wiederholen startet dieselben Übungen, nicht neben einem laufenden Training', async () => {
    await zweiTrainings();
    await oeffneTraining('Oberkörper');
    await seite.click('#vt-wiederholen');
    await seite.waitForSelector('#training:not([hidden]) .lauf');
    const neu = await laufendes();
    assert.equal(neu.name, 'Oberkörper');
    assert.deepEqual(neu.uebungen.map((u) => u.saetze.map((s) => s.art[0]).join('')), ['ann', 'n']);
    assert.equal(await grau('kg'), '40');
    await hake();
    assert.equal(await uhrStand(), 'laeuft');
    await seite.click('nav >> text=Verlauf');
    await oeffneTraining('Beine');
    await seite.click('#vt-wiederholen');
    await wartetBis(async () => /läuft schon/.test(await seite.textContent('#vt-fehler')));
    assert.equal((await laufendes()).id, neu.id);
  });

  await schritt('Verlauf: Löschen erst nach Rückfrage, Speicherfehler, unbekannte Übung und Adresse', async () => {
    await zweiTrainings();
    await oeffneTraining('Oberkörper');
    await seite.click('#vt-loeschen');
    await istDa('verlauf-loeschen');
    await wartetBis(async () => /Oberkörper.*4 Sätze/.test(await seite.textContent('#vl-text')));
    await seite.evaluate(() => document.querySelector('#vl-ja').click());
    await seite.waitForTimeout(550);
    assert.equal((await fertige()).length, 2);
    await bild('v6-loeschen');
    await seite.click('#vl-nein');
    await seite.waitForSelector('#verlauf-training:not([hidden]) .vt-satz input');
    await seite.click('#vt-loeschen');
    await istDa('verlauf-loeschen');
    await seite.waitForTimeout(600);
    await seite.click('#vl-ja');
    await wartetBis(async () => (await seite.locator('#verlauf-liste b').allTextContents()).join() === 'Beine <i>');
    assert.equal(await seite.textContent('#verlauf-hinweis'), 'Oberkörper gelöscht.');
    await seite.goBack();
    await seite.waitForTimeout(200);
    assert.equal(await seite.isVisible('#titel-vl'), false);

    await raeumeAuf();
    await legeAb([['Alt', 1, [['gibt-es-nicht', [['normal', 50, 5]]]]]]);
    await seite.click('nav >> text=Verlauf');
    await oeffneTraining('Alt');
    assert.equal(await seite.textContent('.vt-uebung h2'), 'Unbekannte Übung');
    await seite.evaluate(async () => {
      const { speicher } = await import(new URL('js/speicher.js', document.baseURI));
      window.echt = speicher.aendereFertiges;
      speicher.aendereFertiges = async () => { throw new Error('Der Speicher auf dem Handy ist voll.'); };
    });
    await eingabe('Satz 1, Gewicht').fill('60');
    await wartetBis(async () => /Nicht gespeichert.*voll/.test(await seite.textContent('#vt-fehler')));
    await seite.goto(`http://127.0.0.1:${port}${UNTERORDNER}#verlauf-training/%E0%A4%A`);
    await seite.waitForSelector('#verlauf:not([hidden])');
  });

  await schritt('Verlauf: zweites Fenster ändert nichts und liest nach der Übernahme frisch', async () => {
    await zweiTrainings();
    await oeffneTraining('Oberkörper');
    const zweite = await oeffne(await seite.evaluate(() => location.hash));
    await zweite.waitForSelector('#fenster button');
    await zweite.waitForSelector('.vt-satz input', { state: 'attached' });
    assert.equal(await zweite.evaluate(() => document.querySelector('#vt-inhalt').inert), true);
    await eingabe('Satz 1, Gewicht').fill('90');
    await wartetBis(async () => (await alsWerte('Oberkörper'))[0].includes('n/90/8/'));
    await zweite.click('#fenster button');
    await zweite.waitForFunction(() => document.querySelector('#vt-uebungen [aria-label="Satz 1, Gewicht"]')?.value === '90');
    await zweite.fill('#vt-uebungen [aria-label="Satz 2, Gewicht"]', '91');
    await zweite.waitForTimeout(200);
    await zweite.close();
    await seite.waitForFunction(() => document.querySelector('#vt-uebungen [aria-label="Satz 2, Gewicht"]')?.value === '91');
  });

  await schritt('Verlauf bei 320 bis 430 px: kein Querlauf, Tippflächen ab 48 px', async () => {
    const fehler = [];
    for (const [breite, hoehe] of [[320, 568], [375, 667], [430, 932]]) {
      await seite.setViewportSize({ width: breite, height: hoehe });
      await raeumeAuf();
      await legeAb([['Ein ziemlich langer Name für ein Training', 2, [['ueberkopf-trizepsdruecken-kurzhantel', [['aufwaermen', 102.25, 100], ['normal', 102.25, 12]]], ['klimmzuege-obergriff', [['normal', 5, 8]]], ['unterarmstuetz', [['normal', null, null, 3600]]]]]]);
      await seite.click('nav >> text=Verlauf');
      await seite.waitForSelector('#verlauf-liste a');
      const pruefe = async (name) => {
        const m = await masse(seite);
        if (m.quer > 0 || m.tipp < 48) fehler.push(`${breite} ${name}: ${JSON.stringify(m)}`);
        await bild(`v7-${breite}-${name}`);
      };
      await pruefe('liste');
      await seite.click('#verlauf-liste a');
      await seite.waitForSelector('.vt-satz input');
      await seite.evaluate(() => { document.querySelector('#vt-inhalt details').open = true; });
      await eingabe('Satz 1, Gewicht').fill('x');
      await eingabe('Satz 1, Gewicht').blur();
      await pruefe('einzel');
      const eng = await seite.evaluate(() => [...document.querySelectorAll('.vt-satz input')].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.value));
      if (eng.length) fehler.push(`${breite}: abgeschnitten ${eng}`);
      await seite.click('#vt-loeschen'); await istDa('verlauf-loeschen');
      await pruefe('loeschen');
    }
    await seite.setViewportSize({ width: 375, height: 700 });
    await raeumeAuf();
    assert.deepEqual(fehler, []);
  });

  // --- Sicherung --------------------------------------------------------------------
  const allesVon = (s) => s.evaluate(async () => {
    const d = await (await import(new URL('js/speicher.js', document.baseURI))).speicher.leseAlles();
    for (const ablage of ['uebungen', 'trainings', 'plaene']) d[ablage].sort((a, b) => (a.id < b.id ? -1 : 1));
    return d;
  });
  const ohneTeilen = (s) => s.evaluate(() => { navigator.canShare = () => false; });
  const zurSicherung = async (s = seite) => {
    await s.evaluate(() => { location.hash = '#sicherung'; });
    await s.waitForSelector('#sicherung:not([hidden])');
    await s.waitForFunction(() => document.querySelector('#si-stand').textContent !== '');
  };
  const gibDateiAus = async (s = seite) => {
    await zurSicherung(s);
    await ohneTeilen(s);
    const [geladen] = await Promise.all([s.waitForEvent('download'), s.click('#si-ausgeben')]);
    return { name: geladen.suggestedFilename(), text: readFileSync(await geladen.path(), 'utf8') };
  };
  const waehle = (s, text, name = 'sicherung.txt') => s.setInputFiles('#si-datei', { name, mimeType: 'text/plain', buffer: Buffer.from(text) });
  const setzeLetzte = (tage) => seite.evaluate(async (t) => {
    const { speicher } = await import(new URL('js/speicher.js', document.baseURI));
    await speicher.setzeEinstellungen({ letzteSicherung: t === null ? null : Date.now() - t * 86400000 });
  }, tage);

  await schritt('Sicherung: ausgeben, auf leerem Gerät einspielen, alles ist gleich, auch das laufende Training', async () => {
    await zweiTrainings();
    await seite.evaluate(async () => {
      const { speicher } = await import(new URL('js/speicher.js', document.baseURI));
      const u = await speicher.legeUebungAn({ name: '<img src=x onerror=alert(1)>', muskel: 'ruecken', geraet: 'kabelzug', art: 'gewicht' });
      const [t] = await speicher.leseFertige();
      t.uebungen[0].uebungId = u.id;
      t.uebungen[0].notiz = 'eng & <b>\n„langsam“';
      await speicher.aendereFertiges(t);
      await speicher.setzeEinstellungen({ jeUebung: { [u.id]: { pauseSek: 180, schrittKg: 1.25 } } });
    });
    await seite.click('nav >> text=Training');
    await beginne();
    await nimm(BANK);
    await trage('70', '6');
    await hake();
    await wartetBis(async () => (await laufendes()).uebungen[0].saetze[0].fertig);
    const { name, text } = await gibDateiAus();
    assert.match(name, /^trainings-sicherung-\d{4}-\d\d-\d\d-\d{4}\.txt$/);
    assert.match(await seite.textContent('#si-hinweis'), /Sicherung gespeichert/);
    assert.equal(await seite.isDisabled('#si-datei'), true); // Während eines Trainings gesperrt
    assert.equal(await seite.isVisible('#si-laeuft'), true);
    await bild('s1-seite');
    const alt = await allesVon(seite);
    // Frühere Schritte können eigene Übungen hinterlassen haben.
    const eigeneText = alt.uebungen.length === 1 ? '1 eigene Übung' : `${alt.uebungen.length} eigene Übungen`;

    let zweitgeraet;
    const geraet = await (zweitgeraet = await chromium.launch({ channel: 'msedge', headless: true })).newContext({ viewport: { width: 375, height: 700 }, locale: 'de-DE' });
    try {
      const neu = await geraet.newPage();
      const fehler = [];
      neu.on('dialog', (d) => { fehler.push('Fenster'); d.dismiss(); });
      neu.on('pageerror', (f) => fehler.push(f.message));
      await neu.goto(`http://127.0.0.1:${port}${UNTERORDNER}#sicherung`);
      await neu.waitForFunction(() => /nichts zu sichern/.test(document.querySelector('#si-stand').textContent));
      assert.equal(await neu.isDisabled('#si-ausgeben'), true);
      await waehle(neu, text);
      await neu.waitForSelector('#si-vorschau:not([hidden])');
      const vorschau = await neu.textContent('#si-vorschau');
      assert.match(vorschau, /2 Trainings mit 5 Sätzen, 11\. Juni 2026 bis 13\. Juni 2026/);
      assert.match(vorschau, /laufendes Training/);
      assert.ok(vorschau.includes(`Neu dazu kommen 3 Trainings und ${eigeneText}.`), vorschau);
      assert.equal((await allesVon(neu)).trainings.length, 0); // Erst ansehen, dann bestätigen
      if (process.argv[2]) await neu.screenshot({ path: `${process.argv[2]}/s2-vorschau.png` });
      await neu.click('#si-ja');
      await neu.waitForFunction((text) => document.querySelector('#si-hinweis').textContent === text, `Eingespielt: 3 Trainings und ${eigeneText}.`);
      assert.deepEqual(await allesVon(neu), alt);
      await neu.click('nav >> text=Training');
      await neu.waitForSelector('.lauf');
      await neu.click('nav >> text=Verlauf');
      await neu.locator('#verlauf-liste a').first().click();
      await neu.waitForSelector('.vt-uebung');
      assert.ok((await neu.locator('.vt-uebung h2').allTextContents()).includes('<img src=x onerror=alert(1)>'));
      assert.equal(await neu.locator('.vt-uebung img').count(), 0);
      assert.deepEqual(fehler, []);
    } finally { await zweitgeraet.close(); }
  });

  await schritt('Sicherung: zusammenführen verliert nichts, Beschädigtes, Fremdes und Neueres ändert nichts', async () => {
    await zweiTrainings();
    const { text } = await gibDateiAus();
    // Danach: eines verbessert, eines gelöscht, eines neu.
    await seite.evaluate(async () => {
      const { speicher } = await import(new URL('js/speicher.js', document.baseURI));
      const [ober, beine] = await speicher.leseFertige();
      await speicher.aendereFertiges({ ...ober, name: 'Verbessert' });
      await speicher.loescheFertiges(beine.id);
    });
    await legeAb([['Neu', 1, [[BANK, [['normal', 85, 5]]]]]]);
    await seite.reload();
    await zurSicherung();
    const vorher = await allesVon(seite);
    const datei = JSON.parse(text);
    for (const [falsch, muster] of [[text.slice(0, -20), /beschädigt/], ['Einkaufsliste', /keine Sicherung/], [JSON.stringify({ ...datei, version: 99 }), /neueren Fassung/],
      [text.replace('"kg":80', '"kg":-5'), /Gewicht/]]) {
      await waehle(seite, falsch);
      await wartetBis(async () => muster.test(await seite.textContent('#si-fehler')));
      assert.match(await seite.textContent('#si-fehler'), /nichts geändert/);
      assert.equal(await seite.isVisible('#si-ja'), false);
    }
    await bild('s3-abgelehnt');
    await waehle(seite, text);
    await seite.waitForSelector('#si-ja');
    assert.match(await seite.textContent('#si-folge'), /Neu dazu kommt 1 Training\. .*1 Training steht hier anders/);
    await seite.click('#si-nein');
    assert.deepEqual(await allesVon(seite), vorher);
    // Klappt das Schreiben nicht, bleibt alles, wie es war.
    await waehle(seite, text);
    await seite.waitForSelector('#si-ja');
    await seite.evaluate(async () => {
      const { speicher } = await import(new URL('js/speicher.js', document.baseURI));
      window.echt = speicher.ersetzeAlles;
      speicher.ersetzeAlles = (d) => window.echt({ ...d, trainings: [...d.trainings, d.trainings[0]] });
    });
    await seite.click('#si-ja');
    await wartetBis(async () => /unverändert/.test(await seite.textContent('#si-fehler')));
    assert.deepEqual(await allesVon(seite), vorher);
    await seite.evaluate(async () => { (await import(new URL('js/speicher.js', document.baseURI))).speicher.ersetzeAlles = window.echt; });
    await waehle(seite, text);
    await seite.click('#si-ja');
    await wartetBis(async () => /^Eingespielt: 1 Training\.$/.test(await seite.textContent('#si-hinweis')));
    assert.deepEqual((await fertige()).map((t) => t.name), ['Neu', 'Verbessert', 'Beine <i>']);
    await waehle(seite, text);
    await seite.waitForSelector('#si-vorschau:not([hidden])');
    assert.match(await seite.textContent('#si-folge'), /alles schon da/);
    assert.equal(await seite.isVisible('#si-ja'), false);
    await seite.click('nav >> text=Verlauf');
    await wartetBis(async () => (await seite.locator('#verlauf-liste b').allTextContents()).join() === 'Neu,Verbessert,Beine <i>');
  });

  await schritt('Sicherung: Erinnerung nach sieben Tagen mit neuen Trainings, Teilen-Menü, Abbruch zählt nicht', async () => {
    await raeumeAuf();
    const erinnert = async () => { await seite.reload(); await seite.waitForSelector('#kein-training:not([hidden])'); await seite.waitForTimeout(150); return seite.isVisible('#erinnerung'); };
    await setzeLetzte(null);
    assert.equal(await erinnert(), false); // nichts zu sichern
    await setzeLetzte(8);
    assert.equal(await erinnert(), false); // nichts Neues
    await beginne(); await nimm(BANK); await trage('80', '8'); await hake();
    await beende();
    await wartetBis(() => seite.isVisible('#erinnerung')); // sofort nach dem Beenden
    await bild('s4-erinnerung');
    await setzeLetzte(6);
    assert.equal(await erinnert(), false);
    await setzeLetzte(8);
    assert.equal(await erinnert(), true);
    await seite.click('#erinnerung a');
    await zurSicherung();
    await seite.evaluate(() => {
      window.matchMedia = () => ({ matches: true });
      navigator.canShare = () => true;
      navigator.share = async () => { throw new DOMException('', 'AbortError'); };
    });
    await seite.click('#si-ausgeben');
    await wartetBis(async () => /Abgebrochen/.test(await seite.textContent('#si-hinweis')));
    await seite.evaluate(() => { navigator.share = async ({ files }) => { window.geteilt = files[0].name; }; });
    await seite.click('#si-ausgeben');
    await wartetBis(async () => /weitergegeben/.test(await seite.textContent('#si-hinweis')));
    assert.match(await seite.evaluate(() => window.geteilt), /\.txt$/);
    await seite.click('nav >> text=Training');
    assert.equal(await erinnert(), false);
  });

  await schritt('Sicherung bei 320 bis 430 px: kein Querlauf, Tippflächen ab 48 px, zweites Fenster gesperrt', async () => {
    const fehler = [];
    await zweiTrainings();
    const { text } = await gibDateiAus();
    await raeumeAuf();
    for (const [breite, hoehe] of [[320, 568], [375, 667], [430, 932]]) {
      await seite.setViewportSize({ width: breite, height: hoehe });
      await zurSicherung();
      for (const teil of ['seite', 'vorschau']) {
        if (teil === 'vorschau') { await waehle(seite, text); await seite.waitForSelector('#si-ja'); }
        const m = await masse(seite);
        if (m.quer > 0 || m.tipp < 48) fehler.push(`${breite} ${teil}: ${JSON.stringify(m)}`);
        await bild(`s5-${breite}-${teil}`);
      }
      await seite.click('#si-nein');
    }
    await seite.setViewportSize({ width: 375, height: 700 });
    const zweite = await oeffne('#sicherung');
    await zweite.waitForSelector('#fenster button');
    await zweite.waitForFunction(() => document.querySelector('#si-inhalt').inert);
    await zweite.close();
    assert.deepEqual(fehler, []);
  });

  await schritt('Zweites Fenster: Beenden, Verwerfen und Ordnen sind dort nicht offen', async () => {
    await raeumeAuf();
    await beginne();
    for (const ziel of ['#beenden', '#verwerfen', '#ordnen', '#einstellen']) {
      const zweite = await oeffne(ziel);
      await zweite.waitForSelector('#fenster button');
      await zweite.waitForSelector('#training:not([hidden]) .lauf');
      await zweite.close();
    }
  });

  await schritt('Neue Seiten bei 320 bis 430 px: kein Querlauf, Tippflächen ab 48 px, Haupttaste sichtbar', async () => {
    const fehler = [];
    for (const [breite, hoehe] of [[320, 568], [375, 667], [430, 932]]) {
      await seite.setViewportSize({ width: breite, height: hoehe });
      await raeumeAuf();
      await beginne();
      await nimm('ueberkopf-trizepsdruecken-kurzhantel');
      await trage('102,25', '8'); await hake();
      await trage('100', '8');
      await nimm('bulgarische-kniebeuge-kurzhantel');
      await zahl('kg').fill('20');
      await altere(30);
      await seite.reload();
      const pruefe = async (name, taste) => {
        const m = await masse(seite);
        if (m.quer > 0 || m.tipp < 48) fehler.push(`${breite} ${name}: ${JSON.stringify(m)}`);
        const unten = taste && await seite.evaluate((w) => document.querySelector('nav').getBoundingClientRect().top - document.querySelector(w).getBoundingClientRect().bottom, taste);
        if (taste && (unten < 0 || unten > 24)) fehler.push(`${breite} ${name}: Haupttaste ${unten}`);
        await bild(`u7-${breite}-${name}`);
      };
      await seite.waitForSelector('#vergessen:not([hidden])');
      await pruefe('vergessen', '#vergessen .haupt');
      await seite.click('#vergessen-beenden'); await istDa('beenden');
      await pruefe('beenden', '#beenden .haupt');
      await seite.click('#beenden >> text=Training verwerfen'); await istDa('verwerfen');
      await pruefe('verwerfen', '#verwerfen .haupt');
      await seite.click('#verwerfen .haupt');
      await seite.click('#fortsetzen');
      await pruefe('training', '.lauf .haupt');
      await seite.click('.pausenuhr >> text=Weiter');
      await seite.click('.pausenwahl'); await istDa('einstellen');
      await pruefe('einstellen');
      await seite.click('#einstellen .zurueck');
      await seite.click('.lauf >> text=Übersicht'); await istDa('ordnen');
      await seite.locator('#ordnen-uebungen button').last().click();
      await pruefe('ordnen');
      await seite.click('#ordnen-tauschen'); await istDa('uebungen');
      await pruefe('tauschen');
    }
    await seite.setViewportSize({ width: 375, height: 700 });
    await raeumeAuf();
    assert.deepEqual(fehler, []);
  });

  await schritt('Training bei 320 bis 430 px: nichts verdeckt, kein Querlauf, Tippflächen ab 48 px, nichts springt', async () => {
    // Alles über der Haken-Taste muss ohne Wischen zu sehen sein.
    const verdeckt = () => seite.evaluate(() => {
      const oben = document.querySelector('.lauf .haupt').getBoundingClientRect().top;
      return [...document.querySelectorAll('.satzteil *, .lauf .status')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().bottom > oben + 0.5)
        .map((e) => `${e.className || e.tagName}: ${e.textContent}`);
    });
    const lage = () => seite.evaluate(() => [...document.querySelectorAll('.lauf button, .lauf input')].filter((e) => e.checkVisibility()).map((e) => { const r = e.getBoundingClientRect(); return [r.top, r.height]; }));
    const fehler = [];
    for (const [breite, hoehe] of [[320, 568], [360, 640], [375, 667], [430, 932]]) {
      await seite.setViewportSize({ width: breite, height: hoehe });
      await raeumeAuf();
      await beginne();
      const abstand = await seite.evaluate(() => document.querySelector('nav').getBoundingClientRect().top - document.querySelector('.lauf .haupt').getBoundingClientRect().bottom);
      if (abstand < 0 || abstand > 24) fehler.push(`${breite}: leer, Abstand zu den Reitern ${abstand}`);
      for (const id of ['bankdruecken-langhantel', 'klimmzuege-obergriff', 'unterarmstuetz', 'ueberkopf-trizepsdruecken-kurzhantel']) {
        await nimm(id);
        await haupt().click(); // Pflichtfeld markiert
        const m = await masse(seite);
        if (m.quer > 0 || m.tipp < 48) fehler.push(`${breite} ${id}: ${JSON.stringify(m)}`);
        for (const v of await verdeckt()) fehler.push(`${breite} ${id} verdeckt: ${v}`);
        await bild(`t12-${breite}-${id}`);
        // Mit laufender und mit abgelaufener Pause darf ebenso nichts verdeckt sein.
        if (id === 'klimmzuege-obergriff') {
          await zahl('wdh').fill('8'); await hake();
          for (const zeit of [0, 200]) {
            await stelleVor(zeit);
            const p = await masse(seite);
            if (p.quer > 0 || p.tipp < 48) fehler.push(`${breite} Pause ${zeit}: ${JSON.stringify(p)}`);
            for (const v of await verdeckt()) fehler.push(`${breite} Pause ${zeit} verdeckt: ${v}`);
            await bild(`t13-${breite}-pause-${zeit}`);
          }
          await seite.click('.pausenuhr >> text=Weiter');
        }
      }
      // Die längste Notiz bei der Übung mit den meisten Zeilen
      await nimm('klimmzuege-obergriff');
      await seite.click('.pausenwahl'); await istDa('einstellen');
      await seite.fill('#notiz', 'Griff eng, Sitz auf 4, Polster ganz oben, Schulter tief unte');
      await seite.click('#einstellen .zurueck'); await istDa('training');
      for (const v of await verdeckt()) fehler.push(`${breite} Notiz und Meldung verdeckt: ${v}`);
      await kachel(2).click(); // die Meldung ist weg, die Notiz steht da
      assert.equal(await seite.isVisible('.lauf .notiz'), true);
      for (const v of await verdeckt()) fehler.push(`${breite} Notiz verdeckt: ${v}`);
      await bild(`t14-${breite}-notiz`);
      await seite.evaluate(async () => (await import(new URL('js/speicher.js', document.baseURI))).speicher.setzeEinstellungen({ jeUebung: {} }));
      await nimm('ueberkopf-trizepsdruecken-kurzhantel');
      const vorher = await lage();
      await zahl('kg').click();
      for (const zeichen of '102,25') {
        await seite.keyboard.type(zeichen);
        assert.deepEqual(await lage(), vorher, `${breite}: beim Tippen springt etwas`);
        assert.equal(await zahl('kg').evaluate((e) => e === document.activeElement), true);
      }
      if (!await zahl('kg').evaluate((e) => e.scrollWidth <= e.clientWidth)) fehler.push(`${breite}: 102,25 abgeschnitten`);
    }
    await seite.setViewportSize({ width: 375, height: 700 });
    await raeumeAuf();
    assert.deepEqual(fehler, []);
  });

  // --- Workouts ---------------------------------------------------------------------
  teil = 'workouts';
  const plaene = (s = seite) => s.evaluate(async () => (await import(new URL('js/speicher.js', document.baseURI))).speicher.lesePlaene());
  const liste = (s = seite) => s.locator('#workout-liste b').allTextContents();
  const inWorkout = () => seite.locator('#wo-uebungen b').allTextContents();
  const oeffneWorkout = async (id) => { await seite.click(`[data-workout="${id}"] + a`); await istDa('workout'); };
  const starteWorkout = async (id) => { await seite.click(`[data-workout="${id}"]`); await seite.waitForSelector('.lauf'); await seite.waitForTimeout(550); };
  const nimmInsWorkout = async (id) => {
    await seite.locator('#wo-inhalt button').filter({ hasText: 'Übung hinzufügen', visible: true }).click();
    await istDa('uebungen');
    await seite.click(`#treffer [data-id="${id}"]`);
    await istDa('workout');
  };
  const legeAn = async (name) => {
    await seite.click('#workouts >> text=Neues Workout');
    await istDa('workout-neu');
    await seite.fill('#wn-name', name);
    await seite.click('#wn-form .haupt');
  };
  const PUSH = ['Bankdrücken', 'Kurzhantel-Schrägbankdrücken', 'Schulterdrücken mit Kurzhanteln', 'Butterfly', 'Seitheben', 'Trizepsdrücken mit Seil'];

  await schritt('Workouts: ein Tipp startet, Doppeltipp hakt nichts ab, beim nächsten Mal stehen die Werte grau da', async () => {
    await raeumeAuf();
    assert.deepEqual(await liste(), ['Push', 'Pull', 'Beine', 'Oberkörper', 'Unterkörper', 'Ganzkörper']);
    assert.equal(await seite.textContent('[data-workout="push"] span'), 'Brust, Schultern, Arme');
    assert.equal(await seite.textContent('[data-workout="beine"] span'), '6 Übungen');
    await bild('w1-start');
    // Wo die Liste war, liegen danach Tasten des Trainings. Der zweite Tipp zählt nicht.
    await seite.evaluate(() => {
      const taste = document.querySelector('[data-workout="push"]');
      taste.click();
      taste.click();
      window.tipper = setInterval(() => document.querySelectorAll('.lauf .haupt, .lauf .zeile button').forEach((t) => t.click()), 40);
    });
    await seite.waitForSelector('.lauf');
    await seite.waitForTimeout(300);
    await seite.evaluate(() => clearInterval(window.tipper));
    const t = await laufendes();
    assert.deepEqual([t.name, t.planId, t.uebungen.length], ['Push', 'push', 6]);
    assert.ok(t.uebungen.every((u) => u.saetze.length === 3 && u.saetze.every((s) => !s.fertig && s.kg === null && s.wdh === null)));
    assert.equal(await seite.textContent('#start-fehler'), '');
    assert.equal(await seite.textContent('.lauf h2'), 'Bankdrücken');
    assert.equal(await seite.evaluate(() => document.activeElement.className), 'haupt');
    await seite.waitForTimeout(550);
    await seite.click('.lauf .art');
    await trage('40', '10'); await hake();
    await trage('80', '8'); await hake(2);
    await bild('w2-training');
    await beende();
    assert.deepEqual((await fertige()).map((f) => [f.name, f.planId, f.uebungen.length]), [['Push', 'push', 1]]);
    await starteWorkout('push');
    const zweites = await laufendes();
    assert.deepEqual(zweites.uebungen.map((u) => u.saetze.map((s) => s.art[0]).join('')), ['ann', 'nnn', 'nnn', 'nnn', 'nnn', 'nnn']);
    assert.deepEqual([await grau('kg'), await grau('wdh')], ['40', '10']);
    await kachel(1).click();
    assert.deepEqual([await grau('kg'), await grau('wdh')], ['80', '8']);
    assert.deepEqual(await plaene(), []); // Starten allein ändert kein Workout
  });

  await schritt('Workouts: Übungen löschen, zurückholen, ordnen und hinzufügen, nach dem Neuladen gleich', async () => {
    await raeumeAuf();
    await oeffneWorkout('push');
    assert.deepEqual(await inWorkout(), PUSH);
    assert.equal(await seite.textContent('nav [aria-current]'), 'Training');
    await bild('w3-workout');
    const loesche = async (name) => { await seite.click(`[aria-label="${name} löschen"]`); await seite.waitForTimeout(550); };
    await loesche('Butterfly');
    await loesche('Bankdrücken');
    await bild('w4-geloescht');
    await seite.click('#wo-hinweis button');
    assert.match(await seite.textContent('#wo-hinweis'), /Bankdrücken ist wieder da\.Auch Butterfly zurückholen/);
    await seite.click('#wo-hinweis button');
    assert.deepEqual(await inWorkout(), PUSH);
    await loesche('Butterfly');
    await seite.click('[aria-label="Seitheben nach oben"]');
    assert.equal(await seite.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Seitheben nach oben');
    // Nachsehen, was eine Übung ist, und zurück.
    await seite.click('#wo-uebungen a >> text=Seitheben');
    await istDa('uebung');
    assert.equal(await seite.textContent('#titel-uebung'), 'Seitheben');
    assert.equal(await seite.locator('#uebung-nehmen').count(), 0);
    await seite.click('#uebung .zurueck');
    await istDa('workout');
    // Auswählen, einmal über das „i“.
    await seite.click('#wo-uebung-dazu');
    await istDa('uebungen');
    assert.equal(await seite.textContent('nav [aria-current]'), 'Training');
    await seite.fill('#suchtext', 'dips');
    await seite.click('[aria-label="Dips ansehen"]');
    await istDa('uebung');
    await seite.click('#uebung .zurueck');
    await istDa('uebungen');
    await seite.click('[aria-label="Dips ansehen"]');
    await seite.click('#uebung-nehmen');
    await istDa('workout');
    assert.match(await seite.textContent('#wo-hinweis'), /^Dips ist dabei\./);
    await bild('w5-dazu');
    await nimmInsWorkout('dips-barren');
    assert.match(await seite.textContent('#wo-hinweis'), /^Dips ist schon dabei\./);
    const soll = ['Bankdrücken', 'Kurzhantel-Schrägbankdrücken', 'Seitheben', 'Schulterdrücken mit Kurzhanteln', 'Trizepsdrücken mit Seil', 'Dips'];
    assert.deepEqual(await inWorkout(), soll);
    await wartetBis(async () => (await plaene())[0]?.uebungen.at(-1).uebungId === 'dips-barren');
    await seite.reload();
    await seite.waitForSelector('#workout:not([hidden]) #wo-uebungen li');
    assert.deepEqual(await inWorkout(), soll);
    // Auch nach dem Neuladen mitten in der Auswahl landet die Übung im richtigen Workout.
    await seite.click('#wo-uebung-dazu');
    await istDa('uebungen');
    await seite.reload();
    await seite.click('#treffer [data-id="butterfly-maschine"]');
    await istDa('workout');
    assert.deepEqual(await inWorkout(), [...soll, 'Butterfly']);
    await seite.click('#wo-los');
    await seite.waitForSelector('#training:not([hidden]) .lauf');
    await wartetBis(async () => (await laufendes())?.uebungen.length === 7);
    assert.equal((await laufendes()).uebungen[2].uebungId, 'seitheben-kurzhantel');
  });

  await schritt('Workouts: eigenes anlegen, Name bleibt Text, eigene Übung mittendrin, umbenennen, löschen nach Rückfrage', async () => {
    await raeumeAuf();
    await legeAn('  ');
    assert.match(await seite.textContent('#wn-fehler'), /Namen/);
    await seite.fill('#wn-name', 'push');
    await seite.click('#wn-form .haupt');
    assert.equal(await seite.textContent('#wn-fehler'), '„Push“ gibt es schon.');
    await bild('w6-neu');
    const boese = '<img src=x onerror=alert(1)>';
    await seite.fill('#wn-name', boese);
    await seite.click('#wn-form .haupt');
    await istDa('workout');
    assert.equal(await seite.textContent('#titel-workout'), boese);
    await bild('w7-leer');
    // Ohne Übung startet nichts, der Tipp in der Liste führt hinein.
    await seite.click('#workout .zurueck');
    await istDa('training');
    assert.equal((await liste()).at(-1), boese);
    assert.equal(await seite.locator('#workout-liste img').count(), 0);
    await seite.locator('#workout-liste button').last().click();
    await istDa('workout');
    assert.equal(await laufendes(), null);
    await nimmInsWorkout('latzug-eng');
    await seite.click('#wo-uebung-dazu');
    await seite.fill('#suchtext', 'Zugmaschine');
    await seite.click('#neu-oeffnen');
    await seite.selectOption('#neu-muskel', 'ruecken');
    await seite.click('#neu button');
    await istDa('workout');
    assert.deepEqual(await inWorkout(), ['Latzug eng', 'Zugmaschine']);
    await seite.click('#wo-inhalt summary');
    await seite.fill('#wo-name', 'Pull');
    assert.match(await seite.textContent('#wo-name-klage'), /„Pull“ gibt es schon.*Gespeichert bleibt/);
    await seite.fill('#wo-name', '');
    assert.match(await seite.textContent('#wo-name-klage'), /Namen/);
    await seite.fill('#wo-name', 'Pull kurz');
    assert.equal(await seite.textContent('#wo-name-klage'), '');
    await wartetBis(async () => (await plaene())[0].name === 'Pull kurz');
    await seite.goBack();
    await seite.goto(`http://127.0.0.1:${port}${UNTERORDNER}`);
    await seite.waitForSelector('#workout-liste');
    assert.equal((await liste()).at(-1), 'Pull kurz');
    await starteWorkout((await plaene())[0].id);
    const t = await laufendes();
    assert.deepEqual([t.name, t.uebungen.length], ['Pull kurz', 2]);
    await trage('50', '10'); await hake(); await beende();
    // Löschen: ein Doppeltipp auf „Workout löschen“ bestätigt nicht gleich mit.
    await oeffneWorkout(t.planId);
    await seite.click('#wo-loeschen');
    await istDa('workout-loeschen');
    await seite.evaluate(() => document.querySelector('#wl-ja').click());
    await seite.waitForTimeout(550);
    assert.equal((await plaene()).length, 1);
    await bild('w8-loeschen');
    await seite.click('#wl-nein');
    await istDa('workout');
    await seite.click('#wo-loeschen');
    await istDa('workout-loeschen');
    await seite.waitForTimeout(550);
    await seite.click('#wl-ja');
    await istDa('training');
    assert.equal(await seite.textContent('#start-hinweis'), 'Pull kurz gelöscht.');
    assert.deepEqual([(await plaene()).length, (await liste()).length], [0, 6]);
    assert.deepEqual((await fertige()).map((f) => f.name), ['Pull kurz']); // der Verlauf bleibt
    await seite.goBack();
    await seite.waitForTimeout(200);
    assert.equal(await seite.isVisible('#titel-wl'), false);
  });

  await schritt('Workouts: Reihenfolge bleibt, ein gelöschtes mitgeliefertes kommt nur auf Wunsch zurück', async () => {
    await raeumeAuf();
    await seite.click('#wo-ordnen');
    await istDa('workouts-ordnen');
    await seite.click('[aria-label="Beine nach oben"]');
    await seite.click('[aria-label="Beine nach oben"]');
    assert.equal(await seite.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Beine nach unten');
    assert.equal(await seite.isVisible('#wr-geloeschte'), false);
    await bild('w9-ordnen');
    await seite.click('#workouts-ordnen .zurueck');
    await seite.waitForTimeout(200);
    await seite.reload();
    await seite.waitForSelector('#workout-liste button');
    assert.deepEqual((await liste()).slice(0, 3), ['Beine', 'Push', 'Pull']);
    await oeffneWorkout('pull');
    await seite.click('[aria-label="Latzug breit löschen"]');
    await seite.click('#wo-loeschen');
    await istDa('workout-loeschen');
    assert.match(await seite.textContent('#wl-text'), /holst du das mitgelieferte Workout zurück/);
    await seite.waitForTimeout(550);
    await seite.click('#wl-ja');
    await istDa('training');
    await seite.reload();
    await seite.waitForSelector('#workout-liste button');
    assert.deepEqual(await liste(), ['Beine', 'Push', 'Oberkörper', 'Unterkörper', 'Ganzkörper']);
    await seite.click('#wo-ordnen');
    await istDa('workouts-ordnen');
    assert.equal(await seite.textContent('#wr-geloeschte-text'), 'Gelöscht: Pull');
    await bild('w10-zurueckholen');
    await seite.click('#wr-zurueckholen');
    await wartetBis(async () => !(await seite.isVisible('#wr-geloeschte')));
    await seite.click('#workouts-ordnen .zurueck');
    await istDa('training');
    assert.equal((await liste()).includes('Pull'), true);
    assert.equal(await seite.textContent('[data-workout="pull"] span'), 'Rücken, Schultern, Arme');
  });

  await schritt('Workouts: neben laufendem Training startet keines, Speicherfehler, Unbekanntes, zweites Fenster', async () => {
    await raeumeAuf();
    await beginne();
    const lauf = (await laufendes()).id;
    await seite.goto(`http://127.0.0.1:${port}${UNTERORDNER}#workout/push`);
    await istDa('workout');
    await seite.click('#wo-los');
    await wartetBis(async () => /läuft schon/.test(await seite.textContent('#wo-fehler')));
    assert.equal((await laufendes()).id, lauf);
    await seite.evaluate(async () => {
      const { speicher } = await import(new URL('js/speicher.js', document.baseURI));
      window.echt = speicher.speicherePlan;
      speicher.speicherePlan = async () => { throw new Error('Der Speicher auf dem Handy ist voll.'); };
    });
    await seite.click('[aria-label="Butterfly löschen"]');
    await wartetBis(async () => /Nicht gespeichert.*voll/.test(await seite.textContent('#wo-fehler')));
    await seite.evaluate(async () => { (await import(new URL('js/speicher.js', document.baseURI))).speicher.speicherePlan = window.echt; });
    await seite.click('#wo-hinweis button');
    await wartetBis(async () => (await seite.textContent('#wo-fehler')) === '');
    for (const falsch of ['#workout/gibt-es-nicht', '#workout/%E0%A4%A', '#workout', '#workout-loeschen/x', '#workout-uebung/x', '#workout-anleitung/x/y']) {
      await seite.goto(`http://127.0.0.1:${port}${UNTERORDNER}${falsch}`);
      await wartetBis(async () => await seite.isVisible('#laufendes') && (await seite.evaluate(() => location.hash)) === '#training');
    }
    await raeumeAuf();
    await oeffneWorkout('push');
    const zweite = await oeffne('#workout-uebung/push');
    await zweite.waitForSelector('#fenster button');
    await zweite.waitForSelector('#workout:not([hidden]) #wo-uebungen li');
    assert.equal(await zweite.evaluate(() => document.querySelector('#wo-inhalt').inert), true);
    await seite.click('[aria-label="Butterfly löschen"]');
    await wartetBis(async () => (await plaene()).length === 1);
    await zweite.click('#fenster button');
    await zweite.waitForFunction(() => document.querySelectorAll('#wo-uebungen li').length === 5);
    await zweite.close();
    await seite.waitForSelector('#fenster:empty', { state: 'attached' });
  });

  await schritt('Workouts in der Sicherung: auf leerem Gerät alles gleich, Vorschau nennt sie, Datei aus Fassung 1 geht', async () => {
    await raeumeAuf();
    await oeffneWorkout('push');
    await seite.click('[aria-label="Butterfly löschen"]');
    await seite.click('#workout .zurueck');
    await legeAn('Mein <b>Tag');
    await istDa('workout');
    await nimmInsWorkout('dips-barren');
    await wartetBis(async () => (await plaene()).some((p) => p.uebungen[0]?.uebungId === 'dips-barren'));
    const { text } = await gibDateiAus();
    const alt = await allesVon(seite);
    delete alt.einstellungen.letzteSicherung;
    await raeumeAuf();
    assert.deepEqual((await allesVon(seite)).plaene, []);
    await seite.evaluate(async () => { // Hier steht Push anders als in der Datei.
      const { speicher } = await import(new URL('js/speicher.js', document.baseURI));
      const { WORKOUTS } = await import(new URL('js/workouts.js', document.baseURI));
      await speicher.speicherePlan({ ...WORKOUTS[0], name: 'Push hier' });
    });
    await seite.reload();
    await zurSicherung();
    await waehle(seite, text);
    await seite.waitForSelector('#si-ja');
    assert.match(await seite.textContent('#si-inhalt-liste'), /2 Workouts, selbst angelegt oder geändert/);
    assert.match(await seite.textContent('#si-folge'), /^Neu dazu kommt 1 Workout\. .*1 Workout steht hier anders/);
    await bild('w11-vorschau');
    await seite.click('#si-ja');
    await wartetBis(async () => (await seite.textContent('#si-hinweis')) === 'Eingespielt: 1 Workout.');
    await seite.click('nav >> text=Training');
    assert.deepEqual([(await liste())[0], (await liste()).at(-1)], ['Push hier', 'Mein <b>Tag']);
    await raeumeAuf();
    await zurSicherung();
    await waehle(seite, text);
    await seite.click('#si-ja');
    await wartetBis(async () => /^Eingespielt/.test(await seite.textContent('#si-hinweis')));
    const neu = await allesVon(seite);
    assert.deepEqual([neu.plaene, neu.einstellungen.workoutFolge], [alt.plaene, alt.einstellungen.workoutFolge]);
    // Fassung 1 kannte keine Workouts. Einspielen lässt die hiesigen stehen.
    const eins = JSON.parse(text);
    Object.assign(eins, { version: 1 });
    eins.daten.plaene = [];
    delete eins.daten.einstellungen.workoutFolge;
    eins.daten.trainings = [{ id: 'alt1', name: 'Von früher', planId: null, start: 1000, ende: 2000, status: 'fertig', notiz: '', uebungen: [{ uebungId: BANK, pauseSek: 90, notiz: '', saetze: [{ id: 's1', art: 'normal', kg: 60, wdh: 8, sek: null, fertig: true, fertigUm: 1500 }] }] }];
    await waehle(seite, JSON.stringify(eins));
    await seite.click('#si-ja');
    await wartetBis(async () => (await seite.textContent('#si-hinweis')) === 'Eingespielt: 1 Training.');
    assert.deepEqual((await allesVon(seite)).plaene, alt.plaene);
    assert.deepEqual((await fertige()).map((f) => f.name), ['Von früher']);
  });

  await schritt('Workouts bei 320 bis 430 px: kein Querlauf, Tippflächen ab 48 px, Starttaste sichtbar', async () => {
    const fehler = [];
    for (const [breite, hoehe] of [[320, 568], [375, 667], [430, 932]]) {
      await seite.setViewportSize({ width: breite, height: hoehe });
      await raeumeAuf();
      const pruefe = async (name, taste) => {
        const m = await masse(seite);
        if (m.quer > 0 || m.tipp < 48) fehler.push(`${breite} ${name}: ${JSON.stringify(m)}`);
        const unten = taste && await seite.evaluate((w) => document.querySelector('nav').getBoundingClientRect().top - document.querySelector(w).getBoundingClientRect().bottom, taste);
        if (taste && (unten < 0 || unten > 24)) fehler.push(`${breite} ${name}: Haupttaste ${unten}`);
        await bild(`w12-${breite}-${name}`);
      };
      await legeAn('Donaudampfschifffahrtsgesellschaft am Dienstagabend');
      await istDa('workout');
      await pruefe('leer', '#wo-los');
      await nimmInsWorkout('ueberkopf-trizepsdruecken-kurzhantel');
      await seite.click('#workout .zurueck');
      await pruefe('liste');
      await seite.locator('#workout-liste button').last().scrollIntoViewIfNeeded();
      await pruefe('liste-unten');
      await oeffneWorkout('unterkoerper');
      await pruefe('workout', '#wo-los');
      await seite.click('#wo-uebungen button >> nth=2');
      await seite.click('#wo-inhalt summary');
      await seite.fill('#wo-name', '');
      // Weder die Meldung noch die Starttaste liegt auf dem Feld, in das getippt wird.
      const frei = await seite.evaluate(() => { const r = document.querySelector('#wo-name').getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.bottom - 6)?.id; });
      if (frei !== 'wo-name') fehler.push(`${breite}: Namensfeld verdeckt von ${frei}`);
      await pruefe('geloescht');
      await seite.locator('#wo-name').blur();
      await pruefe('danach', '#wo-los');
      await seite.click('#wo-loeschen'); await istDa('workout-loeschen');
      await pruefe('loeschen', '#wl-nein');
      await seite.waitForTimeout(550);
      await seite.click('#wl-ja'); await istDa('training');
      await seite.click('#wo-ordnen'); await istDa('workouts-ordnen');
      await pruefe('ordnen');
      await seite.locator('#wr-zurueckholen').scrollIntoViewIfNeeded();
      await pruefe('ordnen-unten');
      await seite.click('#workouts-ordnen .zurueck');
      await seite.click('#workouts >> text=Neues Workout'); await istDa('workout-neu');
      await pruefe('neu', '#wn-form .haupt');
    }
    await seite.setViewportSize({ width: 375, height: 700 });
    await raeumeAuf();
    assert.deepEqual(fehler, []);
  });

  if (process.env.NUR && process.env.TEIL !== 'geruest') await raeumeAuf(); // Übersprungene Schritte räumen nicht auf.
  teil = 'geruest';
  await schritt('Browser zu, Server aus, Browser neu: App startet', async () => {
    await browser.close();
    await serverAus();
    await browserAn();
    seite = await oeffne();
    assert.equal(await stand(seite), 'Stand 1/1');
    assert.equal(await seite.evaluate(() => getComputedStyle(document.body).backgroundColor + getComputedStyle(document.documentElement).backgroundColor), 'rgba(0, 0, 0, 0)rgb(18, 33, 28)');
    assert.equal(await seite.evaluate(async () => (await document.fonts.load('16px Lexend')).length), 1);
    assert.equal(await seite.evaluate(async () => (await fetch('symbole/symbol-192.png')).ok), true);
  });
  await schritt('Ohne Verbindung: auch mit ?zusatz, index.html und unbekannter Seite', async () => {
    for (const zusatz of ['?a=1#b', 'index.html', 'gibt-es-nicht']) {
      const zweite = await oeffne(zusatz);
      assert.equal(await zweite.textContent('#titel-training'), 'Stand 1', zusatz);
      await zweite.close();
    }
  });

  await schritt('Ohne Verbindung: Gerätetest öffnet, zurück geht es zu „Mehr“', async () => {
    const s = await oeffne('#mehr');
    await s.click('#mehr a[href="testseite.html"]');
    await s.waitForSelector('html[data-bereit]');
    await s.click('.zurueck');
    assert.equal(await s.isVisible('#titel-mehr'), true);
    await s.close();
  });

  await serverAn();
  const vorherige = fassung;
  fassung = neueFassung(2);
  await schritt('Neue Fassung während eines Trainings: keine Meldung, kein Neuladen', async () => {
    await markiere(seite);
    await wechsel(seite);
    await suche(seite);
    assert.equal(await seite.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration()).waiting)), true);
    assert.equal(await meldung(seite), '');
    assert.equal(await unberuehrt(seite), true);
  });
  await schritt('Nach dem Training: Meldung, weiter kein Neuladen von selbst', async () => {
    await wechsel(seite);
    await warteAufMeldung(seite);
    assert.match(await meldung(seite), /Neue Fassung bereit/);
    await seite.waitForTimeout(500);
    assert.equal(await unberuehrt(seite), true);
    assert.ok((await speicher(seite)).includes(eigener(vorherige)));
  });
  await schritt('Neuladen von Hand ohne Tipp auf die Meldung: alte Fassung bleibt, Meldung wieder da', async () => {
    await seite.reload();
    await warteAufMeldung(seite);
    assert.equal(await stand(seite), 'Stand 1/1');
  });

  let zweites;
  await schritt('Tipp: neue Fassung ganz da, nur eigener alter Speicher weg, fremde bleiben', async () => {
    zweites = await oeffne();
    await warteAufMeldung(zweites);
    await markiere(zweites);
    await seite.click('#meldung button');
    await seite.waitForTimeout(300);
    assert.match(await meldung(seite), /Wird geladen/);
    await seite.waitForFunction(() => document.body.dataset.skript === '2', null, { timeout: 5000 });
    assert.equal(await stand(seite), 'Stand 2/2');
    assert.equal(await meldung(seite), '');
    assert.deepEqual((await speicher(seite)).sort(), [...FREMD, eigener(fassung)].sort());
    assert.equal(await seite.evaluate(async () => (await (await (await caches.open('anderes-projekt-v1')).match('/fremd')).text())), 'fremd');
  });
  await schritt('Zweites Fenster lädt nicht von selbst neu, erst nach eigenem Tipp', async () => {
    assert.equal(await unberuehrt(zweites), true);
    await zweites.click('#meldung button');
    await zweites.waitForFunction(() => document.body.dataset.skript === '2', null, { timeout: 5000 });
    await zweites.close();
  });
  await schritt('Neue Fassung läuft auch ohne Verbindung', async () => {
    await serverAus();
    await seite.reload();
    assert.equal(await stand(seite), 'Stand 2/2');
    await serverAn();
  });

  neueFassung(3);
  await schritt('Eine Datei fehlt auf dem Server: alte Fassung bleibt vollständig, keine Meldung', async () => {
    gesperrt.add('css/app.css');
    await suche(seite);
    assert.equal(await meldung(seite), '');
    gesperrt.clear();
    await serverAus();
    await seite.reload();
    assert.equal(await stand(seite), 'Stand 2/2');
    await serverAn();
  });
  await schritt('Training beginnt genau nach dem Tipp: kein Neuladen, Meldung erst danach wieder', async () => {
    await suche(seite);
    await warteAufMeldung(seite);
    await markiere(seite);
    // Erst wenn die neue Fassung wirklich gilt, würde neu geladen. Darauf warten.
    await seite.evaluate(async (probe) => {
      const { speicher } = await import(new URL('js/speicher.js', document.baseURI));
      const { waiting } = await navigator.serviceWorker.getRegistration();
      const gilt = new Promise((f) => waiting.addEventListener('statechange', () => waiting.state === 'activated' && f()));
      document.querySelector('#meldung button').click();
      await speicher.starteTraining(probe);
      window.probeMeldung.auffrischen();
      await gilt;
    }, PROBE);
    await seite.waitForTimeout(500);
    assert.equal(await unberuehrt(seite), true);
    assert.equal(await meldung(seite), '');
    await wechsel(seite);
    await warteAufMeldung(seite);
    await seite.click('#meldung button');
    await seite.waitForFunction(() => document.body.dataset.skript === '3', null, { timeout: 5000 });
  });

  await schritt('Manifest: lesbar, Kennung ist der eigene Ordner', async () => {
    const cdp = await browser.newCDPSession(seite);
    const { errors } = await cdp.send('Page.getAppManifest');
    assert.deepEqual(errors, []);
    const { appId } = await cdp.send('Page.getAppId');
    assert.equal(appId, `http://127.0.0.1:${port}${UNTERORDNER}`);
    const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
    // „in-incognito“ meldet Edge nur, weil es hier ferngesteuert läuft.
    assert.deepEqual(installabilityErrors.filter((f) => f.errorId !== 'in-incognito'), []);
  });

  // Kein Sollwert, sondern eine Beobachtung: So arbeitet der Browser.
  neueFassung(4);
  await suche(seite);
  await wechsel(seite);
  await seite.close();
  await browser.close();
  await browserAn();
  seite = await oeffne();
  console.log(`Beobachtung App ganz geschlossen, ohne Tipp wieder geöffnet: ${await stand(seite)} (vorher Stand 3/3)`);
  await schritt('Die neue Fassung übernimmt das laufende Training', async () => {
    assert.equal(await stand(seite), 'Stand 4/4');
    const laufendes = await seite.evaluate(async () => (await import(new URL('js/speicher.js', document.baseURI))).speicher.leseLaufendes());
    assert.deepEqual(laufendes, PROBE);
  });

  console.log(`Anfragen außerhalb des Unterordners: ${JSON.stringify([...new Set(anfragen.filter((p) => !p.startsWith(UNTERORDNER)))])}`);
  teil = 'immer';
  await schritt('Keine Fehler in der Konsole', async () => {
    // Die gesperrte Datei und der ausgeschaltete Server gehören zur Prüfung.
    assert.deepEqual([...new Set(konsole)].filter((z) => !/404|ERR_CONNECTION_REFUSED|ERR_FAILED/.test(z)), []);
  });
} finally {
  await browser?.close().catch(() => {});
  if (server?.listening) await serverAus();
  for (const ordner of [kopie, profil]) rmSync(ordner, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
console.log(fehlgeschlagen ? `${fehlgeschlagen} fehlgeschlagen` : 'alles geht');
process.exitCode = fehlgeschlagen ? 1 : 0;
