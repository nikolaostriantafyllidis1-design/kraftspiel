// Macht aus symbole/symbol.svg die PNG-Bilder für den Startbildschirm. Nur nach einer Änderung am Symbol nötig:
//   ../Heller/node/node.exe werkzeug/symbole.mjs
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const APP = join(import.meta.dirname, '..')
const { chromium } = createRequire(import.meta.url)(join(APP, '../Heller/heller-website/node_modules/playwright'))
const svg = readFileSync(join(APP, 'symbole/symbol.svg'), 'utf8')
// Android schneidet dieses Bild rund oder eckig zu. Deshalb hält der Würfel Abstand zum Rand.
const maske = svg.replace('<g>', '<g transform="translate(256 256) scale(.86) translate(-256 -256)">')

const browser = await chromium.launch({ channel: 'msedge', headless: true })
const seite = await browser.newPage()
for (const [name, groesse, bild] of [['180', 180, svg], ['192', 192, svg], ['512', 512, svg], ['maske-512', 512, maske]]) {
  await seite.setViewportSize({ width: groesse, height: groesse })
  await seite.setContent(`<style>body{margin:0}svg{display:block}</style>${bild}`)
  await seite.screenshot({ path: join(APP, `symbole/symbol-${name}.png`) })
}
await browser.close()
