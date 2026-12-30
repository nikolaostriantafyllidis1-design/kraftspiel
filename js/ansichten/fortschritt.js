// Reiter „Fortschritt“: Überblick, Seite je Übung und der Vergleich nach dem Training.
// Der Überblick steht unter #fortschritt, eine Übung unter #fortschritt-uebung/<Kennung>.
import { beginnVor, bestwerte, entwicklung, insgesamt, maximum, reiheVon, verdichte, vergleichMitLetztem, waehlbareZeitraeume } from '../fortschritt.js'
import { speicher } from '../speicher.js'
import { diagramm, miniKurve, tausender } from './kurve.js'
import { bau, satzText, zahlText } from './teile.js'

const feld = (id) => document.getElementById(id)
const VORSILBE = '#fortschritt-uebung/'
const TAG = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', year: 'numeric' })
const KURZ = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short' })
const MONAT = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' })
const MONAT_KURZ = new Intl.DateTimeFormat('de-DE', { month: 'short', year: 'numeric' })

const GRUPPEN = { staerker: 'Stärker', gleich: 'Gleich', schwaecher: 'Schwächer', anders: 'Nicht vergleichbar', offen: 'Noch zu wenig Daten' }
const PFEILE = { staerker: '↗', gleich: '→', schwaecher: '↘' }
const NACHHER = { staerker: 'Besser', gleich: 'Gleich', schwaecher: 'Weniger', anders: 'Anders', neu: 'Zum ersten Mal' }
const MASSE = { trainings: 'Trainings', saetze: 'Sätze', kg: 'Gewicht' }
const trainingsText = (zahl) => (zahl === 1 ? '1 Training' : `${zahl} Trainings`)
const mitEinheit = (satz, art) => (art === 'gewicht' ? `${zahlText(satz.kg)} kg × ${satz.wdh}` : satzText(satz, art))

// Fehlt die Übung in allen Listen, verraten ihre Zahlen die Art.
const artAusSaetzen = (saetze) => (saetze.some((s) => s.sek !== null) ? 'zeit' : saetze.some((s) => s.kg !== null) ? 'gewicht' : 'koerpergewicht')

// Was sich je Übung als Kurve zeigen lässt: Name, Zahl je Training, Text am Punkt.
const hoechster = (saetze, wert) => saetze.reduce((b, s) => (wert(s) > (b ? wert(b) : -Infinity) ? s : b), null)
const KURVEN = {
  gewicht: [
    { id: 'maximum', name: 'Maximum', wert: (s) => maximum(s), text: (s) => `etwa ${zahlText(Math.round(maximum(s)))} kg`, satz: true,
      hinweis: 'Das Gewicht, das du wohl einmal schaffst, geschätzt aus Gewicht und Wiederholungen. Sätze mit mehr als 10 Wiederholungen zählen hier nicht.' },
    { id: 'gewicht', name: 'Gewicht', wert: (s) => s.kg, text: (s) => mitEinheit(s, 'gewicht') },
  ],
  koerpergewicht: [
    { id: 'wdh', name: 'Wiederholungen', wert: (s) => s.wdh, text: (s) => mitEinheit(s, 'koerpergewicht') },
    { id: 'zusatz', name: 'Zusatzgewicht', wert: (s) => (s.kg > 0 ? s.kg : null), text: (s) => `${zahlText(s.kg)} kg zusätzlich × ${s.wdh}` },
  ],
  zeit: [{ id: 'sek', name: 'Sekunden', wert: (s) => s.sek, text: (s) => `${s.sek} Sekunden` }],
}
const BESTWERTE = {
  schwerster: (e) => ['Schwerster Satz', mitEinheit(e.satz, 'gewicht')],
  maximum: (e) => ['Geschätztes Maximum', `etwa ${Math.round(maximum(e.satz))} kg, aus ${satzText(e.satz, 'gewicht')}`],
  abWdh: (e) => [`Mit ${e.abWdh} oder mehr Wdh.`, mitEinheit(e.satz, 'gewicht')],
  wdh: (e) => ['Meiste Wiederholungen', mitEinheit(e.satz, 'koerpergewicht')],
  zusatz: (e) => ['Meistes Zusatzgewicht', `${zahlText(e.satz.kg)} kg × ${e.satz.wdh}`],
  zeit: (e) => ['Längste Zeit', `${e.satz.sek} Sekunden`],
}

export function fortschrittsansicht({ findeUebung }) {
  let trainings = []
  let zeitraum = '3m'
  let mass = 'trainings'
  let kurve = '' // leer: die erste, für die es Zahlen gibt
  let offen = '' // Kennung der Übung, deren Seite zu sehen ist
  let letztesLaden = 0
  let stelle = 0 // wo der Überblick stand, bevor eine Übung aufging

  const nenne = (id) => findeUebung(id)?.name ?? 'Unbekannte Übung'
  const artVon = (id, saetze) => findeUebung(id)?.art ?? artAusSaetzen(saetze)
  const alleSaetze = (id) => trainings.flatMap((t) => t.uebungen.filter((u) => u.uebungId === id).flatMap((u) => u.saetze))

  function tasten(behaelter, wahl, jetzige, waehle) {
    behaelter.replaceChildren(...wahl.map(({ id, name }) => {
      const taste = bau('button', { type: 'button', textContent: name, onclick() {
        waehle(id)
        behaelter.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true })
      } })
      taste.setAttribute('aria-pressed', String(id === jetzige))
      return taste
    }))
  }

  // Liefert den gewählten Zeitraum. Gibt es ihn nicht mehr, weil Trainings gelöscht sind, gilt der übliche.
  function zeichneZeitraeume(behaelter, neu) {
    const wahl = waehlbareZeitraeume(trainings, Date.now())
    if (!wahl.some((z) => z.id === zeitraum)) zeitraum = '3m'
    tasten(behaelter, wahl, zeitraum, (id) => { zeitraum = id; neu() })
    return wahl.find((z) => z.id === zeitraum)
  }

  // --- Überblick ----------------------------------------------------------------
  function zeichneUeberblick() {
    feld('fs-leer').hidden = trainings.length > 0
    feld('fs-inhalt').hidden = !trainings.length
    if (!trainings.length) return
    const { monate } = zeichneZeitraeume(feld('fs-zeitraum'), zeichneUeberblick)
    const beginn = beginnVor(monate, Date.now())
    const drin = trainings.filter((t) => t.start >= beginn)
    const ids = [...new Set(drin.flatMap((t) => t.uebungen.map((u) => u.uebungId)))] // zuletzt gemachte zuerst
    const zeilen = ids.flatMap((id) => {
      const art = artVon(id, alleSaetze(id))
      const reihe = reiheVon(drin, id, art)
      return reihe.length ? [{ id, art, reihe, ...entwicklung(reihe, art) }] : []
    })
    feld('fs-stand').replaceChildren(...['staerker', 'gleich', 'schwaecher'].map((s) => bau('div', {},
      bau('dt', { textContent: GRUPPEN[s].toLowerCase() }), bau('dd', { textContent: `${zeilen.filter((z) => z.stand === s).length} ` }, bau('span', { ariaHidden: 'true', textContent: PFEILE[s] })))))
    zeichneInsgesamt(monate)
    feld('fs-uebungen').replaceChildren(...(zeilen.length ? [] : [bau('p', { textContent: 'In diesem Zeitraum hast du nicht trainiert.' })]),
      ...Object.entries(GRUPPEN).flatMap(([stand, name]) => {
        const passende = zeilen.filter((z) => z.stand === stand)
        return passende.length ? [bau('h3', { textContent: name }), bau('ul', { className: 'liste' }, ...passende.map(zeile))] : []
      }))
  }

  function zeile({ id, art, reihe, vorher, jetzt }) {
    const wert = (r) => (art === 'gewicht' ? r.bester.kg * (1 + Math.min(r.bester.wdh, 10) / 30) : art === 'zeit' ? r.bester.sek : r.bester.wdh)
    return bau('li', {}, bau('a', { href: VORSILBE + encodeURIComponent(id), onclick() { stelle = scrollY; kurve = '' } },
      bau('div', {}, bau('b', { textContent: nenne(id) }),
        bau('span', { textContent: vorher ? `${mitEinheit(jetzt, art)}, vorher ${satzText(vorher, art)}` : mitEinheit(jetzt, art) })),
      ...(reihe.length > 1 ? [miniKurve(reihe.map(wert))] : [])))
  }

  function zeichneInsgesamt(monate) {
    const { jeMonat, anzahl, proWoche, teile } = insgesamt(trainings, monate, Date.now())
    feld('fs-anzahl').textContent = anzahl ? `${trainingsText(anzahl)}, im Schnitt ${zahlText(Math.round(proWoche * 10) / 10)} pro Woche` : 'Kein Training'
    tasten(feld('fs-mass'), Object.entries(MASSE).map(([id, name]) => ({ id, name })), mass, (id) => { mass = id; zeichneInsgesamt(monate) })
    const text = { trainings: trainingsText, saetze: (n) => (n === 1 ? '1 Satz' : `${n} Sätze`), kg: (n) => `${tausender(Math.round(n))} kg bewegt` }[mass]
    const wann = (t) => (jeMonat ? MONAT.format(t.start) : `Woche ab ${KURZ.format(t.start)}`)
    const rand = (t) => (jeMonat ? MONAT_KURZ : KURZ).format(t.start)
    feld('fs-balken').replaceChildren(diagramm({ balken: true, name: `${MASSE[mass]} je ${jeMonat ? 'Monat' : 'Woche'}`,
      punkte: teile.map((t) => ({ y: t[mass], wert: text(t[mass]), wann: wann(t) })), links: rand(teile[0]), rechts: rand(teile.at(-1)) }))
    feld('fs-hinweis').textContent = { trainings: '', saetze: 'Ohne Aufwärmsätze.',
      kg: 'Gewicht mal Wiederholungen, so wie eingetragen, ohne Aufwärmsätze. Mehr heißt nicht gleich stärker: Eine Beinpresse zählt hier viel.' }[mass]
  }

  // --- Eine Übung -----------------------------------------------------------------
  function zeichneUebung() {
    const saetze = alleSaetze(offen)
    const art = artVon(offen, saetze)
    const ganze = reiheVon(trainings, offen, art)
    feld('titel-fu').textContent = findeUebung(offen) || saetze.length ? nenne(offen) : 'Übung'
    feld('fu-leer').hidden = ganze.length > 0
    feld('fu-inhalt').hidden = !ganze.length
    if (!ganze.length) return
    const { monate } = zeichneZeitraeume(feld('fu-zeitraum'), zeichneUebung)
    const beginn = beginnVor(monate, Date.now())
    const reihe = ganze.filter((r) => r.start >= beginn)
    const { stand, vorher, jetzt } = entwicklung(reihe, art)
    feld('fu-stand').replaceChildren(...(!reihe.length ? ['In diesem Zeitraum hast du diese Übung nicht gemacht.'] : [
      bau('b', { textContent: [GRUPPEN[stand], PFEILE[stand]].filter(Boolean).join(' ') }),
      vorher ? `${mitEinheit(jetzt, art)}, vorher ${mitEinheit(vorher, art)}` : mitEinheit(jetzt, art)]))
    zeichneKurve(reihe, art)
    feld('fu-bestwerte').replaceChildren(...bestwerte(ganze, art).map((e) => {
      const [was, wert] = BESTWERTE[e.was](e)
      return zumTraining(e, wert, `${was}, ${TAG.format(e.start)}`)
    }))
    feld('fu-letzte').replaceChildren(...ganze.slice(-5).reverse().map((r) => zumTraining(r, r.saetze.map((s) => satzText(s, art)).join(', '), TAG.format(r.start))))
  }

  const zumTraining = ({ trainingId }, wert, text) => bau('li', {}, bau('a', { href: `#verlauf-training/${encodeURIComponent(trainingId)}` },
    bau('b', { textContent: wert }), bau('span', { textContent: text })))

  function zeichneKurve(reihe, art) {
    const allePunkte = (k) => reihe.flatMap((r) => {
      const satz = hoechster(r.saetze.filter((s) => k.wert(s) !== null), k.wert)
      return satz ? [{ x: r.start, y: Math.round(k.wert(satz) * 10) / 10, wert: k.text(satz), wann: k.satz ? `${satzText(satz, art)} am ${TAG.format(r.start)}` : TAG.format(r.start) }] : []
    })
    const moegliche = KURVEN[art].filter((k) => allePunkte(k).length)
    const gewaehlte = moegliche.find((k) => k.id === kurve) ?? moegliche[0]
    feld('fu-kurven').hidden = moegliche.length < 2
    feld('fu-kurve').hidden = !gewaehlte
    feld('fu-hinweis').textContent = ''
    if (!gewaehlte) return
    tasten(feld('fu-kurven'), moegliche, gewaehlte.id, (id) => { kurve = id; zeichneKurve(reihe, art) })
    const alle = allePunkte(gewaehlte)
    const punkte = verdichte(alle)
    const [erster, letzter] = [punkte[0].x, punkte.at(-1).x]
    const rand = new Date(erster).getFullYear() === new Date(letzter).getFullYear() ? KURZ : MONAT_KURZ
    feld('fu-kurve').replaceChildren(diagramm({ punkte, name: gewaehlte.name, links: rand.format(erster), rechts: rand.format(letzter) }))
    feld('fu-hinweis').textContent = [punkte.length === 1 && 'Ab dem zweiten Training wird daraus eine Kurve.', punkte.length < alle.length && 'Je Monat ein Punkt, der beste.', gewaehlte.hinweis].filter(Boolean).join(' ')
  }

  // --- Nach dem Training (Regel 23) -------------------------------------------------
  function vergissVergleich() {
    feld('vergleich').hidden = true
    feld('vergleich-liste').replaceChildren()
  }

  async function zeigeVergleich(training) {
    const fertige = await speicher.leseFertige().catch(() => null)
    if (!fertige) return
    const einheit = (art) => (art === 'zeit' ? 'Sekunden' : 'Wdh.')
    const zeilen = vergleichMitLetztem(training, fertige, artVon)
    feld('vergleich').hidden = !zeilen.some((z) => z.stand !== 'neu')
    feld('vergleich-liste').replaceChildren(...zeilen.map(({ uebungId, art, stand, jetzt, vorher, dazu, bestwert }) => {
      const [heute, damals] = [mitEinheit(jetzt, art), vorher && satzText(vorher, art)]
      const text = stand === 'neu' || (stand === 'gleich' && satzText(jetzt, art) === damals) ? heute
        : dazu ? `insgesamt ${Math.abs(dazu)} ${einheit(art)} ${dazu > 0 ? 'mehr' : 'weniger'}` : `${heute} statt ${damals}`
      return bau('li', {}, bau('b', { textContent: nenne(uebungId) }), bau('span', { textContent: `${NACHHER[stand]}: ${text}` }),
        ...(bestwert ? [bau('strong', { textContent: 'Neuer Bestwert' })] : []))
    }))
  }

  return {
    vergissVergleich,
    zeigeVergleich,
    async zeige(adresse) {
      // Im Verlauf lässt sich das Training ändern, dann stimmt der Vergleich nicht mehr.
      if (adresse.startsWith('#verlauf')) vergissVergleich()
      const seite = adresse.startsWith(VORSILBE)
      if (!seite && adresse !== '#fortschritt') { stelle = 0; return }
      if (seite) {
        try { offen = decodeURIComponent(adresse.slice(VORSILBE.length)) } catch { offen = '' }
      }
      const nr = ++letztesLaden
      try {
        const fertige = await speicher.leseFertige()
        if (nr !== letztesLaden) return
        trainings = fertige
        feld(seite ? 'fu-fehler' : 'fs-fehler').textContent = ''
      } catch (grund) {
        feld(seite ? 'fu-fehler' : 'fs-fehler').textContent = grund.message
        return
      }
      if (seite) return zeichneUebung()
      zeichneUeberblick()
      scrollTo(0, stelle)
      stelle = 0
    },
  }
}
