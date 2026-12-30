// Mitgelieferte Übungen. Eine einmal vergebene ID ändert sich nie, denn gespeicherte Trainings verweisen darauf.

export const MUSKELN = {
  brust: 'Brust',
  ruecken: 'Rücken',
  schultern: 'Schultern',
  bizeps: 'Bizeps',
  trizeps: 'Trizeps',
  unterarme: 'Unterarme',
  bauch: 'Bauch',
  gesaess: 'Gesäß',
  beinvorderseite: 'Beinvorderseite',
  beinrueckseite: 'Beinrückseite',
  schenkelinnenseite: 'Schenkelinnenseite',
  waden: 'Waden',
}

// So steht es auf den Tasten über der Liste: wenige Bereiche statt zwölf Muskeln.
export const BEREICHE = {
  brust: { name: 'Brust', helfend: 'Brust arbeitet mit', muskeln: ['brust'] },
  ruecken: { name: 'Rücken', helfend: 'Rücken arbeitet mit', muskeln: ['ruecken'] },
  schultern: { name: 'Schultern', helfend: 'Schultern arbeiten mit', muskeln: ['schultern'] },
  arme: { name: 'Arme', helfend: 'Arme arbeiten mit', muskeln: ['bizeps', 'trizeps', 'unterarme'] },
  bauch: { name: 'Bauch', helfend: 'Bauch arbeitet mit', muskeln: ['bauch'] },
  beine: { name: 'Beine', helfend: 'Beine arbeiten mit', muskeln: ['beinvorderseite', 'beinrueckseite', 'gesaess', 'schenkelinnenseite', 'waden'] },
}

export const GERAETE = {
  langhantel: 'Langhantel',
  kurzhantel: 'Kurzhantel',
  maschine: 'Maschine',
  kabelzug: 'Kabelzug',
  koerpergewicht: 'Körpergewicht',
  kettlebell: 'Kettlebell',
  sonstiges: 'Sonstiges',
}

export const ARTEN = {
  gewicht: 'kg und Wdh.',
  koerpergewicht: 'Wdh., Zusatz-kg freiwillig',
  zeit: 'Sekunden',
}

export const UEBUNGEN = [
  // Brust
  { id: 'bankdruecken-langhantel', name: 'Bankdrücken', muskel: 'brust', weitereMuskeln: ['trizeps', 'schultern'], geraet: 'langhantel', art: 'gewicht', suchworte: ['Flachbankdrücken', 'Langhantel-Bankdrücken', 'Bench Press', 'Benchpress'] },
  { id: 'bankdruecken-kurzhantel', name: 'Kurzhantel-Bankdrücken', muskel: 'brust', weitereMuskeln: ['trizeps', 'schultern'], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['Flachbankdrücken mit Kurzhanteln', 'KH-Bankdrücken', 'Dumbbell Press', 'Dumbbell Bench Press'] },
  { id: 'bankdruecken-multipresse', name: 'Bankdrücken an der Multipresse', muskel: 'brust', weitereMuskeln: ['trizeps', 'schultern'], geraet: 'maschine', art: 'gewicht', suchworte: ['Smith Machine Bankdrücken', 'Bankdrücken geführt', 'Smith Machine Bench Press'] },
  { id: 'schraegbankdruecken-langhantel', name: 'Schrägbankdrücken', muskel: 'brust', weitereMuskeln: ['schultern', 'trizeps'], geraet: 'langhantel', art: 'gewicht', suchworte: ['Langhantel-Schrägbankdrücken', 'obere Brust', 'Incline Bench Press'] },
  { id: 'schraegbankdruecken-kurzhantel', name: 'Kurzhantel-Schrägbankdrücken', muskel: 'brust', weitereMuskeln: ['schultern', 'trizeps'], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['Schrägbankdrücken mit Kurzhanteln', 'KH-Schrägbank', 'obere Brust', 'Incline Dumbbell Press'] },
  { id: 'brustpresse-maschine', name: 'Brustpresse', muskel: 'brust', weitereMuskeln: ['trizeps', 'schultern'], geraet: 'maschine', art: 'gewicht', suchworte: ['Bankdrücken an der Maschine', 'Brustdrücken', 'Chest Press'] },
  { id: 'butterfly-maschine', name: 'Butterfly', muskel: 'brust', weitereMuskeln: ['schultern'], geraet: 'maschine', art: 'gewicht', suchworte: ['Butterfly-Maschine', 'Brustmaschine', 'Pec Deck', 'Pec Fly'] },
  { id: 'fliegende-kurzhantel', name: 'Fliegende mit Kurzhanteln', muskel: 'brust', weitereMuskeln: ['schultern'], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['Flys', 'Flyes', 'Fliegende Bewegung', 'Dumbbell Fly'] },
  { id: 'fliegende-kabelzug', name: 'Fliegende am Kabelzug', muskel: 'brust', weitereMuskeln: ['schultern'], geraet: 'kabelzug', art: 'gewicht', suchworte: ['Überkreuzziehen', 'Kabelziehen Brust', 'Cable Crossover', 'Cable Fly'] },
  { id: 'liegestuetze', name: 'Liegestütze', muskel: 'brust', weitereMuskeln: ['trizeps', 'schultern', 'bauch'], geraet: 'koerpergewicht', art: 'koerpergewicht', suchworte: ['Liegestützen', 'Push-ups', 'Pushups'] },
  { id: 'dips-barren', name: 'Dips', muskel: 'brust', weitereMuskeln: ['trizeps', 'schultern'], geraet: 'koerpergewicht', art: 'koerpergewicht', suchworte: ['Barrenstütz', 'Dips am Barren', 'Beugestütze', 'Chest Dips'] },
  { id: 'ueberzuege-kurzhantel', name: 'Überzüge mit Kurzhantel', muskel: 'brust', weitereMuskeln: ['ruecken'], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['Pullover', 'Dumbbell Pullover', 'Überzug'] },
  // Rücken
  { id: 'kreuzheben-langhantel', name: 'Kreuzheben', muskel: 'ruecken', weitereMuskeln: ['gesaess', 'beinrueckseite', 'beinvorderseite', 'unterarme'], geraet: 'langhantel', art: 'gewicht', suchworte: ['Deadlift', 'Klassisches Kreuzheben', 'Konventionelles Kreuzheben', 'Langhantel'] },
  { id: 'klimmzuege-obergriff', name: 'Klimmzüge', muskel: 'ruecken', weitereMuskeln: ['bizeps'], geraet: 'koerpergewicht', art: 'koerpergewicht', suchworte: ['Pull-ups', 'Pullups', 'Klimmzug', 'Obergriff', 'Klimmzugstange', 'Lat'] },
  { id: 'klimmzuege-untergriff', name: 'Klimmzüge im Untergriff', muskel: 'ruecken', weitereMuskeln: ['bizeps'], geraet: 'koerpergewicht', art: 'koerpergewicht', suchworte: ['Chin-ups', 'Chinups', 'Klimmzug', 'Klimmzugstange', 'Lat'] },
  { id: 'latzug-breit', name: 'Latzug breit', muskel: 'ruecken', weitereMuskeln: ['bizeps'], geraet: 'kabelzug', art: 'gewicht', suchworte: ['Latziehen', 'Lat Pulldown', 'Lat Pull', 'Latzug zur Brust', 'Latissimus', 'Weiter Griff'] },
  { id: 'latzug-eng', name: 'Latzug eng', muskel: 'ruecken', weitereMuskeln: ['bizeps'], geraet: 'kabelzug', art: 'gewicht', suchworte: ['Latziehen', 'Close Grip Lat Pulldown', 'Enger Griff', 'Parallelgriff', 'Latissimus'] },
  { id: 'latzug-gestreckte-arme', name: 'Latzug mit gestreckten Armen', muskel: 'ruecken', weitereMuskeln: [], geraet: 'kabelzug', art: 'gewicht', suchworte: ['Straight Arm Pulldown', 'Überzüge am Kabelzug', 'Kabel-Pullover', 'Latdrücken', 'Latissimus'] },
  { id: 'rudern-langhantel', name: 'Langhantelrudern', muskel: 'ruecken', weitereMuskeln: ['bizeps', 'schultern'], geraet: 'langhantel', art: 'gewicht', suchworte: ['Vorgebeugtes Rudern', 'Barbell Row', 'Bent Over Row', 'Rudern mit Langhantel'] },
  { id: 'rudern-kurzhantel', name: 'Kurzhantelrudern', muskel: 'ruecken', weitereMuskeln: ['bizeps', 'schultern'], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['Einarmiges Rudern', 'Dumbbell Row', 'One Arm Row', 'Rudern mit Kurzhantel'] },
  { id: 'rudern-kabelzug', name: 'Rudern am Kabelzug', muskel: 'ruecken', weitereMuskeln: ['bizeps', 'schultern'], geraet: 'kabelzug', art: 'gewicht', suchworte: ['Kabelrudern', 'Sitzendes Rudern', 'Seated Row', 'Cable Row', 'Rudern eng'] },
  { id: 'rudern-maschine', name: 'Rudern an der Maschine', muskel: 'ruecken', weitereMuskeln: ['bizeps', 'schultern'], geraet: 'maschine', art: 'gewicht', suchworte: ['Rudermaschine', 'Maschinenrudern', 'Machine Row', 'Rudern mit Brustpolster', 'Rückenmaschine'] },
  { id: 't-bar-rudern', name: 'T-Bar-Rudern', muskel: 'ruecken', weitereMuskeln: ['bizeps', 'schultern'], geraet: 'langhantel', art: 'gewicht', suchworte: ['T-Bar Row', 'T-Hantel-Rudern', 'TBar', 'Landmine Row'] },
  { id: 'rueckenstrecker-koerpergewicht', name: 'Rückenstrecker', muskel: 'ruecken', weitereMuskeln: ['gesaess', 'beinrueckseite'], geraet: 'koerpergewicht', art: 'koerpergewicht', suchworte: ['Hyperextensions', 'Back Extension', 'Rückenstrecken', 'Unterer Rücken', 'Römische Bank'] },
  { id: 'schulterheben-kurzhantel', name: 'Schulterheben mit Kurzhanteln', muskel: 'ruecken', weitereMuskeln: ['unterarme'], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['Shrugs', 'Dumbbell Shrugs', 'Nackenheben', 'Nacken', 'Trapez'] },
  // Schultern
  { id: 'schulterdruecken-langhantel', name: 'Schulterdrücken mit Langhantel', muskel: 'schultern', weitereMuskeln: ['trizeps'], geraet: 'langhantel', art: 'gewicht', suchworte: ['Überkopfdrücken', 'Military Press', 'Overhead Press', 'OHP', 'Shoulder Press'] },
  { id: 'schulterdruecken-kurzhantel', name: 'Schulterdrücken mit Kurzhanteln', muskel: 'schultern', weitereMuskeln: ['trizeps'], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['Kurzhantel-Schulterdrücken', 'Überkopfdrücken', 'KH-Schulterdrücken', 'Dumbbell Shoulder Press'] },
  { id: 'schulterdruecken-maschine', name: 'Schulterpresse', muskel: 'schultern', weitereMuskeln: ['trizeps'], geraet: 'maschine', art: 'gewicht', suchworte: ['Schulterdrücken an der Maschine', 'Shoulder Press'] },
  { id: 'arnold-press-kurzhantel', name: 'Arnold Press', muskel: 'schultern', weitereMuskeln: ['trizeps'], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['Arnold-Drücken', 'Arnolds', 'Schulterdrücken mit Drehung'] },
  { id: 'seitheben-kurzhantel', name: 'Seitheben', muskel: 'schultern', weitereMuskeln: [], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['Seitheben mit Kurzhanteln', 'Seitenheben', 'seitliche Schulter', 'Lateral Raise', 'Side Raise'] },
  { id: 'seitheben-kabelzug', name: 'Seitheben am Kabelzug', muskel: 'schultern', weitereMuskeln: [], geraet: 'kabelzug', art: 'gewicht', suchworte: ['Kabel-Seitheben', 'seitliche Schulter', 'Cable Lateral Raise'] },
  { id: 'seitheben-maschine', name: 'Seitheben an der Maschine', muskel: 'schultern', weitereMuskeln: [], geraet: 'maschine', art: 'gewicht', suchworte: ['Seithebemaschine', 'seitliche Schulter', 'Lateral Raise Machine'] },
  { id: 'frontheben-kurzhantel', name: 'Frontheben', muskel: 'schultern', weitereMuskeln: ['brust'], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['Frontheben mit Kurzhanteln', 'vordere Schulter', 'Front Raise'] },
  { id: 'butterfly-reverse-maschine', name: 'Butterfly Reverse', muskel: 'schultern', weitereMuskeln: ['ruecken'], geraet: 'maschine', art: 'gewicht', suchworte: ['Reverse Butterfly', 'Reverse Flys', 'Rear Delt Fly', 'Hintere Schulter', 'Umgekehrter Butterfly'] },
  { id: 'seitheben-vorgebeugt-kurzhantel', name: 'Vorgebeugtes Seitheben', muskel: 'schultern', weitereMuskeln: ['ruecken'], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['Reverse Flys mit Kurzhanteln', 'Rear Delt Raise', 'Bent Over Lateral Raise', 'Hintere Schulter'] },
  { id: 'face-pulls-kabelzug', name: 'Face Pulls', muskel: 'schultern', weitereMuskeln: ['ruecken'], geraet: 'kabelzug', art: 'gewicht', suchworte: ['Facepulls', 'Gesichtsziehen', 'Hintere Schulter', 'Seil'] },
  { id: 'aufrechtes-rudern-langhantel', name: 'Aufrechtes Rudern', muskel: 'schultern', weitereMuskeln: ['ruecken', 'bizeps'], geraet: 'langhantel', art: 'gewicht', suchworte: ['Upright Row', 'SZ-Stange', 'Rudern stehend'] },
  // Bizeps
  { id: 'curls-langhantel', name: 'Langhantelcurls', muskel: 'bizeps', weitereMuskeln: ['unterarme'], geraet: 'langhantel', art: 'gewicht', suchworte: ['Bizepscurls', 'Barbell Curl', 'Curls mit Langhantel', 'Armbeugen'] },
  { id: 'curls-sz-stange', name: 'SZ-Curls', muskel: 'bizeps', weitereMuskeln: ['unterarme'], geraet: 'langhantel', art: 'gewicht', suchworte: ['Bizepscurls', 'SZ-Stange', 'EZ Bar Curl', 'Curls mit SZ-Stange'] },
  { id: 'curls-kurzhantel', name: 'Kurzhantelcurls', muskel: 'bizeps', weitereMuskeln: ['unterarme'], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['Bizepscurls', 'Dumbbell Curl', 'Curls mit Kurzhanteln', 'Armbeugen'] },
  { id: 'hammercurls-kurzhantel', name: 'Hammercurls', muskel: 'bizeps', weitereMuskeln: ['unterarme'], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['Hammer Curls', 'Neutralgriff-Curls', 'Bizeps'] },
  { id: 'konzentrationscurls-kurzhantel', name: 'Konzentrationscurls', muskel: 'bizeps', weitereMuskeln: ['unterarme'], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['Concentration Curl', 'Einarmige Curls im Sitzen', 'Bizeps'] },
  { id: 'scottcurls-sz-stange', name: 'Scottcurls', muskel: 'bizeps', weitereMuskeln: ['unterarme'], geraet: 'langhantel', art: 'gewicht', suchworte: ['Preacher Curl', 'Scott-Bank', 'Larry-Scott-Curls', 'Curls auf der Schrägablage', 'SZ-Stange'] },
  { id: 'curls-kabelzug', name: 'Curls am Kabelzug', muskel: 'bizeps', weitereMuskeln: ['unterarme'], geraet: 'kabelzug', art: 'gewicht', suchworte: ['Kabelcurls', 'Cable Curl', 'Bizepscurls', 'Bizeps am Kabel'] },
  { id: 'curls-maschine', name: 'Bizepsmaschine', muskel: 'bizeps', weitereMuskeln: ['unterarme'], geraet: 'maschine', art: 'gewicht', suchworte: ['Curls an der Maschine', 'Bizepscurls', 'Machine Curl', 'Curlmaschine'] },
  // Trizeps
  { id: 'trizepsdruecken-kabelzug', name: 'Trizepsdrücken am Kabel', muskel: 'trizeps', weitereMuskeln: [], geraet: 'kabelzug', art: 'gewicht', suchworte: ['Trizepsdrücken mit Stange', 'Pushdowns', 'Triceps Pushdown', 'Tricep Pushdown'] },
  { id: 'trizepsdruecken-seil', name: 'Trizepsdrücken mit Seil', muskel: 'trizeps', weitereMuskeln: [], geraet: 'kabelzug', art: 'gewicht', suchworte: ['Seildrücken', 'Trizeps am Seil', 'Rope Pushdown', 'Triceps Pushdown'] },
  { id: 'ueberkopf-trizepsdruecken-kabelzug', name: 'Trizepsdrücken über Kopf am Kabel', muskel: 'trizeps', weitereMuskeln: [], geraet: 'kabelzug', art: 'gewicht', suchworte: ['Überkopf-Trizepsdrücken am Kabel', 'Trizepsstrecken am Kabel', 'Overhead Cable Extension', 'Overhead Triceps Extension'] },
  { id: 'ueberkopf-trizepsdruecken-kurzhantel', name: 'Trizepsdrücken über Kopf mit Kurzhantel', muskel: 'trizeps', weitereMuskeln: [], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['Überkopf-Trizepsdrücken mit Kurzhantel', 'Trizepsstrecken', 'Overhead Triceps Extension'] },
  { id: 'french-press-langhantel', name: 'French Press', muskel: 'trizeps', weitereMuskeln: [], geraet: 'langhantel', art: 'gewicht', suchworte: ['Stirndrücken', 'SZ-Stange Trizeps', 'Skull Crusher', 'Skullcrusher', 'Trizepsdrücken im Liegen'] },
  { id: 'enges-bankdruecken-langhantel', name: 'Enges Bankdrücken', muskel: 'trizeps', weitereMuskeln: ['brust', 'schultern'], geraet: 'langhantel', art: 'gewicht', suchworte: ['Bankdrücken mit engem Griff', 'Close Grip Bench Press'] },
  { id: 'bankdips', name: 'Dips an der Bank', muskel: 'trizeps', weitereMuskeln: ['schultern', 'brust'], geraet: 'koerpergewicht', art: 'koerpergewicht', suchworte: ['Bankdips', 'Trizeps-Dips', 'Bench Dips'] },
  { id: 'trizepsmaschine', name: 'Trizepsmaschine', muskel: 'trizeps', weitereMuskeln: [], geraet: 'maschine', art: 'gewicht', suchworte: ['Trizepsstrecken an der Maschine', 'Trizepsdrücken an der Maschine', 'Triceps Extension Machine'] },
  // Unterarme
  { id: 'reverse-curls-langhantel', name: 'Reverse Curls', muskel: 'unterarme', weitereMuskeln: ['bizeps'], geraet: 'langhantel', art: 'gewicht', suchworte: ['Curls im Obergriff', 'Umgekehrte Curls', 'SZ-Stange', 'Unterarmcurls'] },
  { id: 'handgelenkcurls-langhantel', name: 'Handgelenkcurls', muskel: 'unterarme', weitereMuskeln: [], geraet: 'langhantel', art: 'gewicht', suchworte: ['Wrist Curls', 'Unterarmcurls', 'Handgelenkbeugen', 'Unterarmbeugen'] },
  { id: 'aushaengen-klimmzugstange', name: 'Aushängen an der Stange', muskel: 'unterarme', weitereMuskeln: ['ruecken'], geraet: 'koerpergewicht', art: 'zeit', suchworte: ['Dead Hang', 'Hängen', 'Griffkraft', 'Klimmzugstange'] },
  // Bauch
  { id: 'unterarmstuetz', name: 'Unterarmstütz', muskel: 'bauch', weitereMuskeln: ['schultern'], geraet: 'koerpergewicht', art: 'zeit', suchworte: ['Plank', 'Planke', 'Front Plank'] },
  { id: 'seitstuetz', name: 'Seitstütz', muskel: 'bauch', weitereMuskeln: ['schultern'], geraet: 'koerpergewicht', art: 'zeit', suchworte: ['Side Plank', 'Seitliche Planke', 'Seitlicher Unterarmstütz'] },
  { id: 'crunches', name: 'Crunches', muskel: 'bauch', weitereMuskeln: [], geraet: 'koerpergewicht', art: 'koerpergewicht', suchworte: ['Bauchpressen', 'Crunch am Boden', 'Bauchcrunch'] },
  { id: 'crunch-kabelzug', name: 'Crunches am Kabelzug', muskel: 'bauch', weitereMuskeln: [], geraet: 'kabelzug', art: 'gewicht', suchworte: ['Cable Crunch', 'Kabelcrunch', 'Crunches kniend'] },
  { id: 'crunch-maschine', name: 'Bauchmaschine', muskel: 'bauch', weitereMuskeln: [], geraet: 'maschine', art: 'gewicht', suchworte: ['Crunchmaschine', 'Ab Crunch Machine', 'Bauchpresse'] },
  { id: 'beinheben-haengend', name: 'Beinheben hängend', muskel: 'bauch', weitereMuskeln: ['unterarme'], geraet: 'koerpergewicht', art: 'koerpergewicht', suchworte: ['Hanging Leg Raise', 'Leg Raises', 'Knieheben hängend'] },
  { id: 'bauchroller', name: 'Bauchroller', muskel: 'bauch', weitereMuskeln: ['schultern', 'ruecken'], geraet: 'sonstiges', art: 'koerpergewicht', suchworte: ['Ab Wheel', 'Ab Roller', 'Bauchrad', 'Ab Wheel Rollout'] },
  // Gesäß
  { id: 'hip-thrust-langhantel', name: 'Hip Thrust', muskel: 'gesaess', weitereMuskeln: ['beinrueckseite', 'beinvorderseite'], geraet: 'langhantel', art: 'gewicht', suchworte: ['Hüftstoßen', 'Hüftheben'] },
  { id: 'beckenheben', name: 'Beckenheben', muskel: 'gesaess', weitereMuskeln: ['beinrueckseite'], geraet: 'koerpergewicht', art: 'koerpergewicht', suchworte: ['Glute Bridge', 'Brücke'] },
  { id: 'abduktoren-maschine', name: 'Abduktorenmaschine', muskel: 'gesaess', weitereMuskeln: [], geraet: 'maschine', art: 'gewicht', suchworte: ['Abduktoren', 'Hip Abduction', 'Außenschenkel', 'Beine auseinanderdrücken'] },
  { id: 'kickback-kabelzug', name: 'Kickbacks am Kabelzug', muskel: 'gesaess', weitereMuskeln: ['beinrueckseite'], geraet: 'kabelzug', art: 'gewicht', suchworte: ['Glute Kickback', 'Cable Kickback', 'Beinrückheben', 'Po-Kickback'] },
  { id: 'swing-kettlebell', name: 'Kettlebell Swing', muskel: 'gesaess', weitereMuskeln: ['beinrueckseite', 'ruecken'], geraet: 'kettlebell', art: 'gewicht', suchworte: ['Kettlebell-Schwingen', 'Kugelhantel Schwung', 'KB Swing'] },
  // Beinvorderseite
  { id: 'kniebeuge-langhantel', name: 'Kniebeuge', muskel: 'beinvorderseite', weitereMuskeln: ['gesaess', 'beinrueckseite'], geraet: 'langhantel', art: 'gewicht', suchworte: ['Squat', 'Back Squat', 'Kniebeugen', 'Nackenkniebeuge'] },
  { id: 'frontkniebeuge-langhantel', name: 'Frontkniebeuge', muskel: 'beinvorderseite', weitereMuskeln: ['gesaess', 'bauch'], geraet: 'langhantel', art: 'gewicht', suchworte: ['Front Squat', 'Frontkniebeugen', 'Squat vorne'] },
  { id: 'kniebeuge-multipresse', name: 'Kniebeuge an der Multipresse', muskel: 'beinvorderseite', weitereMuskeln: ['gesaess'], geraet: 'maschine', art: 'gewicht', suchworte: ['Smith Machine Squat', 'Smith Squat', 'Kniebeugen geführt'] },
  { id: 'goblet-squat-kurzhantel', name: 'Goblet Squat', muskel: 'beinvorderseite', weitereMuskeln: ['gesaess'], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['Goblet Kniebeuge', 'Kniebeuge Kurzhantel', 'Kurzhantelkniebeuge'] },
  { id: 'hackenschmidt-maschine', name: 'Hackenschmidt-Kniebeuge', muskel: 'beinvorderseite', weitereMuskeln: ['gesaess'], geraet: 'maschine', art: 'gewicht', suchworte: ['Hack Squat', 'Hackenschmidtmaschine', 'Hacksquat'] },
  { id: 'beinpresse-maschine', name: 'Beinpresse', muskel: 'beinvorderseite', weitereMuskeln: ['gesaess', 'beinrueckseite'], geraet: 'maschine', art: 'gewicht', suchworte: ['Leg Press', 'Beinpressen', '45-Grad-Beinpresse'] },
  { id: 'beinstrecker-maschine', name: 'Beinstrecker', muskel: 'beinvorderseite', weitereMuskeln: [], geraet: 'maschine', art: 'gewicht', suchworte: ['Leg Extension', 'Beinstrecken', 'Beinstreckung', 'Quadrizepsmaschine'] },
  { id: 'ausfallschritte-kurzhantel', name: 'Ausfallschritte mit Kurzhanteln', muskel: 'beinvorderseite', weitereMuskeln: ['gesaess', 'beinrueckseite'], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['Lunges', 'Walking Lunges', 'Ausfallschritt'] },
  { id: 'bulgarische-kniebeuge-kurzhantel', name: 'Bulgarische Kniebeuge mit Kurzhanteln', muskel: 'beinvorderseite', weitereMuskeln: ['gesaess', 'beinrueckseite'], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['Bulgarian Split Squat', 'Bulgarian Squats', 'Split Squat', 'Bulgarian Lunges'] },
  // Beinrückseite
  { id: 'rumaenisches-kreuzheben-langhantel', name: 'Rumänisches Kreuzheben', muskel: 'beinrueckseite', weitereMuskeln: ['gesaess', 'ruecken'], geraet: 'langhantel', art: 'gewicht', suchworte: ['RDL', 'Romanian Deadlift', 'Rumänisches Deadlift'] },
  { id: 'rumaenisches-kreuzheben-kurzhantel', name: 'Rumänisches Kreuzheben mit Kurzhanteln', muskel: 'beinrueckseite', weitereMuskeln: ['gesaess', 'ruecken'], geraet: 'kurzhantel', art: 'gewicht', suchworte: ['RDL', 'Romanian Deadlift', 'Dumbbell RDL'] },
  { id: 'beinbeuger-liegend-maschine', name: 'Beinbeuger liegend', muskel: 'beinrueckseite', weitereMuskeln: ['waden'], geraet: 'maschine', art: 'gewicht', suchworte: ['Leg Curl liegend', 'Lying Leg Curl', 'Beincurls', 'Beinbeugen', 'Hamstring Curl'] },
  { id: 'beinbeuger-sitzend-maschine', name: 'Beinbeuger sitzend', muskel: 'beinrueckseite', weitereMuskeln: ['waden'], geraet: 'maschine', art: 'gewicht', suchworte: ['Leg Curl sitzend', 'Seated Leg Curl', 'Beincurls', 'Beinbeugen', 'Hamstring Curl'] },
  // Schenkelinnenseite
  { id: 'adduktoren-maschine', name: 'Adduktorenmaschine', muskel: 'schenkelinnenseite', weitereMuskeln: [], geraet: 'maschine', art: 'gewicht', suchworte: ['Adduktoren', 'Hip Adduction', 'Innenschenkel', 'Beine zusammendrücken'] },
  // Waden
  { id: 'wadenheben-stehend-maschine', name: 'Wadenheben stehend', muskel: 'waden', weitereMuskeln: [], geraet: 'maschine', art: 'gewicht', suchworte: ['Standing Calf Raise', 'Calf Raises', 'Wadenmaschine stehend'] },
  { id: 'wadenheben-sitzend-maschine', name: 'Wadenheben sitzend', muskel: 'waden', weitereMuskeln: [], geraet: 'maschine', art: 'gewicht', suchworte: ['Seated Calf Raise', 'Calf Raises', 'Wadenmaschine sitzend'] },
]
