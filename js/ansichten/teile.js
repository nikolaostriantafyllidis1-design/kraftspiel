// Kleine Bausteine, die mehrere Ansichten des Trainings brauchen.
export function bau(art, eigenschaften = {}, ...kinder) {
  const element = Object.assign(document.createElement(art), eigenschaften)
  element.append(...kinder)
  return element
}

export const zahlText = (wert) => (wert === null || wert === undefined ? '' : String(wert).replace('.', ','))

export function satzText(satz, art) {
  if (art === 'zeit') return `${zahlText(satz.sek)} s`
  if (art === 'koerpergewicht') return satz.kg ? `+${zahlText(satz.kg)} × ${satz.wdh}` : `${satz.wdh} Wdh.`
  return `${zahlText(satz.kg)} × ${satz.wdh}`
}

// Aufwärmsätze zählen nicht mit: „W“, dann 1, 2, 3.
export function satzNummer(saetze, stelle) {
  if (saetze[stelle].art === 'aufwaermen') return 'W'
  return String(saetze.slice(0, stelle + 1).filter((s) => s.art !== 'aufwaermen').length)
}

export function satzName(saetze, stelle) {
  const nr = satzNummer(saetze, stelle)
  return nr === 'W' ? 'Aufwärmsatz' : `Satz ${nr}`
}

export const alsHtmlZeit = (ms) => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 16)

export const saetzeText = (zahl) => `${zahl} ${zahl === 1 ? 'Satz' : 'Sätze'}`

export function dauerText(ms) {
  const minuten = Math.floor(ms / 60000)
  if (minuten < 1) return 'unter 1 Min.'
  if (minuten < 60) return `${minuten} Min.`
  return `${Math.floor(minuten / 60)} Std.${minuten % 60 ? ` ${minuten % 60} Min.` : ''}`
}

const uhrzeit = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' })
export const uhrText = (ms) => `${uhrzeit.format(ms)} Uhr`
export function wannText(ms, jetzt) {
  const gestern = new Date(jetzt)
  gestern.setDate(gestern.getDate() - 1)
  const tag = new Date(ms)
  if (tag.toDateString() === new Date(jetzt).toDateString()) return `heute um ${uhrText(ms)}`
  if (tag.toDateString() === gestern.toDateString()) return `gestern um ${uhrText(ms)}`
  return `am ${tag.getDate()}.${tag.getMonth() + 1}. um ${uhrText(ms)}`
}
