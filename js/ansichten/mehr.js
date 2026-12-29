import { speicher } from '../speicher.js'

export function zeigeOffline(element) {
  // „ready“ meldet sich erst, wenn wirklich alle Dateien auf dem Gerät liegen.
  navigator.serviceWorker?.ready.then(() => {
    element.textContent = 'Bereit. Die App startet auch ohne Verbindung.'
  })
}

const DAUER = {
  ja: 'Der Browser räumt deine Daten nicht von selbst weg.',
  nein: 'Der Browser darf deine Daten löschen, wenn der Platz knapp wird. Sicherer ist es, wenn du die App auf dem Startbildschirm installierst.',
  unbekannt: 'Dieser Browser sagt nicht, ob er deine Daten dauerhaft behält.',
}

export async function zeigeDauer(element) {
  element.textContent = DAUER[await speicher.bitteUmDauer()]
}
