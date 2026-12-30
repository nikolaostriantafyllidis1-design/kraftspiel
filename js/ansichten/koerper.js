// Körperzeichnung von vorn und hinten, selbst gezeichnet. Der Hauptmuskel ist gefüllt, helfende sind schraffiert.
// So bleibt der Unterschied auch ohne Farbe erkennbar.
const RAUM = 'http://www.w3.org/2000/svg'

// Gezeichnet ist nur die rechte Hälfte (Mitte bei x = 60), die linke wird gespiegelt.
const UMRISS = 'M60 5C67 5 71 11 71 18C71 25 69 31 66 34L66 40C70 45 79 45 86 48C94 51 98 58 98 67C99 78 102 88 104 98C107 110 108 120 109 131C112 137 112 145 108 150C104 151 102 145 101 138C100 124 95 112 92 100C90 92 88 86 86 79C85 90 82 99 82 109C82 117 85 124 87 133C89 148 87 163 84 177C83 184 86 192 86 201C86 214 82 227 80 239L83 247C84 252 80 253 76 253L68 253C66 249 69 243 69 237C68 224 65 212 66 199C67 190 66 182 65 174C64 163 62 153 60 144' // offen, sonst liefe ein Strich durch die Mitte
const ARM = {
  schultern: 'M77 48C86 48 96 54 96 67C95 73 92 75 89 73C87 65 83 58 76 52Z',
  oberarm: 'M88 77C92 78 96 76 97 74C98 82 101 90 101 96C98 99 95 99 93 96C91 90 89 84 88 77Z',
  unterarme: 'M94 100C97 102 100 101 103 99C105 109 107 119 107 129L101 130C100 120 96 111 94 100Z',
}
const VORN = {
  schultern: ARM.schultern, bizeps: ARM.oberarm, unterarme: ARM.unterarme,
  brust: 'M61.5 53C68 50 74 51 79 56C84 62 86 69 84 75C78 82 68 82 61.5 78Z',
  bauch: 'M61.5 82C67 85 75 85 82 81C81 90 80 99 80 109C80 118 79 126 73 133C69 138 65 141 61.5 142Z',
  beinvorderseite: 'M84 133C87 148 86 162 82 176C78 181 72 181 69 177C69 163 71 149 76 139C79 137 82 136 84 133Z',
  schenkelinnenseite: 'M62 146C66 145 70 143 73 141C69 151 67 162 67 173C65 164 63 155 62 146Z',
}
const HINTEN = {
  schultern: ARM.schultern, trizeps: ARM.oberarm, unterarme: ARM.unterarme,
  ruecken: 'M61.5 38C64 45 70 49 76 51C82 57 86 65 87 74C85 86 81 98 80 110C74 114 67 116 61.5 117Z',
  gesaess: 'M61.5 120C68 118 76 115 82 113C85 121 87 130 86 140C80 148 69 149 61.5 143Z',
  beinrueckseite: 'M62 149C69 153 79 152 86 146C87 159 85 169 82 177C78 181 71 181 67 177C66 167 63 158 62 149Z',
  waden: 'M68 186C73 183 80 183 84 188C86 200 83 212 80 222C76 226 72 226 70 222C67 210 66 198 68 186Z',
}

const neu = (art, werte, ...kinder) => {
  const element = document.createElementNS(RAUM, art)
  for (const [name, wert] of Object.entries(werte)) element.setAttribute(name, wert)
  element.append(...kinder)
  return element
}

function figur(muskeln, rolle, versatz) {
  const haelfte = () => [neu('path', { d: UMRISS, class: 'umriss' }),
    ...Object.entries(muskeln).map(([muskel, d]) => neu('path', { d, class: rolle(muskel), 'data-muskel': muskel }))]
  return neu('g', { transform: `translate(${versatz} 0)` },
    neu('g', {}, ...haelfte()), neu('g', { transform: 'matrix(-1 0 0 1 120 0)' }, ...haelfte()))
}

export function koerper(haupt, weitere) {
  const rolle = (muskel) => (muskel === haupt ? 'haupt-muskel' : weitere.includes(muskel) ? 'hilfs-muskel' : 'ruhig')
  const streifen = neu('pattern', { id: 'streifen', width: 4, height: 4, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' },
    neu('rect', { width: 1.8, height: 4, class: 'streifen' }))
  // Die Muskeln stehen als Text darunter, für das Vorlesen wäre das Bild nur doppelt.
  return neu('svg', { viewBox: '0 0 240 256', class: 'koerper', 'aria-hidden': 'true' },
    neu('defs', {}, streifen), figur(VORN, rolle, 0), figur(HINTEN, rolle, 120))
}
export const GEZEICHNET = [...new Set([...Object.keys(VORN), ...Object.keys(HINTEN)])]
