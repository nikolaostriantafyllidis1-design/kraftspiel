// Schreibt Dateiliste und Fassung in sw.js. Vor jedem Commit ausführen:
//   ../Heller/node/node.exe werkzeug/fassung.mjs
//   ../Heller/node/node.exe werkzeug/fassung.mjs --pruefen    (ändert nichts)
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Alles im Ordner gehört zur App, außer dem hier und allem, was mit einem Punkt beginnt.
const NICHT_DABEI = new Set(['sw.js', 'test', 'werkzeug', '_config.yml']);
const TEXT = new Set(['html', 'css', 'js', 'mjs', 'json', 'webmanifest', 'svg', 'txt']);
const BINAER = new Set(['png', 'jpg', 'webp', 'ico', 'woff2', 'mp3', 'wav', 'ogg']);

const BLOCK = /(\/\/ <fassung>[^\n]*\n)[\s\S]*?(\/\/ <\/fassung>)/;
const ohneCR = (text) => text.replaceAll('\r\n', '\n');
const summe = (inhalt) => createHash('sha256').update(inhalt).digest('hex');
const endung = (pfad) => pfad.slice(pfad.lastIndexOf('.') + 1).toLowerCase();

/** Pfade aller App-Dateien, immer mit „/“ und immer in derselben Reihenfolge. */
export function dateien(wurzel, unter = '') {
  const pfade = [];
  for (const eintrag of readdirSync(join(wurzel, unter), { withFileTypes: true })) {
    const pfad = unter + eintrag.name;
    if (eintrag.name.startsWith('.') || eintrag.name.endsWith('.md') || NICHT_DABEI.has(pfad)) continue;
    // Umlaute und Leerzeichen machen in Adressen Ärger, Namen mit „_“ am Anfang lässt GitHub Pages weg.
    if (!/^[a-z0-9][a-z0-9._-]*$/i.test(eintrag.name)) throw new Error(`Dateiname nicht erlaubt: ${pfad}`);
    if (eintrag.isDirectory()) {
      pfade.push(...dateien(wurzel, `${pfad}/`));
    } else if (TEXT.has(endung(pfad)) || BINAER.has(endung(pfad))) {
      pfade.push(pfad);
    } else {
      throw new Error(`Unbekannte Dateiart: ${pfad}. In werkzeug/fassung.mjs eintragen oder Datei entfernen.`);
    }
  }
  return pfade.sort();
}

/** sw.js, wie sie sein müsste. Zeilenenden immer LF. */
export function sollInhalt(wurzel) {
  const sw = ohneCR(readFileSync(join(wurzel, 'sw.js'), 'utf8'));
  if (!BLOCK.test(sw)) throw new Error('In sw.js fehlt der Block <fassung>.');

  const liste = dateien(wurzel);
  if (!liste.includes('index.html')) throw new Error('index.html fehlt.');
  const zeilen = liste.map((pfad) => {
    const roh = readFileSync(join(wurzel, pfad));
    return `${pfad} ${summe(TEXT.has(endung(pfad)) ? ohneCR(roh.toString('utf8')) : roh)}`;
  });
  // Auch eine Änderung an sw.js selbst ergibt eine neue Fassung, nur der Block zählt nicht mit.
  zeilen.push(`sw.js ${summe(sw.replace(BLOCK, '$1$2'))}`);
  const fassung = summe(zeilen.join('\n')).slice(0, 12);

  const block = `const FASSUNG = '${fassung}';\nconst DATEIEN = [\n${liste.map((pfad) => `  '${pfad}',\n`).join('')}];\n`;
  return { fassung, liste, inhalt: sw.replace(BLOCK, (_, anfang, ende) => anfang + block + ende) };
}

export function istAktuell(wurzel) {
  return ohneCR(readFileSync(join(wurzel, 'sw.js'), 'utf8')) === sollInhalt(wurzel).inhalt;
}

export function schreiben(wurzel) {
  const soll = sollInhalt(wurzel);
  if (!istAktuell(wurzel)) writeFileSync(join(wurzel, 'sw.js'), soll.inhalt);
  return soll;
}

if (import.meta.main) {
  const wurzel = join(import.meta.dirname, '..');
  if (process.argv.includes('--pruefen')) {
    const aktuell = istAktuell(wurzel);
    console.log(aktuell ? 'sw.js ist aktuell.' : 'sw.js ist veraltet. Bitte werkzeug/fassung.mjs ausführen.');
    process.exitCode = aktuell ? 0 : 1;
  } else {
    const { fassung, liste } = schreiben(wurzel);
    console.log(`Fassung ${fassung}, ${liste.length} Dateien.`);
  }
}
