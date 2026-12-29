// Meldet „Neue Fassung bereit“ und lädt erst nach einem Tipp neu, nie während eines Trainings.
//
// const meldung = fassungMelden({ behaelter, trainingLaeuft });
//   behaelter       leeres Element, in dem die Meldung erscheint
//   trainingLaeuft  Funktion, die true oder false liefert, auch als Promise. Sie soll in der
//                   Datenbank nachsehen, dann gilt sie auch für ein zweites Fenster.
// meldung.auffrischen() nach jedem Beginn und Ende eines Trainings aufrufen.

const PRUEFABSTAND = 60 * 60 * 1000;

export function fassungMelden({ behaelter, trainingLaeuft }) {
  const dienst = navigator.serviceWorker;
  let registrierung = null;
  let bereit = false;
  let laedt = false;
  let gesteuert = Boolean(dienst?.controller);
  let zuletztGesucht = Date.now();

  behaelter.setAttribute('role', 'status');
  const text = document.createElement('span');
  text.textContent = 'Neue Fassung bereit';
  const knopf = document.createElement('button');
  knopf.type = 'button';
  knopf.addEventListener('click', uebernehmen);

  // Im Zweifel gilt: Es läuft ein Training, also nicht neu laden.
  async function darfNeuLaden() {
    try {
      return !(await trainingLaeuft());
    } catch {
      return false;
    }
  }

  async function auffrischen() {
    const zeigen = bereit && (await darfNeuLaden());
    // Edge braucht zum Umschalten rund eine Sekunde, solange bleibt der Knopf gesperrt.
    knopf.disabled = laedt;
    knopf.textContent = laedt ? 'Wird geladen …' : 'Neu laden';
    if (!zeigen) behaelter.replaceChildren();
    else if (!text.isConnected) behaelter.replaceChildren(text, knopf);
  }

  function melden() {
    bereit = true;
    auffrischen();
  }

  async function uebernehmen() {
    if (laedt) return;
    laedt = true;
    auffrischen();
    if (await umschalten()) return location.reload();
    laedt = false;
    auffrischen();
  }

  async function umschalten() {
    if (!(await darfNeuLaden())) return false;
    // Wartet keine Fassung mehr, hat ein anderes Fenster sie schon übernommen.
    if (registrierung.waiting && !(await aktivieren(registrierung.waiting))) return false;
    // Zwischen Tipp und Neuladen kann ein Training begonnen haben.
    return darfNeuLaden();
  }

  function beobachten(neue) {
    neue?.addEventListener('statechange', () => {
      // Ohne aktive Fassung ist es die allererste Einrichtung und keine Neuigkeit.
      if (neue.state === 'installed' && registrierung.active) melden();
    });
  }

  async function suchen() {
    if (!registrierung || !(await darfNeuLaden())) return;
    zuletztGesucht = Date.now();
    await registrierung.update().catch(() => {}); // ohne Verbindung normal
  }

  async function einrichten() {
    registrierung = await dienst.register(new URL('../sw.js', import.meta.url), { updateViaCache: 'none' });
    if (registrierung.waiting && registrierung.active) melden();
    beobachten(registrierung.installing);
    registrierung.addEventListener('updatefound', () => beobachten(registrierung.installing));
  }

  if (dienst) {
    // Ein anderes Fenster hat umgeschaltet: hier nur melden, nicht von selbst neu laden.
    dienst.addEventListener('controllerchange', () => {
      if (gesteuert) melden();
      gesteuert = true;
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && Date.now() - zuletztGesucht > PRUEFABSTAND) suchen();
    });
    einrichten().catch((fehler) => console.warn('Offline-Speicher nicht eingerichtet:', fehler));
  }

  return { auffrischen, suchen };
}

// true, sobald die Fassung gilt. false, wenn eine noch neuere sie inzwischen ersetzt hat.
function aktivieren(fassung) {
  return new Promise((fertig) => {
    fassung.addEventListener('statechange', () => {
      if (fassung.state === 'activated') fertig(true);
      if (fassung.state === 'redundant') fertig(false);
    });
    fassung.postMessage('neue-fassung-uebernehmen');
  });
}
