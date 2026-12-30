// Pausenuhr (Regel 10) und Bildschirm an (Regel 11).
// Gespeichert wird nur { endeUm, satzId }, nie ein Zähler. Zeiten sind Millisekunden.
import { pausenStand } from './rechnen.js'

const SCHRITT_SEK = 15
const STANDARD_SEK = 90
const HOECHSTENS_SEK = 3600
// Kommt das Ende später an, war die App im Hintergrund oder zu. Dann bleibt der Ton aus.
const PUENKTLICH_MS = 1500

export const alsUhr = (sek) => `${Math.floor(sek / 60)}:${String(sek % 60).padStart(2, '0')}`

// Pause je Übung, in Schritten von 15 Sekunden bis zehn Minuten. 0 heißt: ohne Pause.
export const stellePause = (sek, schritte) => Math.min(Math.max(sek + schritte * SCHRITT_SEK, 0), 600)

// speicher: { lies() → { endeUm, satzId } oder null, schreibe(wert oder null) }, beide dürfen warten lassen.
export function erstellePausenuhr({ behaelter, speicher, ton, jetzt = () => Date.now(), vibriere = (muster) => navigator.vibrate?.(muster), beiFehler = () => {}, beiAnzeige = () => {} }) {
  let pause = null
  let gemeldet = false // Das Ende dieser Pause ist schon angekommen.
  let aenderungen = 0
  let wecker = 0

  const neu = (art, eigenschaften) => Object.assign(document.createElement(art), eigenschaften)
  const zeit = neu('b')
  zeit.setAttribute('role', 'timer')
  const zusatz = neu('span')
  const text = neu('div')
  text.append(zeit, zusatz)
  const minus = neu('button', { type: 'button', textContent: '−15', ariaLabel: '15 Sekunden weniger', onclick: () => verstelle(-SCHRITT_SEK) })
  const plus = neu('button', { type: 'button', textContent: '+15', ariaLabel: '15 Sekunden mehr', onclick: () => verstelle(SCHRITT_SEK) })
  const weiter = neu('button', { type: 'button', textContent: 'Weiter', onclick: () => setze(null) })
  // Wird vorgelesen, sobald die Pause vorbei ist. Die laufende Zeit wird es nicht.
  const ansage = neu('p', { className: 'pausenansage' })
  ansage.setAttribute('role', 'status')
  behaelter.classList.add('pausenuhr')
  behaelter.replaceChildren(text, minus, plus, weiter, ansage)

  async function sichere() {
    try { await speicher.schreibe(pause && { ...pause }) } catch (fehler) { beiFehler(fehler) }
  }

  function setze(neue) {
    if (!pause && !neue) return
    pause = neue
    gemeldet = false
    aenderungen++
    sichere()
    auffrischen()
  }

  function auffrischen() {
    clearTimeout(wecker)
    const nun = jetzt()
    // Wurde die Uhr des Handys zurückgestellt, ist der Endzeitpunkt wertlos.
    if (pause && pause.endeUm - nun > (HOECHSTENS_SEK + 60) * 1000) return setze(null)

    const { laeuft, restSek } = pausenStand(pause?.endeUm ?? null, nun)
    const vorbei = Boolean(pause) && !laeuft
    if (vorbei && !gemeldet) {
      gemeldet = true
      if (nun - pause.endeUm <= PUENKTLICH_MS) {
        ton?.spiele()
        vibriere([400, 200, 400])
      }
    }
    zeichne(vorbei, restSek, nun)
    // Zum nächsten Wechsel der Anzeige wecken, nicht mitzählen.
    if (pause) wecker = setTimeout(auffrischen, laeuft ? (pause.endeUm - nun) % 1000 || 1000 : 1000)
  }

  function zeichne(vorbei, restSek, nun) {
    behaelter.dataset.zustand = !pause ? 'aus' : vorbei ? 'vorbei' : 'laeuft'
    document.documentElement.classList.toggle('pause-vorbei', vorbei)
    minus.hidden = vorbei
    weiter.ariaLabel = vorbei ? 'Weiter, Hinweis schließen' : 'Weiter, Pause überspringen'
    const ansagetext = vorbei ? 'Pause vorbei' : ''
    if (ansage.textContent !== ansagetext) ansage.textContent = ansagetext
    if (!pause) return beiAnzeige('')
    const ueber = Math.max(0, Math.floor((nun - pause.endeUm) / 1000))
    zeit.textContent = vorbei ? 'Pause vorbei' : alsUhr(restSek)
    zusatz.textContent = !vorbei ? 'Pause' : ueber >= 3600 ? 'seit über 1 Stunde' : `seit ${alsUhr(ueber)}`
    beiAnzeige(vorbei ? 'Pause vorbei' : `Pause ${alsUhr(restSek)}`)
  }

  function verstelle(sek) {
    if (!pause) return
    const nun = jetzt()
    // Nach dem Ende zählt plus ab jetzt, nicht ab dem alten Endzeitpunkt.
    const endeUm = Math.min(Math.max(pause.endeUm, nun) + sek * 1000, nun + HOECHSTENS_SEK * 1000)
    // Wer die Pause selbst auf null kürzt, braucht kein Signal.
    setze(endeUm > nun ? { ...pause, endeUm } : null)
  }

  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && auffrischen())
  addEventListener('pageshow', auffrischen)
  // Nach Neuladen oder Rückkehr ist der Ton gesperrt. Der nächste Tipp irgendwo gibt ihn wieder frei.
  document.addEventListener('click', () => pause && ton?.bereite(), true)
  auffrischen()

  return {
    // Mit dem Haken aufrufen, noch im Tipp: Nur dann darf der Browser den Ton freigeben.
    starte({ satzId, pauseSek = STANDARD_SEK }) {
      ton?.bereite()
      setze(pauseSek > 0 ? { endeUm: jetzt() + Math.min(pauseSek, HOECHSTENS_SEK) * 1000, satzId } : null)
    },
    // Stoppt nur die Pause, die genau dieser Haken gestartet hat.
    nimmZurueck(satzId) { if (pause?.satzId === satzId) setze(null) },
    verstelle,
    ueberspringe: () => setze(null),
    laeuftFuer: () => pause?.satzId ?? null,
    // Nur die Anzeige leeren, zum Beispiel wenn ein anderes Fenster weiterarbeitet. Gespeichert bleibt die Pause.
    leere() {
      pause = null
      aenderungen++
      auffrischen()
    },
    // Nach dem Neuladen eines laufenden Trainings. istAbgehakt(satzId) verwirft Pausen ohne Haken.
    async lade(istAbgehakt = () => true) {
      const vorher = aenderungen
      let alte = null
      try { alte = await speicher.lies() } catch (fehler) { beiFehler(fehler) }
      // Wurde inzwischen schon ein Satz abgehakt, gilt dessen Pause.
      if (!alte || aenderungen !== vorher) return
      pause = { endeUm: alte.endeUm, satzId: alte.satzId }
      if (!Number.isFinite(alte.endeUm) || !istAbgehakt(alte.satzId)) return setze(null)
      auffrischen()
    },
  }
}

// --- Ton, entsteht im Browser ----------------------------------------------
// Nichts wird im Voraus geplant: Nach dem Sperren käme ein geplanter Ton verspätet.
export function erstelleTon({ istAn = () => true, Klang = window.AudioContext } = {}) {
  let klang = null
  return {
    // In einem Tipp aufrufen, zuerst beim Trainingsstart: Das erste Mal dauert bis zu 200 ms.
    bereite() {
      try {
        klang ??= new Klang()
        if (klang.state !== 'running') klang.resume().catch(() => {})
      } catch { /* Ohne Ton bleiben Bildsignal und Vibration. */ }
    },
    async spiele() {
      if (!klang || !istAn()) return false
      if (klang.state !== 'running') await Promise.race([klang.resume().catch(() => {}), new Promise((weiter) => setTimeout(weiter, 500))])
      if (klang.state !== 'running') return false
      for (const [ab, hoehe] of [[0, 880], [0.25, 880], [0.5, 1175]]) {
        const start = klang.currentTime + 0.02 + ab
        const quelle = klang.createOscillator()
        const lautstaerke = klang.createGain()
        quelle.type = 'triangle'
        quelle.frequency.value = hoehe
        lautstaerke.gain.setValueAtTime(0, start)
        lautstaerke.gain.linearRampToValueAtTime(0.8, start + 0.01)
        lautstaerke.gain.linearRampToValueAtTime(0, start + 0.2)
        quelle.connect(lautstaerke).connect(klang.destination)
        quelle.start(start)
        quelle.stop(start + 0.21)
      }
      return true
    },
    ruhe() { klang?.suspend().catch(() => {}) },
  }
}

// --- Bildschirm an ---------------------------------------------------------
// Der Browser gibt die Sperre bei jedem Verlassen der App von selbst auf.
export function erstelleWachhalter({ sperre = navigator.wakeLock } = {}) {
  let gewollt = false
  let griff = null
  let unterwegs = false
  let nochmal = false

  async function fordere() {
    if (unterwegs) { nochmal = true; return }
    if (!gewollt || griff || !sperre || document.visibilityState !== 'visible') return
    unterwegs = true
    try {
      const neuer = await sperre.request('screen')
      if (gewollt) {
        griff = neuer
        neuer.addEventListener('release', () => { if (griff === neuer) griff = null })
      } else await neuer.release()
    } catch { /* Bei Stromsparen oder schwachem Akku darf das Handy ablehnen. */ }
    unterwegs = false
    if (nochmal) { nochmal = false; await fordere() }
  }
  document.addEventListener('visibilitychange', fordere)

  return {
    an() { gewollt = true; return fordere() },
    async aus() {
      gewollt = false
      const alter = griff
      griff = null
      await alter?.release()
    },
    haelt: () => Boolean(griff),
  }
}
