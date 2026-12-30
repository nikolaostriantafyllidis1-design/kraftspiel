// Zeichnet eine Kurve oder Balken. Antippen, Ziehen oder die Pfeiltasten zeigen den Wert darüber.
import { achse } from '../fortschritt.js'
import { bau, zahlText } from './teile.js'

const BREITE = 343
const HOEHE = 180
const RAND = { oben: 12, unten: 26, rechts: 8 }
const FLAECHE = HOEHE - RAND.oben - RAND.unten

export function svg(art, werte = {}, ...kinder) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', art)
  for (const [name, wert] of Object.entries(werte)) element.setAttribute(name, wert)
  element.append(...kinder)
  return element
}
const text = (inhalt, werte) => { const t = svg('text', werte); t.textContent = inhalt; return t }

// punkte: [{ x, y, wert, wann }], x nur für Kurven. `wert` und `wann` stehen darüber, sobald der Punkt gewählt ist.
export function diagramm({ punkte, balken = false, name, links, rechts }) {
  const werte = punkte.map((p) => p.y)
  const stufen = achse(balken ? 0 : Math.min(...werte), Math.max(...werte, balken ? 1 : 0), balken)
  const [unten, oben] = [stufen[0], stufen.at(-1)]
  const linker = 10 + 8 * Math.max(...stufen.map((s) => tausender(s).length))
  const breite = BREITE - linker - RAND.rechts
  const [von, bis] = [punkte[0].x, punkte.at(-1).x]
  const xVon = (p, i) => linker + (balken ? (i + 0.5) / punkte.length : bis > von ? 0.02 + 0.96 * (p.x - von) / (bis - von) : 0.5) * breite
  const yVon = (wert) => RAND.oben + FLAECHE * (1 - (wert - unten) / (oben - unten))
  const orte = punkte.map((p, i) => [xVon(p, i), yVon(p.y)])
  const grund = yVon(unten)

  const bild = svg('svg', { viewBox: `0 0 ${BREITE} ${HOEHE}`, class: 'diagramm', tabindex: 0, role: 'slider', 'aria-label': name, 'aria-valuemin': 1, 'aria-valuemax': punkte.length })
  for (const stufe of stufen) {
    bild.append(svg('line', { class: 'gitter', x1: linker, x2: BREITE - RAND.rechts, y1: yVon(stufe), y2: yVon(stufe) }),
      text(tausender(stufe), { x: linker - 6, y: yVon(stufe) + 4.5, 'text-anchor': 'end' }))
  }
  bild.append(text(links, { x: linker, y: HOEHE - 6 }))
  if (rechts !== links) bild.append(text(rechts, { x: BREITE - RAND.rechts, y: HOEHE - 6, 'text-anchor': 'end' }))

  const zeiger = svg('line', { class: 'zeiger', y1: RAND.oben, y2: grund })
  const marke = svg('circle', { class: 'marke', r: 5.5 })
  const saeulen = balken ? orte.map(([x, y]) => {
    const b = Math.min(24, Math.max(2, breite / punkte.length - 2))
    const h = grund - y
    const r = Math.min(4, b / 2, h)
    // Nur oben rund, unten steht der Balken auf der Linie.
    return svg('path', { class: 'balken', d: h > 0 ? `M${x - b / 2} ${grund}v${r - h}q0 ${-r} ${r} ${-r}h${b - 2 * r}q${r} 0 ${r} ${r}v${h - r}z` : '' })
  }) : []
  if (balken) bild.append(...saeulen)
  else {
    bild.append(zeiger, svg('path', { class: 'linie', d: `M${orte.map((o) => o.map((w) => w.toFixed(1)).join(' ')).join('L')}` }))
    if (punkte.length <= 24) bild.append(...orte.map(([cx, cy]) => svg('circle', { class: 'punkt', cx, cy, r: 4 })))
    bild.append(marke)
  }

  const wert = bau('b')
  const wann = bau('span')
  let gewaehlt = 0
  function waehle(i) {
    gewaehlt = Math.min(Math.max(i, 0), punkte.length - 1)
    const [x, y] = orte[gewaehlt]
    const punkt = punkte[gewaehlt]
    wert.textContent = punkt.wert
    wann.textContent = punkt.wann
    zeiger.setAttribute('x1', x)
    zeiger.setAttribute('x2', x)
    marke.setAttribute('cx', x)
    marke.setAttribute('cy', y)
    saeulen.forEach((s, stelle) => s.classList.toggle('gewaehlt', stelle === gewaehlt))
    bild.setAttribute('aria-valuenow', gewaehlt + 1)
    bild.setAttribute('aria-valuetext', `${punkt.wert}, ${punkt.wann}`)
  }
  function beiZeiger(ereignis) {
    if (ereignis.type === 'pointermove' && ereignis.pointerType !== 'mouse' && !ereignis.buttons) return
    const feld = bild.getBoundingClientRect()
    const x = (ereignis.clientX - feld.left) / feld.width * BREITE
    waehle(orte.reduce((beste, [ort], i) => (Math.abs(ort - x) < Math.abs(orte[beste][0] - x) ? i : beste), 0))
  }
  bild.addEventListener('pointerdown', beiZeiger)
  bild.addEventListener('pointermove', beiZeiger)
  bild.addEventListener('keydown', (ereignis) => {
    const ziel = { ArrowLeft: gewaehlt - 1, ArrowDown: gewaehlt - 1, ArrowRight: gewaehlt + 1, ArrowUp: gewaehlt + 1, Home: 0, End: punkte.length - 1 }[ereignis.key]
    if (ziel === undefined) return
    ereignis.preventDefault()
    waehle(ziel)
  })
  waehle(punkte.length - 1)
  return bau('div', { className: 'kurve' }, bau('p', { className: 'ablesen' }, wert, wann), bild)
}

export const tausender = (wert) => (Math.abs(wert) >= 1000 ? new Intl.NumberFormat('de-DE').format(wert) : zahlText(wert))

// Kleine Linie in der Liste, nur Zierde: Die Zahlen stehen daneben.
export function miniKurve(werte) {
  const [min, max] = [Math.min(...werte), Math.max(...werte)]
  const ort = (w, i) => `${(3 + 58 * i / Math.max(1, werte.length - 1)).toFixed(1)} ${(max > min ? 25 - 22 * (w - min) / (max - min) : 14).toFixed(1)}`
  const bild = svg('svg', { viewBox: '0 0 64 28', class: 'mini', 'aria-hidden': 'true' }, svg('path', { class: 'linie', d: `M${werte.map(ort).join('L')}` }))
  const [x, y] = ort(werte.at(-1), werte.length - 1).split(' ')
  bild.append(svg('circle', { class: 'marke', cx: x, cy: y, r: 3 }))
  return bild
}
