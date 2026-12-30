// Welche Zahlen ein Satz hat und wie sie gelesen werden (Regel 8). Gilt im Training und im Verlauf.
import { leseKg, leseSek, leseWdh } from '../rechnen.js'

export const FELDER = {
  kg: { lese: leseKg, tastatur: 'decimal', von: 0, name: 'Gewicht', hilfe: 'Nur Zahlen wie 82,5' },
  wdh: { lese: leseWdh, tastatur: 'numeric', schritt: 1, von: 1, name: 'Wiederholungen', hilfe: 'Ganze Zahl von 1 bis 999' },
  sek: { lese: leseSek, tastatur: 'numeric', schritt: 5, von: 1, name: 'Sekunden', hilfe: 'Ganze Zahl von 1 bis 3600' },
}
export const FELDER_JE_ART = { gewicht: ['kg', 'wdh'], koerpergewicht: ['kg', 'wdh'], zeit: ['sek'] }
export const PFLICHT_JE_ART = { gewicht: ['kg', 'wdh'], koerpergewicht: ['wdh'], zeit: ['sek'] }
