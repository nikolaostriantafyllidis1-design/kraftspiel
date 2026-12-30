// Seite „Sicherung“ unter „Mehr“: ausgeben, einspielen, dazu die Erinnerung auf der Startseite.
import { erinnerungFaellig, erstelleSicherung, fasseZusammen, fuehreZusammen, gibAus, leseDatei, pruefeSicherung, spieleEin } from '../sicherung.js'
import { speicher } from '../speicher.js'
import { saetzeText } from './teile.js'

const feld = (id) => document.getElementById(id)
const TAG = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })
const TAG_UND_ZEIT = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' })
const trainingsText = (zahl) => (zahl === 1 ? '1 Training' : `${zahl} Trainings`)
const uebungenText = (zahl) => (zahl === 1 ? '1 eigene Übung' : `${zahl} eigene Übungen`)
const workoutsText = (zahl) => (zahl === 1 ? '1 Workout' : `${zahl} Workouts`)
const reihe = new Intl.ListFormat('de', { type: 'conjunction' })
// Zum Beispiel „2 Trainings, 1 eigene Übung und 1 Workout“
const dazuText = ({ trainings, uebungen, workouts }) =>
  reihe.format([trainings && trainingsText(trainings), uebungen && uebungenText(uebungen), workouts && workoutsText(workouts)].filter(Boolean))

export function sicherungsansicht({ beiEingespielt }) {
  const hinweis = feld('si-hinweis')
  const fehler = feld('si-fehler')
  const ausgeben = feld('si-ausgeben')
  const datei = feld('si-datei')
  const einspielen = feld('si-ja')
  let bestand = null // schon gelesen, denn das Teilen-Menü öffnet sich nur unmittelbar im Tipp
  let geprueft = null
  let gelesen = 0

  const melde = (text, grund = '') => {
    hinweis.textContent = text
    fehler.textContent = grund
  }

  function verwirf() {
    geprueft = null
    gelesen++
    feld('si-vorschau').hidden = true
    feld('si-wahl').hidden = false
    datei.value = ''
  }

  // Liest den Stand und zeigt ihn. Gilt auch für die Erinnerung auf der Startseite.
  async function lade() {
    try {
      bestand = await speicher.leseAlles()
    } catch (grund) {
      bestand = null
      ausgeben.disabled = true
      fehler.textContent = grund.message
      return
    }
    const { trainings, uebungen, plaene, einstellungen } = bestand
    const letzte = einstellungen.letzteSicherung ?? null
    const laeuft = trainings.some((t) => t.status === 'laeuft')
    const leer = !trainings.length && !uebungen.length && !plaene.length
    ausgeben.disabled = leer
    feld('si-stand').textContent = letzte ? `Letzte Sicherung: ${TAG_UND_ZEIT.format(letzte)} Uhr.` : leer ? 'Noch gibt es nichts zu sichern.' : 'Du hast noch nie gesichert.'
    datei.disabled = laeuft
    feld('si-laeuft').hidden = !laeuft
    feld('mehr-sicherung').textContent = letzte ? `Zuletzt am ${TAG.format(letzte)}` : 'Trainings als Datei ausgeben und wieder einspielen'
    feld('erinnerung').hidden = !erinnerungFaellig(trainings, letzte, Date.now())
    feld('erinnerung-text').textContent = letzte ? `Letzte Sicherung am ${TAG.format(letzte)}.` : 'Deine Trainings sind noch nicht gesichert.'
  }

  ausgeben.addEventListener('click', async () => {
    const jetzt = Date.now()
    const sicherung = erstelleSicherung(bestand, jetzt)
    ausgeben.disabled = true
    melde('')
    try {
      const { weg } = await gibAus(sicherung)
      if (weg === 'abgebrochen') return melde('Abgebrochen, es wurde nichts gesichert.')
      // Lässt sich die Datei nicht vollständig einspielen, gilt sie nicht als Sicherung.
      if (sicherung.warnung) return melde('', sicherung.warnung)
      await speicher.setzeEinstellungen({ letzteSicherung: jetzt })
      melde(weg === 'geteilt' ? 'Sicherung weitergegeben.' : 'Sicherung gespeichert. Sieh kurz bei deinen Downloads nach, ob sie da ist.')
    } catch (grund) {
      melde('', grund.message)
    } finally {
      ausgeben.disabled = false
      await lade()
    }
  })

  datei.addEventListener('change', async () => {
    const [gewaehlt] = datei.files
    if (!gewaehlt) return
    const nr = ++gelesen
    melde('')
    const inhalt = await leseDatei(gewaehlt)
    const ergebnis = inhalt.ok ? pruefeSicherung(inhalt.text) : inhalt
    await lade()
    if (nr !== gelesen) return
    datei.value = '' // damit dieselbe Datei noch einmal gewählt werden kann
    if (!ergebnis.ok) return melde('', `${ergebnis.grund} Es wurde nichts geändert.`)
    if (!bestand) return
    geprueft = ergebnis
    zeigeVorschau()
  })

  function zeigeVorschau() {
    const z = fasseZusammen(geprueft)
    const { neu, anders, andereWorkouts } = fuehreZusammen(bestand, geprueft)
    const summe = neu.trainings + neu.uebungen + neu.workouts
    const nichtsNeues = !summe
    const zeilen = [
      `Sicherung vom ${TAG_UND_ZEIT.format(z.erstelltUm)} Uhr`,
      z.trainings ? `${trainingsText(z.trainings)} mit ${saetzeText(z.saetze).replace('Sätze', 'Sätzen')}, ${TAG.format(z.von)}${TAG.format(z.von) === TAG.format(z.bis) ? '' : ` bis ${TAG.format(z.bis)}`}` : 'Kein fertiges Training',
      z.laufendes && 'Ein laufendes Training, es läuft danach hier weiter',
      z.eigeneUebungen && uebungenText(z.eigeneUebungen),
      z.workouts && `${workoutsText(z.workouts)}, selbst angelegt oder geändert`,
      z.weggelassen && 'Einige Angaben kennt diese App nicht, sie fallen weg',
    ]
    feld('si-inhalt-liste').replaceChildren(...zeilen.filter(Boolean).map((text) => Object.assign(document.createElement('li'), { textContent: text })))
    feld('si-folge').textContent = [
      nichtsNeues ? 'Das ist alles schon da.' : `Neu dazu ${summe === 1 ? 'kommt' : 'kommen'} ${dazuText(neu)}. Was schon da ist, bleibt.`,
      anders + andereWorkouts && `${reihe.format([anders && trainingsText(anders), andereWorkouts && workoutsText(andereWorkouts)].filter(Boolean))} ${anders + andereWorkouts === 1 ? 'steht' : 'stehen'} hier anders als in der Datei. Es gilt, was hier steht.`,
    ].filter(Boolean).join(' ')
    einspielen.hidden = nichtsNeues
    feld('si-nein').textContent = nichtsNeues ? 'Schließen' : 'Abbrechen'
    feld('si-vorschau').hidden = false
    feld('si-wahl').hidden = true
    const titel = feld('si-vorschau-titel')
    titel.focus({ preventScroll: true })
    titel.scrollIntoView({ block: 'nearest' })
  }

  feld('si-nein').addEventListener('click', verwirf)
  einspielen.addEventListener('click', async () => {
    if (!geprueft || einspielen.disabled) return
    einspielen.disabled = true
    const ergebnis = await spieleEin(geprueft, speicher)
    einspielen.disabled = false
    verwirf()
    if (!ergebnis.ok) return melde('', ergebnis.grund)
    melde(`Eingespielt: ${dazuText(ergebnis.neu)}.`)
    await beiEingespielt()
  })

  return {
    lade,
    zeige(adresse) {
      if (adresse !== '#sicherung') {
        verwirf()
        melde('')
      }
      if (adresse === '#sicherung' || adresse === '#mehr') lade()
    },
  }
}
