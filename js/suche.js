// Übungssuche: reine Funktion, ohne Bildschirm, Datenbank und Uhr.

const nachName = new Intl.Collator('de', { numeric: true });

// Zerlegt einen Text in Wörter. Jedes Wort gibt es in zwei Schreibweisen:
//   schlicht: ä → a, ß → ss             „Bankdrücken“  → bankdrucken
//   kurz:     zusätzlich ae/oe/ue → a/o/u „Bankdruecken“ → bankdrucken
// Die schlichte bleibt nötig, damit „er“ auch „Quer“ findet (kurz: „qur“).
function woerter(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replaceAll('ß', 'ss')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((schlicht) => ({ schlicht, kurz: schlicht.replace(/([aou])e/g, '$1') }));
}

// 0 = am Wortanfang, 1 = mittendrin, Infinity = kein Treffer
function stelle(ziele, gesucht) {
  let beste = Infinity;
  for (const ziel of ziele) {
    for (const form of ['schlicht', 'kurz']) {
      const pos = ziel[form].indexOf(gesucht[form]);
      if (pos === 0) return 0;
      if (pos > 0) beste = 1;
    }
  }
  return beste;
}

// Je kleiner, desto besser. Jedes gesuchte Wort muss vorkommen, sonst null.
function bewerte(uebung, gesuchte, geraete) {
  const name = woerter(uebung.name);
  const suchworte = [...(uebung.suchworte ?? []), geraete[uebung.geraet]].flatMap(woerter);
  let mittendrin = 0;
  let nurSuchwort = 0;
  for (const gesucht of gesuchte) {
    const imName = stelle(name, gesucht);
    const imSuchwort = stelle(suchworte, gesucht);
    const beste = Math.min(imName, imSuchwort);
    if (beste === Infinity) return null;
    mittendrin += beste;
    if (imSuchwort < imName) nurSuchwort += 1;
  }
  return { mittendrin, nurSuchwort };
}

/**
 * Sucht Übungen und gibt eine neue, sortierte Liste zurück. Die Eingabe bleibt unverändert.
 *
 * Reihenfolge: zuletzt benutzte, Hauptmuskel vor weiteren Muskeln (nur mit Filter),
 * Wortanfang vor mittendrin, Name vor Suchwort, Name nach Alphabet, ID.
 *
 * @param {object[]} uebungen { id, name, muskel, weitereMuskeln[], archiviert, suchworte[] }
 * @param {string} text Sucheingabe. Ohne Buchstaben und Ziffern gilt sie als leer.
 * @param {object} [wahl]
 * @param {string|string[]} [wahl.muskel] nur Übungen für diesen Muskel oder einen davon, leer = alle
 * @param {string[]} [wahl.zuletzt] IDs zuletzt benutzter Übungen, jüngste zuerst
 * @param {object} [wahl.geraete] Gerätenamen je Kennung, sie gelten wie Suchworte
 */
export function suche(uebungen, text, { muskel, zuletzt = [], geraete = {} } = {}) {
  const gesuchte = woerter(text);
  const muskeln = [muskel].flat().filter(Boolean);
  const treffer = [];
  for (const uebung of uebungen) {
    if (uebung.archiviert) continue;
    const haupt = !muskeln.length || muskeln.includes(uebung.muskel);
    if (!haupt && !uebung.weitereMuskeln?.some((m) => muskeln.includes(m))) continue;
    const wertung = bewerte(uebung, gesuchte, geraete);
    if (!wertung) continue;
    const platz = zuletzt.indexOf(uebung.id);
    treffer.push({
      uebung,
      platz: platz < 0 ? zuletzt.length : platz,
      nebenmuskel: haupt ? 0 : 1,
      ...wertung,
    });
  }
  treffer.sort((a, b) =>
    a.platz - b.platz ||
    a.nebenmuskel - b.nebenmuskel ||
    a.mittendrin - b.mittendrin ||
    a.nurSuchwort - b.nurSuchwort ||
    nachName.compare(a.uebung.name, b.uebung.name) ||
    (a.uebung.id < b.uebung.id ? -1 : a.uebung.id > b.uebung.id ? 1 : 0));
  return treffer.map((t) => t.uebung);
}

/**
 * Übungen für denselben Hauptmuskel wie `uebung`, die ähnlichsten zuerst (Regel 17):
 * möglichst dieselben helfenden Muskeln, dann zuletzt benutzte, dann nach Alphabet.
 */
export function aehnliche(uebung, uebungen, { ausser = [], zuletzt = [] } = {}) {
  const hier = uebung.weitereMuskeln ?? [];
  const naehe = ({ weitereMuskeln: dort = [] }) => {
    const alle = new Set([...hier, ...dort]).size;
    const gemeinsam = dort.filter((m) => hier.includes(m)).length;
    // Der wichtigste helfende Muskel steht vorn und zählt etwas mehr.
    return (alle ? gemeinsam / alle : 1) + (hier[0] === dort[0] ? 0.1 : 0);
  };
  const platz = ({ id }) => (zuletzt.includes(id) ? zuletzt.indexOf(id) : zuletzt.length);
  return uebungen
    .filter((u) => !u.archiviert && u.id !== uebung.id && u.muskel === uebung.muskel && !ausser.includes(u.id))
    .sort((a, b) => naehe(b) - naehe(a) || platz(a) - platz(b) || nachName.compare(a.name, b.name));
}
