// Einziger Zugang zur Datenbank. Kein anderes Modul spricht mit IndexedDB.
//
// Jede Funktion liefert ein Versprechen. Es wird erst erfüllt, wenn die Daten wirklich geschrieben sind.
// Geht etwas schief, kommt ein SpeicherFehler mit `code` und einem Satz, den die App anzeigen kann.
// Schreibvorgänge bleiben in der Reihenfolge der Aufrufe, denn jeder beginnt sofort beim Aufruf
// und die Datenbank arbeitet sie nacheinander ab. Der letzte Stand gewinnt.

const ABLAGEN = ['uebungen', 'trainings', 'plaene', 'einstellungen']

export const VORGABEN = { standardpauseSek: 90, ton: true, letzteSicherung: null, laufendePause: null, jeUebung: {}, workoutFolge: [] }

// Schritt 0 führt von nichts zu Fassung 1, Schritt 1 von Fassung 1 zu 2 und so weiter.
// Neue Schritte nur hinten anhängen, alte nie ändern. Ein Schritt wandelt Daten um und löscht keine.
// Ein Schritt mit Anfragen gibt ein Versprechen zurück, das nach seiner letzten Antwort erfüllt ist.
// Erst dann beginnt der nächste. Auf anderes als die Datenbank darf er nicht warten, sonst endet der Vorgang vorher.
// Schlägt ein Schritt fehl, bleibt die alte Fassung samt Daten unverändert.
export const UMWANDLUNGEN = [
  (db) => {
    db.createObjectStore('uebungen', { keyPath: 'id' })
    db.createObjectStore('trainings', { keyPath: 'id' }).createIndex('status', 'status')
    db.createObjectStore('plaene', { keyPath: 'id' })
    db.createObjectStore('einstellungen', { keyPath: 'schluessel' })
  },
]

const TEXTE = {
  voll: 'Der Speicher auf diesem Gerät ist voll. Die letzte Änderung ist nicht gespeichert.',
  gesperrt: 'Die App darf auf diesem Gerät gerade nichts speichern. Privates Fenster? Oder ist die App noch einmal offen?',
  'neuere-fassung': 'Die Daten stammen aus einer neueren Fassung der App. Bitte die App neu laden.',
  'anderes-fenster': 'Die App ist schon in einem anderen Fenster offen. Hier wird nichts gespeichert.',
  'laeuft-schon': 'Es läuft schon ein Training.',
  'laeuft-nicht': 'Dieses Training läuft nicht mehr.',
  'nicht-fertig': 'Dieses Training ist noch nicht beendet.',
  'nicht-gefunden': 'Der Eintrag ist nicht mehr da.',
  'id-vergeben': 'Diesen Eintrag gibt es schon.',
  ungueltig: 'Die Daten sind unvollständig oder beschädigt. Nichts wurde geändert.',
  defekt: 'Speichern oder Laden hat nicht geklappt. Bitte die App neu laden.',
}

const CODES = {
  QuotaExceededError: 'voll',
  SecurityError: 'gesperrt',
  VersionError: 'neuere-fassung',
  ConstraintError: 'id-vergeben',
  DataCloneError: 'ungueltig',
  DataError: 'ungueltig',
}

export class SpeicherFehler extends Error {
  constructor(code, ursache) {
    super(TEXTE[code], { cause: ursache })
    this.name = 'SpeicherFehler'
    this.code = code
  }
}

const alsFehler = (fehler) =>
  fehler instanceof SpeicherFehler ? fehler : new SpeicherFehler(CODES[fehler?.name] ?? 'defekt', fehler)

export const neueId = (vorsilbe = '') => vorsilbe + crypto.randomUUID()

const verlange = (bedingung, code = 'ungueltig') => {
  if (!bedingung) throw new SpeicherFehler(code)
}

const pruefeId = (eintrag) => verlange(typeof eintrag?.id === 'string' && eintrag.id !== '')

const pruefeTraining = (training, ...erlaubt) => {
  pruefeId(training)
  verlange(erlaubt.includes(training.status) && Number.isFinite(training.start) && Array.isArray(training.uebungen))
  verlange(training.status === 'laeuft' || Number.isFinite(training.ende))
}

const pruefeAlles = (daten) => {
  for (const ablage of ['uebungen', 'trainings', 'plaene']) {
    verlange(Array.isArray(daten?.[ablage]))
    daten[ablage].forEach(pruefeId)
    verlange(new Set(daten[ablage].map(({ id }) => id)).size === daten[ablage].length)
  }
  daten.trainings.forEach((training) => pruefeTraining(training, 'laeuft', 'fertig'))
  verlange(daten.trainings.filter((training) => training.status === 'laeuft').length <= 1)
  const { einstellungen } = daten
  verlange(einstellungen !== null && typeof einstellungen === 'object' && !Array.isArray(einstellungen))
}

const nachStart = (a, b) => b.start - a.start
const alsObjekt = (zeilen) => Object.fromEntries(zeilen.map(({ schluessel, wert }) => [schluessel, wert]))

export function erstelleSpeicher({ name = 'fitness-app', umwandlungen = UMWANDLUNGEN, geduldMs = 3000 } = {}) {
  let db = null
  let oeffnung = null
  let fenster = 'ungeprueft' // 'ungeprueft' | 'wartet' | 'frei'
  let uebernimm = () => {}

  const trenne = () => {
    db = null
    oeffnung = null
  }

  const oeffne = () => new Promise((erfuelle, verwirf) => {
    verlange(globalThis.indexedDB, 'gesperrt')
    let uhr = null
    let aufgegeben = false
    let ursache = null
    const anfrage = indexedDB.open(name, umwandlungen.length)
    anfrage.onupgradeneeded = async ({ oldVersion }) => {
      try {
        for (const schritt of umwandlungen.slice(oldVersion)) await schritt(anfrage.result, anfrage.transaction)
      } catch (fehler) {
        ursache = fehler
        anfrage.transaction.abort()
      }
    }
    // Ein Fenster mit alter Fassung hält die Datenbank fest. Es schließt sie meist sofort, sonst aufgeben.
    anfrage.onblocked = () => {
      uhr = setTimeout(() => {
        aufgegeben = true
        verwirf(new SpeicherFehler('gesperrt'))
      }, geduldMs)
    }
    anfrage.onsuccess = () => {
      clearTimeout(uhr)
      const verbindung = anfrage.result
      if (aufgegeben) return verbindung.close()
      // Eine neuere Fassung der App will umbauen: Platz machen.
      verbindung.onversionchange = () => {
        verbindung.close()
        trenne()
      }
      // Das System hat die Verbindung gekappt: Der nächste Zugriff öffnet neu.
      verbindung.onclose = trenne
      erfuelle(verbindung)
    }
    anfrage.onerror = () => {
      clearTimeout(uhr)
      const fehler = ursache ?? anfrage.error
      // Ist das Speichern ausgeschaltet, meldet Edge nur UnknownError mit „denied“ im Text, Firefox InvalidStateError.
      const verboten = !ursache && (fehler?.name === 'InvalidStateError' || /denied/i.test(fehler?.message))
      verwirf(verboten ? new SpeicherFehler('gesperrt', fehler) : fehler)
    }
  })

  // `arbeit(ablage, nach, antworte)`: ablage(name) gibt die Ablage, nach(anfrage, dann) wartet auf eine Antwort,
  // antworte(wert) legt das Ergebnis fest. Ein geworfener Fehler macht den ganzen Vorgang rückgängig.
  const beginne = (verbindung, ablagen, art, arbeit) => {
    // 'strict': erst melden, wenn die Daten auf dem Gerät liegen, nicht nur im Zwischenspeicher.
    const vorgang = verbindung.transaction(ablagen, art, { durability: 'strict' })
    return new Promise((erfuelle, verwirf) => {
      let ergebnis
      let ursache = null
      const versuche = (schritt) => {
        try {
          schritt()
        } catch (fehler) {
          ursache = fehler
          vorgang.abort()
        }
      }
      vorgang.oncomplete = () => erfuelle(ergebnis)
      vorgang.onabort = () => verwirf(alsFehler(ursache ?? vorgang.error))
      const nach = (anfrage, dann) => {
        anfrage.onsuccess = () => versuche(() => dann(anfrage.result))
      }
      versuche(() => arbeit((ablage) => vorgang.objectStore(ablage), nach, (wert) => { ergebnis = wert }))
    })
  }

  const zugriff = async (ablagen, art, arbeit) => {
    if (art === 'readwrite') verlange(fenster !== 'wartet', 'anderes-fenster')
    if (db) {
      try {
        return await beginne(db, ablagen, art, arbeit)
      } catch (fehler) {
        // Nur wenn die Verbindung schon vor dem Beginn tot war, einmal neu öffnen.
        if (fehler.name !== 'InvalidStateError') throw alsFehler(fehler)
        trenne()
      }
    }
    try {
      oeffnung ??= oeffne()
      return await oeffnung.then((verbindung) => {
        db = verbindung
        // Während des Öffnens kann ein anderes Fenster übernommen haben.
        if (art === 'readwrite') verlange(fenster !== 'wartet', 'anderes-fenster')
        return beginne(verbindung, ablagen, art, arbeit)
      })
    } catch (fehler) {
      if (!db) oeffnung = null
      throw alsFehler(fehler)
    }
  }

  const lies = (ablagen, arbeit) => zugriff(ablagen, 'readonly', arbeit)

  // Der Stand beim Aufruf zählt, auch wenn die Datenbank erst noch öffnet und die App derweil weiterändert.
  const schreibe = async (ablagen, daten, pruefe, arbeit) => {
    let kopie
    try {
      pruefe(daten)
      kopie = structuredClone(daten)
    } catch (fehler) {
      throw alsFehler(fehler)
    }
    return zugriff(ablagen, 'readwrite', (ablage, nach, antworte) => arbeit(kopie, ablage, nach, antworte))
  }

  const holeLaufende = (ablage) => ablage('trainings').index('status').getAll('laeuft')

  // Ersetzt oder löscht ein Training nur, wenn es in der Datenbank noch den erwarteten Zustand hat.
  // So kann eine verspätete Änderung kein beendetes oder verworfenes Training wiederbeleben.
  const wennNoch = (status, id, ablage, nach, dann) => nach(ablage('trainings').get(id), (alt) => {
    verlange(alt, 'nicht-gefunden')
    verlange(alt.status === status, status === 'laeuft' ? 'laeuft-nicht' : 'nicht-fertig')
    dann(ablage('trainings'))
  })

  const ersetzeTraining = (training, vorher, nachher) => schreibe(['trainings'], training,
    (daten) => pruefeTraining(daten, nachher),
    (kopie, ablage, nach) => wennNoch(vorher, kopie.id, ablage, nach, (trainings) => trainings.put(kopie)))

  const entferneTraining = (id, vorher) => schreibe(['trainings'], { id }, pruefeId,
    (kopie, ablage, nach) => wennNoch(vorher, id, ablage, nach, (trainings) => trainings.delete(id)))

  return {
    // --- Dauerhaft ---------------------------------------------------------
    // 'ja': Der Browser räumt nicht von selbst auf. 'nein': Er darf bei Platzmangel löschen. 'unbekannt': keine Auskunft.
    async bitteUmDauer() {
      try {
        const lager = navigator.storage
        return (await lager.persisted()) || (await lager.persist()) ? 'ja' : 'nein'
      } catch {
        return 'unbekannt'
      }
    },

    // --- Ein Fenster zur Zeit ------------------------------------------------
    // Einmal beim Start aufrufen, vor allem anderen.
    // beiFrei: Dieses Fenster darf arbeiten. Dann den Stand frisch lesen, das andere kann ihn geändert haben.
    // beiWarten: Ein anderes Fenster ist offen. Sobald es zu ist, folgt beiFrei von selbst.
    // Gibt eine Funktion zurück, die das Fenster wieder abgibt.
    belegeFenster({ beiFrei = () => {}, beiWarten = () => {} } = {}) {
      const starte = () => {
        fenster = 'frei'
        queueMicrotask(beiFrei)
      }
      // Sehr alte Browser kennen keine Web Locks. Dort fehlt nur der Hinweis auf das zweite Fenster.
      if (!navigator.locks) {
        starte()
        return () => {}
      }
      fenster = 'wartet'
      const schloss = `${name}-fenster`
      let zu = false
      let gibAb
      const abgegeben = new Promise((erfuelle) => { gibAb = erfuelle })
      let warten = new AbortController()
      let versuch = 0

      // Bittet um das Schloss und behält es, bis dieses Fenster es abgibt oder ein anderes übernimmt.
      // Liefert false, wenn es gerade nicht frei ist.
      const fordere = async (wahl) => {
        const meiner = ++versuch
        const gilt = () => !zu && meiner === versuch
        let bekommen = false
        try {
          await navigator.locks.request(schloss, wahl, (frei) => {
            if (!frei || !gilt()) return
            bekommen = true
            starte()
            return abgegeben
          })
        } catch (fehler) {
          if (!gilt()) return true
          if (fehler.name !== 'AbortError') starte()
          // Ein anderes Fenster hat übernommen: ab jetzt nichts mehr schreiben und wieder anstellen.
          else if (bekommen) warte()
          return true
        }
        return bekommen
      }
      const warte = () => {
        fenster = 'wartet'
        queueMicrotask(beiWarten)
        warten = new AbortController()
        fordere({ signal: warten.signal })
      }
      uebernimm = () => {
        if (zu || fenster !== 'wartet') return
        // Erst übernehmen, dann das eigene Anstehen beenden: So zählt nur noch der neue Versuch.
        fordere({ steal: true })
        warten.abort()
      }
      fordere({ ifAvailable: true }).then((bekommen) => {
        if (!bekommen && !zu && versuch === 1) warte()
      })
      return () => {
        zu = true
        fenster = 'wartet'
        warten.abort()
        gibAb()
      }
    },

    // Holt das Arbeiten in dieses wartende Fenster. Es folgt beiFrei, im anderen Fenster beiWarten.
    // Was dort schon gespeichert wird, wird noch fertig, erst danach liest dieses Fenster.
    uebernimmFenster: () => uebernimm(),

    // --- Laufendes Training --------------------------------------------------
    leseLaufendes: () => lies(['trainings'], (ablage, nach, antworte) =>
      nach(holeLaufende(ablage), (laufende) => antworte(laufende[0] ?? null))),

    starteTraining: (training) => schreibe(['trainings'], training,
      (daten) => pruefeTraining(daten, 'laeuft'),
      (kopie, ablage, nach) => nach(holeLaufende(ablage), (laufende) => {
        verlange(laufende.length === 0, 'laeuft-schon')
        ablage('trainings').add(kopie)
      })),

    // Nach jeder Änderung aufrufen, ohne auf den vorigen Aufruf zu warten.
    speichereLaufendes: (training) => ersetzeTraining(training, 'laeuft', 'laeuft'),

    // Erwartet das Training mit status 'fertig' und ende. Offene Sätze entfernt die App vorher.
    beendeTraining: (training) => ersetzeTraining(training, 'laeuft', 'fertig'),

    verwerfeLaufendes: (id) => entferneTraining(id, 'laeuft'),

    // --- Fertige Trainings -----------------------------------------------------
    // Das jüngste zuerst.
    leseFertige: () => lies(['trainings'], (ablage, nach, antworte) =>
      nach(ablage('trainings').index('status').getAll('fertig'), (fertige) => antworte(fertige.sort(nachStart)))),

    aendereFertiges: (training) => ersetzeTraining(training, 'fertig', 'fertig'),

    loescheFertiges: (id) => entferneTraining(id, 'fertig'),

    // --- Eigene Übungen --------------------------------------------------------
    // Auch die archivierten, damit der Verlauf ihre Namen kennt.
    leseUebungen: () => lies(['uebungen'], (ablage, nach, antworte) =>
      nach(ablage('uebungen').getAll(), antworte)),

    legeUebungAn: (uebung) => schreibe(['uebungen'],
      { weitereMuskeln: [], ...uebung, id: neueId('eigen-'), archiviert: false },
      (daten) => {
        verlange([daten.name, daten.muskel, daten.geraet].every((wert) => typeof wert === 'string') && daten.name.trim() !== '')
        verlange(['gewicht', 'koerpergewicht', 'zeit'].includes(daten.art))
      },
      (kopie, ablage, nach, antworte) => {
        ablage('uebungen').add(kopie)
        antworte(kopie)
      }),

    // Trainings verweisen auf die id. Der neue Name gilt deshalb auch im alten Verlauf.
    benenneUebungUm: (id, name) => schreibe(['uebungen'], { id, name },
      (daten) => {
        pruefeId(daten)
        verlange(typeof daten.name === 'string' && daten.name.trim() !== '')
      },
      (kopie, ablage, nach, antworte) => nach(ablage('uebungen').get(id), (alt) => {
        verlange(alt, 'nicht-gefunden')
        const neu = { ...alt, name: kopie.name }
        ablage('uebungen').put(neu)
        antworte(neu)
      })),

    archiviereUebung: (id, archiviert = true) => schreibe(['uebungen'], { id, archiviert }, pruefeId,
      (kopie, ablage, nach) => nach(ablage('uebungen').get(id), (alt) => {
        verlange(alt, 'nicht-gefunden')
        ablage('uebungen').put({ ...alt, archiviert })
      })),

    // --- Workouts ----------------------------------------------------------------
    // Nur eigene, geänderte und gelöschte mitgelieferte. Welche mitgeliefert sind, steht in workouts.js.
    lesePlaene: () => lies(['plaene'], (ablage, nach, antworte) => nach(ablage('plaene').getAll(), antworte)),

    speicherePlan: (plan) => schreibe(['plaene'], plan,
      (daten) => {
        pruefeId(daten)
        verlange(typeof daten.name === 'string' && daten.name.trim() !== '' && Array.isArray(daten.uebungen))
      },
      (kopie, ablage) => { ablage('plaene').put(kopie) }),

    // Mehrere in einem Vorgang: alle oder keiner.
    loeschePlaene: (ids) => schreibe(['plaene'], ids, (daten) => verlange(Array.isArray(daten)),
      (kopie, ablage) => { for (const id of kopie) ablage('plaene').delete(id) }),

    // --- Einstellungen -----------------------------------------------------------
    leseEinstellungen: () => lies(['einstellungen'], (ablage, nach, antworte) =>
      nach(ablage('einstellungen').getAll(), (zeilen) => antworte({ ...VORGABEN, ...alsObjekt(zeilen) }))),

    // Nur die genannten ändern, zum Beispiel { ton: false }.
    setzeEinstellungen: (aenderungen) => schreibe(['einstellungen'], aenderungen,
      (daten) => verlange(Object.keys(daten).every((schluessel) => Object.hasOwn(VORGABEN, schluessel))),
      (kopie, ablage) => {
        for (const [schluessel, wert] of Object.entries(kopie)) ablage('einstellungen').put({ schluessel, wert })
      }),

    // --- Sicherung -----------------------------------------------------------------
    // { uebungen: [], trainings: [], plaene: [], einstellungen: {} }, alles vom selben Augenblick.
    leseAlles: () => lies(ABLAGEN, (ablage, nach, antworte) => {
      const daten = {}
      antworte(daten)
      for (const eine of ABLAGEN) {
        nach(ablage(eine).getAll(), (zeilen) => {
          daten[eine] = eine === 'einstellungen' ? alsObjekt(zeilen) : zeilen
        })
      }
    }),

    // Alles oder nichts: Bei jedem Fehler bleibt der alte Stand vollständig erhalten.
    ersetzeAlles: (daten) => schreibe(ABLAGEN, daten, pruefeAlles,
      (kopie, ablage, nach) => nach(holeLaufende(ablage), (laufende) => {
        verlange(laufende.length === 0, 'laeuft-schon')
        for (const eine of ABLAGEN) ablage(eine).clear()
        for (const eine of ['uebungen', 'trainings', 'plaene']) {
          for (const eintrag of kopie[eine]) ablage(eine).add(eintrag)
        }
        for (const [schluessel, wert] of Object.entries(kopie.einstellungen)) {
          ablage('einstellungen').put({ schluessel, wert })
        }
      })),

    schliesse() {
      db?.close()
      trenne()
    },
  }
}

// Der eine Speicher der App. Er öffnet die Datenbank erst beim ersten Zugriff.
export const speicher = erstelleSpeicher()
