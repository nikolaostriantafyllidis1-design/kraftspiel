export function zeigeOffline(element) {
  // „ready“ meldet sich erst, wenn wirklich alle Dateien auf dem Gerät liegen.
  navigator.serviceWorker?.ready.then(() => {
    element.textContent = 'Bereit. Die App startet auch ohne Verbindung.'
  })
}
