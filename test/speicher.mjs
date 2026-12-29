// Prüft js/speicher.js in Edge, ohne Server: Anfragen an https://pruefung.test/ beantwortet dieses Skript selbst.
//   ../Heller/node/node.exe test/speicher.mjs
import { createRequire } from 'node:module'
import { readFile, mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT ?? join(import.meta.dirname, '../../Heller/heller-website/node_modules/playwright'))
const DATEIEN = { '/speicher.js': '../js/speicher.js', '/speicher.html': './speicher.html' }
const ORT = 'https://pruefung.test'
const ordner = await mkdtemp(join(tmpdir(), 'speicher-pruefung-'))
const meldungen = []
let schlecht = 0

const melde = (geht, titel, hinweis = '') => {
  if (!geht) schlecht++
  console.log(`${geht ? 'geht      ' : 'GEHT NICHT'} ${titel}${hinweis ? ` (${hinweis})` : ''}`)
}

const starte = async (profil) => {
  const browser = await chromium.launchPersistentContext(join(ordner, profil), { channel: 'msedge', headless: true })
  await browser.route('**/*', async (weg) => {
    const { origin, pathname } = new URL(weg.request().url())
    if (origin !== ORT) return weg.abort()
    if (pathname === '/leer.html') return weg.fulfill({ contentType: 'text/html', body: '<!doctype html><title>leer</title><link rel="icon" href="data:,">' })
    if (!DATEIEN[pathname]) return weg.fulfill({ status: 404 })
    const contentType = pathname.endsWith('.js') ? 'text/javascript' : 'text/html'
    return weg.fulfill({ contentType, body: await readFile(new URL(DATEIEN[pathname], import.meta.url)) })
  })
  return browser
}

const neueSeite = async (browser, pfad = '/leer.html') => {
  const seite = await browser.newPage()
  seite.on('pageerror', (fehler) => meldungen.push(String(fehler)))
  seite.on('console', (m) => m.type() === 'error' && !m.text().includes('404') && meldungen.push(m.text()))
  await seite.goto(ORT + pfad)
  if (pfad === '/leer.html') await lade(seite)
  return seite
}
const lade = (seite) => seite.evaluate(async () => {
  const { erstelleSpeicher } = await import('./speicher.js')
  window.s = erstelleSpeicher({ name: 'fitness-app-pruefung-aussen' })
  window.code = (v) => v.then(() => 'ok', (f) => f.code)
  window.t = (notiz) => ({ id: 'a', name: '', start: 1, ende: null, status: 'laeuft', notiz, uebungen: [] })
})
const notiz = (seite) => seite.evaluate(async () => (await s.leseLaufendes())?.notiz)

try {
  let browser = await starte('normal')
  console.log(`Edge ${browser.browser()?.version() ?? ''}\n\nPrüfseite`)

  const pruefung = await neueSeite(browser, '/speicher.html?db=fitness-app-pruefung-seite')
  await pruefung.waitForFunction(() => window.ergebnisse, null, { timeout: 60000 })
  for (const { titel, geht, hinweis } of await pruefung.evaluate(() => window.ergebnisse)) melde(geht, titel, hinweis)
  await pruefung.close()

  const echte = await browser.newPage()
  await echte.goto(`${ORT}/speicher.html?db=fitness-app`)
  await echte.waitForFunction(() => document.querySelector('#summe').textContent.startsWith('Abgelehnt'))
  melde(!(await echte.evaluate(() => indexedDB.databases())).some(({ name }) => name === 'fitness-app'), 'Prüfseite lehnt die echte Datenbank ab')
  await echte.close()

  console.log('\nVon außen')
  let seite = await neueSeite(browser)
  await seite.evaluate(() => s.starteTraining(t('0')))

  let gut = 0
  for (let i = 1; i <= 30; i++) {
    const geladen = seite.waitForEvent('load')
    await seite.evaluate((i) => {
      s.speichereLaufendes(t(`halb ${i}`))
      s.speichereLaufendes(t(String(i)))
      location.reload()
    }, i).catch(() => {})
    await geladen
    await lade(seite)
    if (await notiz(seite) === String(i)) gut++
    await seite.evaluate(() => s.leseLaufendes())
  }
  melde(gut === 30, 'Neu laden im selben Augenblick wie die Änderung verliert nichts', `${gut} von 30`)

  // Härter als im Alltag: Das Fenster stirbt sofort oder kurz nach der Änderung.
  for (const ms of [0, 20, 100]) {
    let da = 0
    for (let i = 1; i <= 10; i++) {
      const wert = `${ms}-${i}`
      await seite.evaluate((wert) => { s.speichereLaufendes(t(wert)) }, wert)
      if (ms) await seite.waitForTimeout(ms)
      await seite.close()
      seite = await neueSeite(browser)
      if (await notiz(seite) === wert) da++
    }
    if (ms === 100) melde(da === 10, `Tab ${ms} ms nach der Änderung geschlossen`, `${da} von 10 da`)
    else console.log(`Messung    Tab ${ms} ms nach der Änderung geschlossen (${da} von 10 da)`)
  }

  const dauer = await seite.evaluate(async () => {
    const satz = (i) => ({ id: `s${i}`, art: 'normal', kg: 82.5, wdh: 8, sek: null, fertig: true, fertigUm: 1 })
    const gross = { ...t(''), uebungen: Array.from({ length: 10 }, (_, u) => ({ uebungId: `u${u}`, pauseSek: 90, notiz: '', saetze: Array.from({ length: 6 }, (_, i) => satz(i)) })) }
    const zeiten = []
    for (let i = 0; i < 50; i++) {
      const von = performance.now()
      await s.speichereLaufendes(gross)
      zeiten.push(performance.now() - von)
    }
    return zeiten.sort((a, b) => a - b)
  })
  console.log(`Messung    Speichern eines großen Trainings: Mitte ${dauer[25].toFixed(1)} ms, längstes ${dauer[49].toFixed(1)} ms`)

  await seite.evaluate(() => s.speichereLaufendes(t('vor dem Beenden')))
  await browser.close()
  browser = await starte('normal')
  seite = await neueSeite(browser)
  melde(await notiz(seite) === 'vor dem Beenden', 'Nach Beenden und Neustart von Edge ist alles da')

  // Zwei echte Tabs
  const belege = (tab) => tab.evaluate(() => {
    window.stand = []
    s.belegeFenster({ beiFrei: () => stand.push('frei'), beiWarten: () => stand.push('wartet') })
  })
  const zweite = await neueSeite(browser)
  await belege(seite)
  await seite.waitForFunction(() => stand.length === 1)
  await belege(zweite)
  await zweite.waitForFunction(() => stand.length === 1)
  const vorher = await zweite.evaluate(async () => [stand[0], await code(s.speichereLaufendes(t('falsch')))])
  await seite.evaluate(() => s.speichereLaufendes(t('vom ersten Tab')))
  await seite.close()
  await zweite.waitForFunction(() => stand.length === 2, null, { timeout: 5000 })
  const nachher = await zweite.evaluate(async () => [stand[1], (await s.leseLaufendes()).notiz, await code(s.speichereLaufendes(t('vom zweiten Tab')))])
  melde(JSON.stringify([vorher, nachher]) === JSON.stringify([['wartet', 'anderes-fenster'], ['frei', 'vom ersten Tab', 'ok']]),
    'Zwei Tabs: der zweite wartet und übernimmt nach dem Schließen des ersten', JSON.stringify([vorher, nachher]))

  // Voller Speicher: Edge bekommt eine echte, sehr kleine Grenze. Edge merkt sich den freien Platz eine Weile,
  // darum muss die Grenze nach einem Neustart stehen, bevor die Datenbank zum ersten Mal geöffnet wird.
  await zweite.evaluate(() => s.beendeTraining({ ...t('alt'), status: 'fertig', ende: 2 }))
  const begrenze = async (grenze) => {
    await browser.close()
    browser = await starte('normal')
    const tab = await neueSeite(browser)
    const cdp = await browser.newCDPSession(tab)
    const { usage } = await cdp.send('Storage.getUsageAndQuota', { origin: ORT })
    await cdp.send('Storage.overrideQuotaForOrigin', { origin: ORT, quotaSize: grenze(usage) })
    return [tab, () => cdp.send('Storage.overrideQuotaForOrigin', { origin: ORT })]
  }
  const [mitte] = await begrenze((belegt) => belegt + 3000000)
  const voll = await mitte.evaluate(async () => {
    const vorher = JSON.stringify(await s.leseAlles())
    // Zufall, weil Edge gleichförmige Daten stark verkleinert
    const zufall = () => Array.from(crypto.getRandomValues(new Uint32Array(5000)), (z) => z.toString(36)).join('')
    const viele = Array.from({ length: 200 }, (_, i) => ({ ...t(zufall()), id: `n${i}`, status: 'fertig', ende: 2 }))
    const c = await code(s.ersetzeAlles({ uebungen: [], trainings: viele, plaene: [], einstellungen: {} }))
    return [c, JSON.stringify(await s.leseAlles()) === vorher, JSON.parse(vorher).trainings.length]
  })
  melde(JSON.stringify(voll) === '["voll",true,1]', 'Voller Speicher beim Einspielen: Meldung, alter Stand unverändert', JSON.stringify(voll))
  const [enge, hebeAuf] = await begrenze(() => 1)
  // „a“ ist schon vergeben, darum neue Kennungen.
  const eng = await enge.evaluate(() => code(s.starteTraining({ ...t('zu viel'), id: 'c' })))
  await hebeAuf()
  const wieder = await enge.evaluate(() => code(s.starteTraining({ ...t('passt wieder'), id: 'b' })))
  melde(eng === 'voll' && wieder === 'ok', 'Voller Speicher beim Starten: Meldung, mit Platz geht es weiter', JSON.stringify([eng, wieder]))
  await browser.close()

  // Edge mit der Einstellung „Websites dürfen keine Daten speichern“
  await mkdir(join(ordner, 'gesperrt', 'Default'), { recursive: true })
  await writeFile(join(ordner, 'gesperrt', 'Default', 'Preferences'),
    JSON.stringify({ profile: { default_content_setting_values: { cookies: 2 } } }))
  browser = await starte('gesperrt')
  seite = await neueSeite(browser)
  const zu = await seite.evaluate(async () => [await code(s.leseLaufendes()), await code(s.starteTraining(t(''))), await s.bitteUmDauer()])
  melde(zu[0] === 'gesperrt' && zu[1] === 'gesperrt', 'Speichern in Edge ausgeschaltet: Meldung', JSON.stringify(zu))
  await browser.close()

  melde(meldungen.length === 0, 'Keine Fehler in der Konsole', meldungen.join(' | '))
} finally {
  await rm(ordner, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {})
}
console.log(schlecht ? `\n${schlecht} Prüfungen gehen nicht.` : '\nAlles geht.')
process.exitCode = schlecht ? 1 : 0
