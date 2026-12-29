// Gemeinsame Logik der drei Muster: Sätze, Vorschläge, Haken, Pausenuhr.
// Nur zum Ausprobieren, gespeichert wird nichts.
const Muster = (() => {
  const text = (zahl) => (zahl == null ? '' : String(zahl).replace('.', ','))

  const uebung = (name, geraet, pauseSek, schritt, letztesMal, heute = []) => ({
    name, geraet, pauseSek, schritt,
    saetze: letztesMal.map(([kg, wdh, art = 'normal'], i) => ({
      art, alt: { kg, wdh },
      kg: heute[i] ? text(heute[i][0]) : '',
      wdh: heute[i] ? text(heute[i][1]) : '',
      fertig: Boolean(heute[i]),
    })),
  })

  const uebungen = [
    uebung('Bankdrücken', 'Langhantel', 90, 2.5,
      [[40, 10, 'aufwaermen'], [82.5, 7], [82.5, 6], [82.5, 6]],
      [[40, 10], [82.5, 8], [82.5, 7]]),
    uebung('Schrägbank mit Kurzhanteln', 'kg je Hantel', 90, 2, [[26, 10], [26, 9], [26, 8]]),
    uebung('Trizepsdrücken am Kabel', 'Kabelzug', 60, 2.5, [[30, 12], [30, 11], [27.5, 10]]),
  ]

  const start = Date.now() - 24 * 60000
  const beobachter = []
  const melde = () => beobachter.forEach((f) => f())

  // --- Eingabe -------------------------------------------------------------
  const muster = { kg: /^\d{1,3}([.,]\d{1,2})?$/, wdh: /^[1-9]\d{0,2}$/ }
  const gueltig = (feld, wert) => muster[feld].test(wert.trim())

  const vorschlag = (u, i, feld) => {
    const s = u.saetze[i]
    if (s.alt) return text(s.alt[feld])
    const darueber = u.saetze.slice(0, i).reverse().find((x) => x.art === s.art)
    return darueber ? darueber[feld] : ''
  }

  // Leert man ein Feld nur, um es neu zu füllen, kommt der Haken zurück.
  const setze = (u, i, feld, wert) => {
    const s = u.saetze[i]
    s[feld] = wert
    const voll = gueltig('kg', s.kg) && gueltig('wdh', s.wdh)
    if (s.fertig && !voll) { s.fertig = false; s.warFertig = true }
    else if (s.warFertig && voll) { s.fertig = true; s.warFertig = false }
    melde()
  }
  const verlassen = (u, i) => { u.saetze[i].warFertig = false }

  const schritt = (u, i, feld, richtung) => {
    const s = u.saetze[i]
    const jetzt = Number((s[feld] || vorschlag(u, i, feld) || '0').replace(',', '.')) || 0
    const weite = feld === 'kg' ? u.schritt : 1
    const neu = Math.min(999, Math.max(feld === 'kg' ? 0 : 1, jetzt + richtung * weite))
    setze(u, i, feld, text(Math.round(neu * 100) / 100))
  }

  const FEHLER = {
    kg: 'Gewicht bitte als Zahl von 0 bis 999,99, höchstens zwei Stellen nach dem Komma.',
    wdh: 'Wiederholungen bitte als ganze Zahl von 1 bis 999.',
  }

  // --- Haken ---------------------------------------------------------------
  let letzterHaken = 0
  // Liefert die Felder, die noch fehlen. Leere Liste: alles gut.
  const haken = (u, i) => {
    if (Date.now() - letzterHaken < 500) return [] // Doppeltipp trifft sonst den nächsten Satz
    const s = u.saetze[i]
    if (s.fertig) {
      s.fertig = false
      if (pause && pause.quelle === s) pauseStopp()
      letzterHaken = Date.now()
      melde()
      return []
    }
    const werte = {}
    const fehlt = ['kg', 'wdh'].filter((f) => {
      werte[f] = s[f].trim() || vorschlag(u, i, f)
      return !gueltig(f, werte[f])
    })
    if (fehlt.length) { hinweis(FEHLER[fehlt[0]]); return fehlt }
    Object.assign(s, werte, { fertig: true })
    tonVorbereiten()
    pauseStart(u.pauseSek, s)
    melde()
    letzterHaken = Date.now() // erst jetzt: den Ton vorzubereiten dauert beim ersten Mal bis zu 200 ms
    return []
  }

  const wechsleArt = (u, i) => {
    const s = u.saetze[i]
    s.art = s.art === 'normal' ? 'aufwaermen' : 'normal'
    melde()
  }
  const nummer = (u, i) =>
    u.saetze[i].art === 'aufwaermen' ? 'W' : String(u.saetze.slice(0, i + 1).filter((s) => s.art === 'normal').length)

  // Nächster offener Satz ab einer Stelle, sonst der erste offene überhaupt.
  const naechster = (abU = 0, abI = 0) => {
    const alle = uebungen.flatMap((u, a) => u.saetze.map((s, b) => ({ s, a, b })))
    const offen = alle.filter((x) => !x.s.fertig)
    const treffer = offen.find((x) => x.a > abU || (x.a === abU && x.b >= abI)) || offen[0]
    return treffer ? [treffer.a, treffer.b] : null
  }

  // --- Pausenuhr: gerechnet wird immer mit dem Endzeitpunkt ----------------
  let pause = null
  const pauseBeobachter = []
  const pauseStart = (sek, quelle, schonVorbei = 0) => {
    pause = { ende: Date.now() + (sek - schonVorbei) * 1000, dauer: sek, quelle, gemeldet: false }
    zeigePause()
  }
  const pauseStopp = () => { pause = null; zeigePause() }
  const pausePlus = (sek) => {
    if (!pause) return
    pause.ende = Math.max(Date.now(), pause.ende) + sek * 1000
    pause.dauer = Math.max(pause.dauer, (pause.ende - Date.now()) / 1000)
    if (pause.ende > Date.now()) pause.gemeldet = false
    zeigePause()
  }
  const zeigePause = () => {
    let bild = { zustand: 'aus', rest: 0, anteil: 0, uhr: '' }
    if (pause) {
      const rest = Math.max(0, Math.ceil((pause.ende - Date.now()) / 1000))
      bild = {
        zustand: rest ? 'laeuft' : 'vorbei', rest,
        anteil: Math.max(0, Math.min(1, (pause.ende - Date.now()) / 1000 / pause.dauer)),
        uhr: `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`,
      }
      if (!rest && !pause.gemeldet) { pause.gemeldet = true; signal() }
    }
    pauseBeobachter.forEach((f) => f(bild))
  }
  setInterval(zeigePause, 200)
  document.addEventListener('visibilitychange', zeigePause)

  // --- Ton: Browser erlauben ihn erst nach einem Tippen --------------------
  let klang = null
  const tonVorbereiten = () => {
    try { klang = klang || new AudioContext(); klang.resume() } catch { /* Bildsignal reicht */ }
  }
  const signal = () => {
    if (navigator.vibrate && klang) navigator.vibrate([250, 120, 250])
    if (!klang) return
    ;[0, 0.3].forEach((versatz) => {
      const ton = klang.createOscillator(), laut = klang.createGain()
      const t = klang.currentTime + versatz
      ton.frequency.value = 880
      laut.gain.setValueAtTime(0.0001, t)
      laut.gain.exponentialRampToValueAtTime(0.35, t + 0.02)
      laut.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
      ton.connect(laut).connect(klang.destination)
      ton.start(t); ton.stop(t + 0.25)
    })
  }

  // --- Kleinkram für alle drei ---------------------------------------------
  const HAKEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5.5 5.5L20 6.5" fill="none" stroke="currentColor" stroke-width="3.4"/></svg>'
  const letztes = (s) => (s.alt ? `${text(s.alt.kg)} × ${s.alt.wdh}` : '–')
  const dauer = () => `${Math.floor((Date.now() - start) / 60000)} min`

  let uhrHinweis
  const hinweis = (satz) => {
    let el = document.getElementById('hinweis')
    if (!el) {
      el = Object.assign(document.createElement('div'), { id: 'hinweis' })
      el.setAttribute('role', 'status')
      document.body.append(el)
    }
    el.textContent = satz
    el.hidden = false
    clearTimeout(uhrHinweis)
    uhrHinweis = setTimeout(() => { el.hidden = true }, 3500)
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-spaeter]')) hinweis('Das kommt in der App. Im Muster ohne Funktion.')
  })

  const starte = () => { pauseStart(90, uebungen[0].saetze[2], 22); melde() }

  return {
    uebungen, vorschlag, gueltig, setze, verlassen, schritt, haken, wechsleArt, nummer, naechster,
    pausePlus, pauseStopp, letztes, dauer, starte, HAKEN,
    beobachte: (f) => beobachter.push(f), beobachtePause: (f) => pauseBeobachter.push(f),
  }
})()
