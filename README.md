# BLOCKFEUER – Multiplayer-Shooter im Browser

Ein 3D-Shooter im Stil von CS, der komplett im Browser läuft. Über **GitHub Pages** liegt das Spiel unter einer festen Adresse im Netz: Einer klickt auf **Spiel erstellen**, schickt den Link herum, alle anderen klicken nur noch auf **Beitreten** – keine Installation, kein Server, kein Account.

**Jetzt spielen:** <https://thehypaaa.github.io/Blockfeuer-Verbesserungen/>

- **Spielmodi:** **Suchen & Zerstören** (wie in CS: Bombe legen/entschärfen, ein Leben pro Runde, Kaufmenü, 7 Runden gewinnen), **Duell** (alle mit derselben Zufallswaffe, ein Leben, 5 Runden gewinnen), Gun Game (zwei Kills = nächste Waffe, auf der letzten Stufe gewinnt ein Tomahawk-Kill), Deathmatch (freie Waffenwahl, 40 Kills gewinnen) und **Punkt erobern** (Team Blau gegen Rot, 180 Punkte gewinnen)
- **Karten:** **Werk** (Industriegelände im CS-Stil: A-Lang, begehbare Lagerhalle mit Hochregalen, Mitte mit Pförtnerhaus, Gleis B mit begehbarem Güterwagen, Werkstätten mit Fenstern), Altstadt (mit Kenney-Stadthäusern, Straßen, Platz, Park, Parkplatz, Baustelle und begehbaren Häusern), Wüstendorf (klein und schnell), **Gutshof** (kleine, spiegelsymmetrische Karte für Punkt erobern: ummauerter Hof mit überdachtem Brunnen, Scheune mit Heuböden, zweistöckiges Gasthaus mit Laubengang, Wehrturm, Wachhäuser mit Dachterrasse, Bauernhaus und Schmiede – begehbare Häuser, Treppen und erhöhte Positionen), **Bergstation** (verschneites Bergdorf mit Schneefall: Talstation, Dorfplatz mit Christbaum, zweistöckiger Gasthof, Skiverleih, Pension, Eisplatz, Holzhof und Piste), **Dschungeltempel** (Ruinenstadt mit begehbarer Stufenpyramide, Bächen, Wasserfällen und Säulenhallen) und **Küstenland** (groß und hügelig: Dorf, zwei Stützpunkte, Bahnhof, Hafen mit Containern und Frachtschiff, Waldstück – fünf Eroberungspunkte)
- **3D-Modelle:** Waffen aus dem *Ultimate Gun Pack* von Quaternius (AR-47 und M4 sind eigene Modelle aus `tools/ak47.py` und `tools/m4a1.py`), Gebäude und Skyline aus dem *City Kit (Commercial)* von Kenney, animierte Zombies, Fahrzeuge und Endzeit-Requisiten aus dem *Zombie Apocalypse Kit* (Quaternius), Bäume, Kakteen und Felsen aus dem *Ultimate Nature Pack* (Quaternius), Autos, Ampeln und Müllcontainer aus *KayKit City Builder Bits*, Möbel aus dem *Furniture Kit* (Kenney) und Laternen aus *City Kit Roads* (Kenney) – alle CC0
- **Loadout vor jedem Spawn:** Primär- und Sekundärwaffe (auch **Jagdbogen**, **Langschwert** und **Tomahawk**), Visier (Kimme & Korn, Mini-Reflex, Rotpunkt, Holo, Prisma 2×, ACOG, Wärmebild, Zielfernrohr), Mündung (Schalldämpfer, Kompensator, Feuerdämpfer, Langer Lauf), Unterlauf (Vertikalgriff, Winkelgriff, Handstopp, Zweibein, Laser) und Magazin (erweitert, Trommel, Schnellzieh)
- **Zielen über das Visier** mit Rechtsklick, **Nachladeanimationen** (Magazin fällt zu Boden und wird eingeschlagen, Spannhebel beim Leer-Nachladen, Patronen einzeln aus der Hand, Revolver-Schnelllader, Pumpe, Kammerstängel mit der Hand – bei Scharfschützengewehren zeigt ein Ring am Fadenkreuz, wann wieder geschossen werden kann)
- **Spielerfiguren:** Soldaten aus runden Formen mit Tarnmuster in der Spielerfarbe, Plattenträger mit Magazintaschen, Rucksack, Armbinde, Helm mit Schutzbrille; Arme greifen per IK an die Waffe, Beine laufen mit Kniegelenken, eigene Posen für Ducken, Springen und Rutschen
- **Grafik:** Low-Poly-Stil mit flächigen Materialien, auf der Karte Werk mit Oberflächenstruktur und weichen Raumschatten (`env.detail` der Karte in shared.js, ab Grafikstufe Mittel), Einschusslöcher je Material, Echtzeit-Schatten, spiegelnde Fenster, Himmel mit Wolken, drei Qualitätsstufen (Standard: Mittel)
- **Utility:** HE-, Blend- und Rauchgranate, Medipacks
- **News im Hauptmenü:** Neben dem Menü stehen die Neuerungen der letzten zwei Updates. Updates vom selben Tag werden dabei zu einem Eintrag zusammengefasst (Daten in `NEWS` in game.js – bei jedem Update oben einen Eintrag einfügen; `NEWS_BUNDLE_DAYS` legt fest, wie viele Tage Abstand noch gebündelt werden, 0 = gleicher Tag)
- **Werkzeug-Slot (Taste T):** Claymore, Panzermine (beide können angeschossen und gesprengt werden), Raketenwerfer, Molotow, Alarm-Sensor, Schutzschild oder Enterhaken – im Loadout wählbar
- **Wallbang:** Kugeln gehen durch dünne Wände, Holzkisten und Autos – mit weniger Schaden, je nach Waffe und Material
- **Killcam & Zuschauen:** Nach dem Tod zeigt die Killcam die letzten Sekunden aus Sicht des Gegners – mit seiner Waffe in der Hand, Rückstoß, Mündungsfeuer und Zielfernrohr; in Rundenmodi schaust du danach Mitspielern über die Schulter
- **Bewegung:** Sprinten, Rutschen, an Kanten hochziehen, über niedrige Hindernisse flanken, **durch Fenster hechten** und Wandsprung – alles mit der Sprungtaste
- **Minikarte** oben links (Mitspieler, Bombenplätze, Punkte; Gegner nur, wenn sie laut schießen oder markiert sind) und **Kartenabstimmung** am Spielende (Taste 1–3)
- **Einstellungen:** Fadenkreuz (Farbe, Länge, Dicke, Abstand, Punkt, Umriss, dynamisch), eigene Empfindlichkeit für Zielen und Zielfernrohr, **Tasten frei belegen**, Killcam und Minikarte an/aus
- **Fahrzeuge auf Küstenland:** ziviles Quad (Fahrer + Beifahrer) und Militär-Quad mit drehbarem MG auf der Ladefläche, das ein zweiter Spieler bedient
- **Belohnung:** Wer eine Runde gewinnt, öffnet ein Glückspaket mit einem zufälligen Waffen-Skin
- **Lobby:** Nach dem Erstellen landet ihr in einer Lobby mit Spiel-Code, Spielerliste, Modus, Karte, Anzahl und Stärke der Bots – erst der Host startet das Spiel. Nach jeder Runde geht es dorthin zurück.
- **Zombies:** Koop-Modus auf der eigenen Karte „Tankstelle“ (Dämmerung): Welle um Welle von Zombies, Coins für Kills, Shop mit Waffen, Munition, Granaten, Medipacks, Schutzweste und Geschütztürmen
- **Häuserkampf (6 Levels, Leicht bis Elite):** Sechs geführte Einsätze im Detailgrad der Karte Werk – **Vorstadthaus** (Vorgarten → Flur → Wohn-/Esszimmer → Küche → Hauswirtschaftsraum → Treppe → Kinderzimmer, Bad, Schlafzimmer → Balkon), **Stadthaus & Ladenzeile** (Café → Küche → Lager → Hinterhof → Außentreppe → Laubengang → Wohnung → Dach), **Bürokomplex** (Empfang → Sicherheitsschleuse → Archiv → Großraumbüro → Konferenzraum → Teeküche → Treppenhaus → Serverraum → Sicherheitszentrale → Galerie → Chefbüro) **Industrie-Festung** (Kontrollposten → Containerhof → Laderampe → drei Hochregalgänge → Werkstatt → Maschinenhalle → Laufsteg → Kontrollraum → Leitstand), **Hotel Imperial** (Vorfahrt → Lobby → Hotelbar → Restaurant → Hotelküche → Personalgang → Personaltreppe → Hotelflur → Zimmer 205/202 → Verbindungstür → Zimmer 203 → Suite → Schlafzimmer → Dachterrasse) und **Frachtschiff Nordstern** (Kai → Gangway → Vorschiff → Ladeluke → Laderaum → Schott → Maschinenraum → Kombüse → Messe → Kabinendeck → Kapitänskajüte → Brücke). Jeder Raum kommt in fester Reihenfolge, Abkürzungen sind verschlossen (Türen, Glasfenster, Absperrungen), ein **Wegpfeil** zeigt den nächsten Raum (Name oben in der Leiste), Pfeile am Boden die Laufrichtung, und „Raum geräumt ✓“ meldet jeden geräumten Abschnitt. Dazu steigende Ziel-Mechaniken (beweglich, gepanzert, zeitbegrenzt, Ziele hinter Glas, aktives Gegenfeuer + Blendgranaten-/HE-Taktik), Bestzeiten und Medaillen (Gold/Silber/Bronze). Den Enterhaken gibt es im Häuserkampf nicht
- **Erfolge (28 Achievements):** Dauerhaft im Browser gespeicherter Fortschritt in den Kategorien Kampf, Häuserkampf, Modi und Bewegung – mit Übersichtsdialog, Fortschrittsbalken und Toast-Benachrichtigungen beim Freischalten
- **Verbesserter Netcode:** Dual-Channel-WebRTC (unzuverlässiger Fast-Channel für 30-Hz-Snapshots ohne Head-of-Line-Blocking), adaptiver Jitter-Puffer mit Extrapolation, geduckter Hitbox-Lag-Ausgleich mit Server-Zeitsynchronisation und Live-Telemetrie (Ping, Jitter, Verlust, 2CH)
- **Schießstand:** Alle Waffen mit allen Aufsätzen ausprobieren, Scheiben auf 10/25/50 m, 45-Sekunden-Challenge sowie ein eigener **Hüpf-Parkour & Häuserkampf-Parcours (House Clearing)** mit 4 Räumen und interaktiven Klappzielen (Rekorde werden gespeichert)
- **Außerdem:** Scoreboard (Tab), Killfeed, Chat, Kopfschüsse, Bots in drei Stärken, bis zu 12 Spieler

---

## 1. Auf GitHub Pages bereitstellen (einmalig, ca. 5 Minuten)

Du brauchst nur einen kostenlosen GitHub-Account.

1. Auf <https://github.com/new> ein neues Repository anlegen, z. B. `blockfeuer`. Sichtbarkeit **Public** (GitHub Pages ist im Gratis-Tarif nur für öffentliche Repositories verfügbar).
2. Dateien hochladen – eine der beiden Varianten:
   - **Im Browser:** Im neuen Repository auf **uploading an existing file** klicken, den **Inhalt** dieses Ordners (nicht den Ordner selbst) hineinziehen – inklusive des Ordners `assets` – und **Commit changes** drücken.
     Wichtig: Die Datei `.nojekyll` beginnt mit einem Punkt und wird vom Explorer/Finder evtl. ausgeblendet. Fehlt sie, funktioniert es trotzdem.
   - **Mit Git:**
     ```bash
     cd blockfeuer
     git init -b main
     git add .
     git commit -m "BLOCKFEUER"
     git remote add origin https://github.com/DEIN-NAME/blockfeuer.git
     git push -u origin main
     ```
3. Im Repository auf **Settings → Pages** gehen. Bei *Build and deployment* als **Source** „Deploy from a branch“ wählen, **Branch** `main` und Ordner `/ (root)`, dann **Save**.
4. Nach ein bis zwei Minuten steht oben auf der Seite die Adresse, z. B. `https://dein-name.github.io/blockfeuer/`. Das ist ab jetzt euer Spiel-Link.

Änderungen am Spiel lädst du einfach neu ins Repository hoch – GitHub Pages veröffentlicht sie automatisch.

## 2. Mit Freunden spielen

1. **Einer erstellt das Spiel:** Seite öffnen, Namen eingeben, **Spiel erstellen**. Der Browser dieser Person ist jetzt der Host (er rechnet Treffer, Bots und Runden).
2. **Lobby:** Oben steht groß der **Code** und der Einladungslink (**Link kopieren** → in Discord/WhatsApp schicken). Der Host stellt Spielmodus, Karte, Anzahl der Bots und deren Stärke ein; alle sehen die Spielerliste (im Modus „Punkt erobern“ mit Teams). Mit **Loadout vorbereiten** kann jeder schon seine Waffen wählen.
3. **Freunde treten bei:** Link öffnen (oder im Startmenü den Code eintippen), Namen eingeben, **Beitreten** – sie erscheinen sofort in der Lobby.
4. **Spiel starten:** Der Host drückt **Spiel starten**. Nach Rundenende geht es automatisch zurück in die Lobby; der Host kann auch jederzeit über **Esc → Zurück zur Lobby** abbrechen. Verlässt der Host das Spiel, ist es für alle vorbei; beim eigenen Node-Server übernimmt der nächste Spieler die Lobby.

**Gleiche Version:** Alle müssen dieselbe Spielversion haben. GitHub Pages hält Dateien bis zu 10 Minuten im Cache – hat jemand nach einem Update noch die alte Version, lehnt der Host den Beitritt ab und oben erscheint ein Hinweis mit **Jetzt neu laden**. Das Startmenü prüft außerdem alle zwei Minuten, ob es eine neuere Version gibt.

**Allein gegen Bots** öffnet dieselbe Lobby nur für dich. Willst du doch Freunde dazuholen, drückst du dort auf **Online stellen**.

**Schießstand** startet sofort einen Übungsplatz nur für dich (kein Internet nötig):
- **B** öffnet die Waffenwahl – Primär- und Sekundärwaffe samt Aufsätzen wechseln sofort.
- Feste Scheiben stehen auf 10 m (gelbe Marke), 25 m (orange) und 50 m (rot); ein Treffer zeigt Ring und Entfernung.
- **E** am Schützentisch startet die **Zielscheiben-Challenge**: 45 Sekunden lang fahren Scheiben quer über die Bahnen oder klappen kurz hoch. Punkte gibt es nach Ring (Volltreffer in der Mitte am meisten), Entfernung und Bewegung. Oben stehen Zeit, Punkte, Treffer/Schüsse und dein Rekord (wird im Browser gespeichert).
- **Parkour & Häuserkampf (House Clearing):** Durch den orange markierten Durchgang rechts im Stand gelangst du in den Übungsbereich mit **Hüpf-Parkour** (Sprungplattformen, Slide-/Duck-Hindernis und Sicherheits-Treppe) sowie einem **4-Raum-Übungshaus** mit Einrichtung, Deckung und 15 interaktiven Klappzielen (rot = Gegner treffen, blau = Zivilist nicht schießen). Alle Ziele reagieren auch im freien Training; **E** im Parcours-Bereich startet den Zeitlauf mit fortschreitend hochklappenden Zielen, Kopftreffer-Bonus (−0,5 s), Zeitstrafen für verpasste Ziele oder Zivilisten (+3 s) und gespeicherter Bestzeit.

Gut zu wissen:
- Die Verbindung läuft direkt zwischen den Browsern (WebRTC). Nur zum Kennenlernen der Browser wird kurz der kostenlose öffentliche Vermittlungsdienst von [PeerJS](https://peerjs.com) benutzt; die Bibliothek wird beim Erstellen/Beitreten von jsDelivr geladen.
- **Der Host muss den Tab offen lassen.** Schließt er ihn, ist die Runde für alle vorbei. Kurz in einen anderen Tab wechseln geht inzwischen: Der Spieltakt läuft in einem Worker, den der Browser nicht drosselt (die eigene Figur des Hosts steht dann still). Ganz zuverlässig bleibt es mit dem Spiel-Tab im Vordergrund.
- Der Host sollte den stärksten Rechner und die beste Internetverbindung haben. Für 2–8 Spieler reicht ein normaler Laptop.
- **Verbindung weg?** Mitspieler verbinden sich automatisch neu (oben erscheint „verbinde neu …“) und behalten in der laufenden Runde Kills, Stufe und Team. Verliert der Host kurz die Verbindung zum Vermittlungsdienst, meldet er das Spiel mit demselben Code neu an – wer schon drin ist, spielt einfach weiter.
- Ins Code-Feld darf man auch den ganzen Einladungslink einfügen. Ist der Vermittlungsdienst beim Erstellen nicht erreichbar, öffnet sich die Lobby trotzdem; **Erneut versuchen** stellt sie online.
- In sehr strengen Netzen (Firmen, manche Schulen, manche Mobilfunk-Hotspots) kann WebRTC blockiert sein. Das Spiel nutzt dann ein TURN-Relais von PeerJS; klappt auch das nicht, kommt die Meldung „Der Host wurde gefunden, aber die direkte Verbindung klappt nicht“. Dann hilft ein anderes Netz (z. B. Handy-Hotspot) oder die Variante mit eigenem Server (Abschnitt 4).
- Chrome, Edge und Firefox funktionieren am besten; Safari geht meist auch.

## 3. Steuerung

| Taste | Aktion |
|---|---|
| W A S D | Laufen |
| Maus | Zielen, Linksklick schießen |
| Rechtsklick | Über das Visier zielen (Halten oder Umschalten, einstellbar) · mit dem **Tomahawk**: werfen |
| Leertaste | Springen · vor einer Kante (bis gut 2 m): **hochziehen** · vor einem niedrigen Hindernis: **drüber flanken** · vor einem Fenster: **hindurchhechten** · in der Luft nahe einer Wand: **Wandsprung** (bis zu zweimal pro Sprung) |
| Shift | Sprinten (nur vorwärts; beim Sprinten kein Schießen und Zielen) |
| Strg oder C | Ducken (genauer) |
| Sprinten + C (oder Strg) | **Rutschen (Slide):** gut 5 m flach über den Boden gleiten, leicht lenkbar. Schießen und Zielen gehen dabei (halbe Bewegungsstreuung), Leertaste = Slide-Sprung mit Schwung. C loslassen beendet das Rutschen |
| X | Leise gehen (langsam, keine Schrittgeräusche) |
| R | Nachladen (bei der Schrotflinte: Schießen bricht das Nachladen ab) |
| 1 / 2 / 3 / Q | Primärwaffe / Sekundärwaffe / Messer / letzte Waffe |
| V | Schneller Messerangriff – sticht sofort zu und wechselt danach zurück zur Waffe |
| F | Killserien-Belohnung einsetzen (die zuletzt verdiente zuerst) |
| 7 | Emote „6 7“: beide Hände wippen im Wechsel, die Kamera schaut von außen zu (Maus dreht um die Figur). Bewegen, Schießen oder 7 beendet es |
| 4 / 5 / 6 | HE- / Blend- / Rauchgranate (G wechselt durch) |
| T | Werkzeug (Claymore, Panzermine, Raketenwerfer, Molotow, Sensor, Schild, Enterhaken) |
| E | In ein Quad einsteigen bzw. aussteigen. Von hinten steigst du direkt ans MG (bzw. auf den Beifahrersitz), sonst auf den Fahrersitz |
| X (im Quad) | Platz wechseln, z. B. vom Fahrersitz ans MG – auch wenn der Fahrersitz danach leer ist |
| Tab | Scoreboard |
| Enter | Chat |
| B | Suchen & Zerstören: Kaufmenü (Kaufzeit) · Zombies: Shop öffnen · Schießstand: Waffe wählen |
| E halten | Suchen & Zerstören: Bombe auf Platz A/B legen (Angreifer mit Bombe) bzw. entschärfen (Verteidiger an der Bombe) |
| Leertaste / Klick (tot) | Killcam überspringen · beim Zuschauen: nächster Spieler |
| 1 / 2 / 3 (Spielende) | Für die nächste Karte abstimmen |
| E | Schießstand: Challenge oder Parkour & Häuserkampf starten (sonst: Fahrzeug) |
| Esc | Menü: Loadout, Maus, Sichtfeld, Lautstärke, Grafik, Vollbild, Zielen-/Zielfernrohr-Empfindlichkeit, Fadenkreuz, Tastenbelegung, Killcam, Minikarte, zurück zur Lobby, Einladungslink |

Alle Tasten außer Tab, Enter und Esc lassen sich unter **Esc → Tastenbelegung** ändern. Belegst du eine Taste, die schon vergeben ist, tauschen die beiden Aktionen.

**Strg+W:** Wer geduckt vorwärts läuft oder aus dem Sprint rutscht, drückt Strg+W – das schließt normalerweise den Browser-Tab. Im Spiel fragt der Browser deshalb vorher nach („Seite verlassen?“ → *Abbrechen*). Sicherer ist **Esc → Vollbild**: Im Vollbild sperrt das Spiel die Tastenkombination (Chrome/Edge). Alternativ duckt auch **C**.

Läuft das Spiel ruckelig: **Esc → Grafik → Niedrig** (schaltet die Schatten ab und rendert mit geringerer Auflösung).

## Loadout und Aufsätze

Nach jedem Tod (und beim Beitreten) öffnet sich der Loadout-Bildschirm. Im Deathmatch wählst du Primär- und Sekundärwaffe, im Gun Game bestimmt die Stufe die Waffe; Aufsätze rüstest du für jede Waffe einzeln aus. Das Loadout wird im Browser gespeichert.

| Aufsatz | Wirkung |
|---|---|
| Rotpunkt / Holo | klares Absehen, 1,25–1,3-facher Zoom, Holo zielt etwas schneller |
| Mini-Reflex | grüner Punkt, 10 % schneller im Ziel, auch für Pistolen |
| Prisma 2× | Hufeisen-Absehen, 1,8-facher Zoom, freie Sicht am Rand |
| Wärmebild | Gegner leuchten weiß, 2,2-facher Zoom, langsamstes Visier; sieht nicht durch Wände oder Rauch (Sturmgewehre, LMG, Scharfschützen) |
| ACOG 3,5× | starker Zoom für weite Distanzen, langsameres Zielen |
| Zielfernrohr | nur Scharfschützengewehre, sehr starker Zoom |
| Schalldämpfer | leiser, keine Leuchtspur, kein Mündungsfeuer, −15 % Reichweite |
| Kompensator | −25 % Rückstoß |
| Feuerdämpfer | kein Mündungsfeuer, −10 % Rückstoß |
| Langer Lauf | +25 % Reichweite, 12 % langsamer zielen (nicht für Pistolen und Schrotflinte) |
| Vertikalgriff / Winkelgriff | −20 % Rückstoß bzw. 30 % schneller zielen |
| Handstopp | 15 % schneller zielen, −15 % Streuung aus der Hüfte |
| Zweibein | im Ducken −50 % Rückstoß, 10 % langsamer zielen (LMG, Scharfschützen) |
| Laser | −35 % Streuung aus der Hüfte – aber der Strahl ist für alle sichtbar |
| Erweitertes / Schnellzieh-Magazin | +50 % Munition bzw. 30 % schneller nachladen |
| Trommel | doppelte Munition, 40 % langsameres Nachladen, 12 % langsamer zielen (Viper, M4, AR-47) |

## Killserien

Wer im **Deathmatch** oder bei **Punkt erobern** mehrere Gegner hintereinander ausschaltet, ohne selbst zu sterben, verdient Belohnungen. Unten in der Mitte siehst du deine Serie und die nächsten Stufen; mit **F** setzt du eine verdiente Belohnung ein. Verdiente Belohnungen bleiben auch nach dem eigenen Tod erhalten (bis zum Rundenende).

| Kills in Folge | Belohnung | Wirkung |
|---|---|---|
| 5 | Aufklärungsdrohne | Kreist 20 s über der Karte; alle Gegner leuchten für dich (im Team-Modus für dein ganzes Team) rot durch Wände |
| 10 | Gelenkte Rakete | Kamera wechselt in die Rakete hoch über der Karte: Maus lenkt, Linksklick = Turbo. Großer Einschlag (Radius 7,5 m), Gegner sind markiert. Dein Körper bleibt dabei stehen und ist angreifbar |
| 15 | Luftschlag | Fadenkreuz auf eine Stelle richten, F drücken: rote Rauchmarkierung, nach knapp 3 s überfliegt ein Bomber die Stelle in deiner Blickrichtung und wirft fünf Bomben in einer Reihe |
| 20 | Juggernaut | Gepanzerter Anzug mit 300 Leben und MG mit endloser Munition; dafür langsamer, kein Rutschen, und für alle gut erkennbar |

- Kills durch Rakete und Luftschlag zählen **nicht** für die eigene Serie. Eigene Belohnungen treffen dich nicht selbst, Teamkameraden auch nicht.
- **Kopfgeld:** Wer eine Serie ab 5 beendet, bekommt eine Ansage für alle und +30 Leben zusätzlich zur normalen Kill-Heilung.
- Alle sehen im Killfeed, wer eine Serie erreicht und welche Belohnung eingesetzt wird; Gegner werden vor Rakete und Luftschlag gewarnt.
- **Gun Game:** keine Killserien. **Zombies:** dieselben Belohnungen nach 25/50/75/100 Zombies ohne eigenen Tod.
- **Bots** verdienen auch Serien und setzen ihre Belohnungen nach ein paar Sekunden automatisch ein.

## Touch-Steuerung (iPad / Tablet)

Im Hauptmenü wählst du unter **Steuerung** zwischen „Maus & Tastatur“ und „Touch (iPad / Tablet)“. Auf Geräten ohne Maus ist Touch schon vorausgewählt; die Wahl wird gespeichert und lässt sich im Pausenmenü ändern.

- **Linke Bildschirmhälfte:** Daumen auflegen, dort erscheint ein Stick. Wenig auslenken = langsam gehen, ganz nach vorne = sprinten. Im Quad: vor/zurück = Gas/Bremse, seitlich = lenken.
- **Rechte Bildschirmhälfte:** wischen zum Umschauen (Empfindlichkeit im Pausenmenü unter „Wisch-Empfindlichkeit“).
- **Knöpfe rechts:** Feuer (beim Halten weiter wischen zum Zielen), Zielen (an/aus), Sprung, Ducken (an/aus, im Sprint = Rutschen), Laden, Waffe wechseln, Granate, Werkzeug, Messer. Links am Stick gibt es einen zweiten Feuerknopf.
- **Kontext:** Der Knopf **E** erscheint bei Quads (einsteigen, aussteigen) und am Schießstand (Challenge / Parcours), **Platz** im Quad, der **★-Knopf** für eine Killserien-Belohnung.
- **Oben links:** ☰ Pause/Einstellungen/Loadout, Scoreboard, Chat, Emote „6 7“ und im Zombie-Modus bzw. am Schießstand der Shop/Loadout-Knopf.
- Tipp: In Safari über „Teilen → Zum Home-Bildschirm“ hinzufügen, dann startet Blockfeuer im Vollbild ohne Adressleiste.

## Werkzeug-Slot

Neben Primär- und Sekundärwaffe wählst du im Loadout ein **Werkzeug** (nicht im Gun Game, Bogenmodus und Duell; in Suchen & Zerstören wird es gekauft). Taste **T** nimmt es in die Hand, Linksklick legt es vor dir ab bzw. feuert. Abgelegte **Claymores und Panzerminen** können angeschossen oder durch Explosionen zerstört werden – sie explodieren dabei sofort (Kettenreaktionen möglich; der Schütze bekommt die Kill-Wertung).

| Werkzeug | Anzahl | Wirkung |
|---|---|---|
| Claymore | 2 | Richtmine mit sichtbarem Stolperlaser (eigenes Team grün, Gegner rot): explodiert nach vorne, wenn ein Gegner davor vorbeiläuft – oder rundum, wenn sie angeschossen wird. Scharf nach 1,5 s |
| Panzermine | 2 | Liegt flach am Boden, reagiert auf **Fahrzeuge mit Gegnern** (zerstört ein Quad fast sicher) und explodiert ebenfalls sofort bei Beschuss |
| Raketenwerfer | 3 Raketen | Rakete mit leichtem Bogen, großer Explosion (auch gegen Fahrzeuge: ein ziviles Quad fällt mit einem Treffer, das Militär-Quad mit zwei). Nachladen dauert 2,4 s |
| Molotow | 2 | Brandflasche: zerplatzt beim ersten Aufprall und setzt den Boden 7 s in Brand (Radius gut 3 m, 22 Schaden pro Sekunde). Eine Rauchgranate löscht das Feuer |
| Alarm-Sensor | 2 | Kleiner Pfosten: erkennt Gegner im Umkreis von 9 m (mit Sichtlinie) und zeigt sie dir und deinem Team gut 2 s lang durch Wände und auf der Minikarte – mit Piepton |
| Schutzschild | 1 | Aufstellbare Deckung (1,6 m breit), Kugeln gehen nicht durch. Hält 400 Schaden aus, Explosionen setzen ihm stark zu. Steht 90 s |
| Enterhaken | 3 | Seil bis 30 m an eine Wand, Kante oder ein Dach schießen: Die Kralle fliegt sichtbar am Seil, dann zieht es dich hin. An einer Kante ziehst du dich automatisch hoch (auch über Brüstungen aufs Dach). Ohne Kante bleibst du an der Wand hängen: Springen = abstoßen bzw. hochziehen, C = loslassen. Während des Zugs löst Springen das Seil mit Schwung |

Von jeder Sorte liegen höchstens zwei Stück pro Spieler; das älteste verschwindet beim dritten. Abgelegte Claymores und Minen bleiben bis zu 4 Minuten liegen.

## Fahrzeuge

Auf **Küstenland** stehen Quads: in jedem Lager zwei zivile und ein Militär-Quad, dazu weitere am Dorf, am Bahnhof, am Hafen und vor den beiden Stützpunkten. Mit **E** steigst du ein und wieder aus: Stehst du hinter dem Quad, kommst du direkt ans MG bzw. auf den Beifahrersitz, sonst auf den Fahrersitz (ist der gewünschte Platz besetzt, nimmst du den anderen). Mit **X** wechselst du im Quad den Platz – so kannst du auch allein anhalten, ans MG springen und wieder zurück ans Steuer. Ohne Fahrer bleibt das Quad stehen.

| | Ziviles Quad | Militär-Quad |
|---|---|---|
| Plätze | Fahrer + Beifahrer | Fahrer + MG-Schütze auf der Plattform |
| Tempo | bis 61 km/h, wendig | bis 54 km/h, etwas träger |
| Panzerung | 240 | 340 |
| Bewaffnung | Beifahrer schießt mit der eigenen Waffe | drehbares MG mit endloser Munition, überhitzt bei Dauerfeuer |

- **Fahrer:** W/S Gas und Bremse (rückwärts), A/D lenken, Leertaste Handbremse. Die Kamera schaut von hinten; mit der Maus schaust du dich um, nach kurzer Zeit schwenkt sie wieder hinter das Quad. Bergauf wird das Quad langsamer, über Kuppen springt es. Die Reifen haben echte Haftung: In schnellen Kurven rutscht das Quad etwas, es neigt sich nach außen und taucht beim Bremsen ein; an Wänden schrammt es entlang.
- **Driften:** Bei Tempo (ab gut 20 km/h) **Leertaste + Lenken** – das Heck bricht aus. Weiter in die Kurve lenken hält den Driftwinkel, Gas hält das Tempo, **Gegenlenken** fängt den Drift ab. Wer länger als eine Sekunde driftet und dann abfängt, bekommt einen **Drift-Boost** (kurz bis 20 % schneller). Die Anzeige unten zeigt „DRIFT x,x s“, ✦ = Boost bereit. Andere sehen Reifenqualm und hören das Quietschen. Touch: Bremse-Knopf + Stick seitlich.
- **MG-Schütze:** Maus dreht das MG, Linksklick feuert. Wer zu lange durchhält, muss warten, bis der Lauf abgekühlt ist. Ohne Schützen zeigt das MG starr nach vorne und dreht mit dem Quad mit.
- **Springen:** Über Kuppen und Schanzen hebt das Quad ab, wenn es schnell genug ist. Harte Landungen bremsen.
- **Beifahrer:** schaut aus den eigenen Augen und schießt ganz normal (auch Granaten und Raketenwerfer).
- **Schaden:** Kugeln treffen zuerst die Karosserie (40 % Schaden), Explosionen voll. Wird ein Quad zerstört, sterben die Insassen; das Wrack brennt kurz und das Quad steht nach 25 s wieder an seinem Platz. Verlassene Quads kehren nach 90 s zurück. Ab etwa 22 km/h überfährt man Gegner.
- Eigenes Team beschädigt besetzte eigene Fahrzeuge nicht.

### V-22 Osprey

Auf beiden Landeplätzen von Küstenland steht ein Osprey. Dort ist er fest abgestellt, aber begehbar: hinten über die Rampe oder auf beiden Seiten durch die Öffnung hinter dem Cockpit. Durch den Laderaum kommst du bis zu den Pilotensitzen. An jeder Seitenöffnung ist eine **Bord-Minigun** montiert: **E** übernimmt sie und lässt sie wieder los, die Maus schwenkt (begrenzt auf die jeweilige Seite), Linksklick feuert. Die Läufe brauchen einen Moment zum Anlaufen und überhitzen bei Dauerfeuer. Auf anderen Karten lässt er sich mit `osprey(K, x, y, z)` in `shared.js` aufstellen.

#### Osprey fliegen (Karte „Fliegerhorst“)

**Osprey fliegen** im Menü startet die Übungskarte sofort nur für dich; als Modus **Osprey-Übung** in der Lobby geht es auch mit mehreren. Es gibt keine Gegner.

| Taste | Touch | Wirkung |
|---|---|---|
| Leertaste / C | Steigen / Sinken | steigen, sinken und landen |
| W / S, A / D | Stick | Tempo, drehen bzw. Kurve fliegen |
| ← / → | – | im Schweben seitwärts |
| R | Rotoren | Rotoren kippen: Schweben oder Flugzeug |
| V | Ansicht | Cockpit oder Außenansicht |
| X | Platz | Pilot, Minigun links, Minigun rechts, Kopilot |
| E | E | hinsetzen, aufstehen; im Flug kann man im Laderaum herumlaufen |

Ein Trupp aus sechs Soldaten wartet am Stützpunkt. Landest du in der markierten Zone, laufen sie über die Rampe hinein und am Ziel wieder hinaus. Landezonen: A Bergplateau, B Dorf, C Strand, D Frachter. Für die Miniguns stehen Ziele auf dem Schießplatz und in der Bucht, einige davon fahren. Ohne Pilot hält der Osprey im Schweben die Position und kreist als Flugzeug. Harte Landungen kosten Zustand, am Stützpunkt wird repariert; nach einem Absturz steht nach 9 Sekunden ein neuer bereit. Wer hinausspringt, landet am Fallschirm.

Technik: `flyStep` in `shared.js` rechnet das Flugmodell (beim Piloten, ohne Pilot beim Host), `setRigs` macht den fliegenden Rumpf begehbar, `buildFlug` baut die Karte.

## Küstenland (große Karte)

Etwa 230 × 190 m mit echtem Gelände (Hügel, Senken, Sandstrand, Meer) und Quads zum Fahren.

| Punkt | Ort | Was dort steht |
|---|---|---|
| A | Stützpunkt West | Zaun mit Toren, Landeplatz mit Sandsack-Nestern, Wachtürme mit Treppen, Unterkunft, Halle mit Lkw, Kommandoposten mit Dachterrasse, Wasserturm, Funkmast |
| B | Bahnhof | Empfangsgebäude mit Uhrturm, zwei Bahnsteige mit Dach und Wartehäuschen, Stellwerk; Gleise quer über die Karte bis in den Hafen, Güterzug |
| C | Dorf | Dorfplatz mit Brunnen, Kirche mit Turm, begehbare Häuser mit Möbeln, Scheune, Gärten |
| D | Hafen | Containerlager mit Gassen, Lagerhalle, zwei Portalkräne, Büro; Frachtschiff am Kai, über eine Gangway begehbar |
| E | Stützpunkt Ost | wie Stützpunkt West, gespiegelt |

- Im Norden liegt ein Waldstück mit Hochsitz auf einem Hügel, dazwischen Hügel mit Felsen und Bäumen.
- **Zwischen den Punkten:**
  - Auf den beiden großen Hügeln stehen Ruinen mit halbhohen Mauern und einem Schornstein. Von dort überblickt man das Gelände.
  - Im Osten liegen Felder mit Weizen (geduckt bist du darin versteckt), Acker, Heuballen, Silo und Vogelscheuche. Im Westen gibt es einen Obstgarten mit Bienenstöcken und Geräteschuppen.
  - An der Straße zum Bahnhof stehen eine Tankstelle mit begehbarem Laden und daneben ein Teich mit Steg, Ruderboot und Schilf. Entlang der Straße verläuft eine Stromleitung.
  - Auf den Straßen zwischen Dorf und Stützpunkten steht je ein Kontrollposten mit Wachhäuschen, Schranke und Sandsäcken. Auf dem Dorfplatz geben Marktstände Deckung.
  - Am Strand im Nordwesten gibt es einen Badesteg mit Booten, Strandhütten, einen Rettungsturm, Sonnenschirme, Palmen und ein Volleyballnetz.
  - Im Hafen stehen ein Tanklager, Prellböcke am Gleisende und Signale entlang der Strecke. Auf dem Meer fahren Segelboote und Kutter, am Horizont liegt ein Frachter.
- **Sprungschanzen:** Vor beiden Teamlagern liegt eine Schanze aus Erde. Mit Vollgas springt das Quad bis zu etwa 10 m weit.
- **Punkt erobern** auf Küstenland: Jeder gehaltene Punkt bringt deinem Team 0,4 Punkte pro Sekunde, 300 gewinnen. Oben siehst du A–E in der Farbe des Besitzers, im Bild schweben Markierungen mit Entfernung über den Punkten.
- **Spawn:** Blau startet im Lager im Osten, Rot im Westen. Sobald dein Team Punkte hält, spawnst du auch in deren Nähe (nicht, solange dort gekämpft wird).
- Deathmatch und Gun Game gehen auf der Karte auch – dann wird überall gespawnt.

## Bogen, Schwert und Tomahawk

- **Jagdbogen** (Primärwaffe): Maus halten spannt den Bogen und legt ihn an – er kommt aus der lockeren Haltung an der Seite hoch vors Gesicht, die Pfeilspitze sitzt knapp neben dem Fadenkreuz (gut eine halbe Sekunde bis voll gespannt), loslassen schießt. Je stärker gespannt, desto schneller und genauer fliegt der Pfeil und desto mehr Schaden macht er (bis 80, Kopftreffer doppelt). Pfeile fliegen sichtbar mit Fallkurve – auf Entfernung etwas höher zielen. Lautlos, nach jedem Schuss wird automatisch ein neuer Pfeil eingelegt. Rechtsklick zoomt leicht.
- **Langschwert** (Sekundärwaffe): weiter, breiter Hieb (3 m), 75 Schaden – zwei Treffer reichen.
- **Tomahawk** (Sekundärwaffe, letzte Stufe im Gun Game): Linksklick = Hieb (2,5 m, 65 Schaden, Kopf ×1,4), **Rechtsklick = Werfen** – der Tomahawk fliegt sichtbar mit Fallkurve und tötet bei einem Treffer sofort. Danach steckt er in der Wand bzw. liegt beim Getroffenen auf dem Boden (gelber Ring): drüberlaufen hebt ihn auf, sonst ist er nach 9 Sekunden von selbst wieder da. Ohne Tomahawk in der Hand wechselt das Spiel zur Hauptwaffe. Bots werfen ihn auch.
- Alle drei haben keine Aufsätze, Skins aus dem Glückspaket passen aber. Für das Langschwert gibt es zusätzlich vier **Laserschwert**-Skins (Blau, Grün, Rot, Violett), die jeder sofort im Loadout unter „Skin“ wählen kann – mit leuchtender Klinge und eigenem Summ-Klang beim Ziehen und Schlagen.

## Glückspaket und Skins

Gewinnt ein Spieler eine Runde (Bots bekommen nichts), bekommt er ein Glückspaket mit einem zufälligen Skin. Mit **Ausrüsten** kommt der Skin ab dem nächsten Spawn auf die Waffe – und alle anderen sehen ihn auch.

| Seltenheit | Chance | Beispiele |
|---|---|---|
| Gewöhnlich | 55 % | Waldtarn, Wüstentarn, Stadttarn, Rost |
| Selten | 25 % | Arktis, Tiger, Kobalt, Zebra |
| Episch | 13 % | Neonrausch, Sonnenuntergang, Karbon, Ozean |
| Legendär | 5,5 % | Drachenfeuer, Chrom |
| Mythisch | 1,5 % | Reines Gold, Galaxie |

Messer-Skins gibt es nur ab Legendär. Das Inventar gehört zum Browser (keine Benutzerkonten).

## Zombie-Modus

In der Lobby **Zombies** wählen – die Karte „Tankstelle“ wird automatisch gesetzt, Bots spielen nicht mit (nur ihr gemeinsam, bis 12 Spieler).

- **Ablauf:** 12 Sekunden Vorbereitung, dann kommen die Zombies durch die Lücken im Zaun. Ist eine Welle komplett erledigt, gibt es 20 Sekunden Pause und einen Coin-Bonus. Jede Welle bringt mehr und stärkere Zombies.
- **Zombie-Arten:** normale Zombies (zwei Modelle); ab Welle 3 schnelle **Läufer** (Rippen-Zombie); ab Welle 4 orange glühende **Explodierer**, die am Spieler (oder beim Tod) platzen und dabei auch andere Zombies zerreißen; ab Welle 5 große **Kolosse** mit viel Leben und hartem Schlag. **Jede 5. Welle ist eine Boss-Welle** mit dem dunkelroten **Schlächter** (sehr viel Leben, reißt Barrikaden schnell ein, lässt immer ein Power-up fallen). Kopfschüsse zählen mehr. Alle Zombies sind animiert (Gehen, Rennen, Schlagen, Treffer-Reaktion, Sterben); Grafikkarten mit zu wenigen Shader-Registern bekommen automatisch die alten Kastenfiguren.
- **Tod:** Wer stirbt, schaut zu und steigt in der nächsten Pause wieder ein. Sind alle gleichzeitig tot, ist das Spiel vorbei („Überrannt!“) und es geht zurück in die Lobby. Ab Welle 5 gibt es für alle ein Glückspaket.
- **Barrikaden:** Die acht Zaunlücken sind mit Brettern vernagelt. Zombies müssen sie erst einreißen (ein Brett pro Schlag). Mit **E halten** nagelst du Bretter wieder an (+10 Coins pro Brett) – aber nicht, solange ein Zombie daran zerrt.
- **Power-ups:** Besiegte Zombies lassen manchmal ein leuchtendes Power-up fallen (Lichtsäule, 25 s lang). Drüberlaufen wirkt für alle: **Max. Munition**, **Insta-Kill** (20 s, jeder Zombie fällt mit einem Treffer, der Boss nimmt vierfachen Schaden), **Doppelte Coins** (20 s), **Atombombe** (alle Zombies außer dem Boss fallen, +400 Coins). Die Restzeit steht oben in der Leiste.
- **Werkstatt und Wunderkiste:** Im Südosten steht eine Werkstatt mit offenem Rolltor (gute zweite Verteidigungsstellung). Darin wartet die **Wunderkiste**: **E** für 950 Coins gibt eine zufällige Waffe (von SMG bis Brute LMG, auch Bogen, Longbow oder Schwert).
- **Coins:** Start mit 500 Coins und der Pistole. +1 pro Treffer, 10/15/60 pro Kill (Zombie/Läufer/Koloss), +5 für Kopfschuss-Kills, Bonus nach jeder Welle.
- **Shop (Taste B, jederzeit – das Spiel läuft weiter!):**

| Kategorie | Angebot |
|---|---|
| Waffen | Revolver 200 · Langschwert 250 · Tomahawk 300 · Viper SMG 400 · Jagdbogen 450 (30 Pfeile) · Breacher 500 · Scout 600 · M4 750 · AR-47 800 · Longbow 1000 · Brute LMG 1200 |
| Ausrüstung | Munition 150 · HE-Granate 150 · Blendgranate 100 (betäubt Zombies) · Medipack 200 · Schutzweste 300 (halbiert Schaden) |
| Stationär | MG-Geschützturm 900 (75 s, 24 m) · Schweres Geschütz 1500 (90 s, 45 m) – werden vor dir aufgestellt, max. 2 pro Spieler |

- **Munition ist begrenzt:** Neben dem Magazin gibt es eine Reserve (rechts unten „30 / 150“). Ist sie leer, hilft nur der Shop.
- Die Aufsätze aus deinem Loadout gelten auch für gekaufte Waffen.

## Suchen & Zerstören

Der CS-Modus: **Angreifer** (starten im Osten) legen die Bombe auf **Platz A oder B** (im Westen), **Verteidiger** verhindern das oder entschärfen sie. Nur auf **Werk**, **Altstadt**, **Wüstendorf**, **Bergstation** und **Dschungeltempel**.

- **Ein Leben pro Runde.** Wer stirbt, sieht die Killcam und schaut danach einem lebenden Mitspieler über die Schulter (Klick = nächster).
- **Später beitreten:** Wer in der Kaufzeit oder in den ersten 8 Sekunden der Runde dazukommt (oder beim Start noch im Loadout steht), spielt sofort mit. Wer später kommt, schaut bis zur nächsten Runde einem Mitspieler zu.
- **Kaufzeit (12 s):** Alle stehen still, mit **B** öffnet das Kaufmenü (auch noch in den ersten 15 s der Runde). Jede Runde gibt es die Pistole gratis. Wer überlebt, behält seine Ausrüstung.
- **Geld:** Start 800 $, Kill +300 $, Rundensieg +3250 $, Niederlage 1400 $ (+500 $ für jede weitere Niederlage in Folge, bis 3400 $), Bombe legen/entschärfen +300 $. Höchstens 9000 $.
- **Die Bombe** trägt ein zufälliger Angreifer (Hinweis oben und auf der Minikarte). Auf einem Platz **E 3,2 s gedrückt halten** – dabei kann man nicht laufen oder schießen. Stirbt der Träger, liegt die Bombe am Boden (für Angreifer markiert) und kann aufgehoben werden.
- **Gelegte Bombe:** explodiert nach 40 s (Piepen wird immer schneller, riesiger Radius). Verteidiger entschärfen mit **E halten** an der Bombe: 7 s, mit **Entschärfer-Set** 3,5 s.
- **Rundensieg:** alle Gegner ausgeschaltet · Zeit (1:45) abgelaufen ohne Bombe → Verteidiger · Bombe explodiert → Angreifer · Bombe entschärft → Verteidiger.
- **Seitenwechsel** nach 6 Runden (Geld und Waffen werden zurückgesetzt), wer zuerst **7 Runden** gewinnt, gewinnt das Spiel.
- Bots kaufen selbst ein, tragen und legen die Bombe und entschärfen sie.

#### Luftangriff (Karte „Kraterinseln“)

**Luftangriff** im Menü startet sofort allein gegen Bots; in der Lobby geht der Modus auch mit Freunden (bis zu 24 Menschen). 23 Angreifer (Blau) treten gegen 17 Verteidiger (Rot) an, freie Plätze füllen Bots auf.

- **Karte:** eine Inselkette von rund 530 × 530 m um eine flache Lagune. Jede Zone hat ihre eigene Insel: das Kap mit Steilküste, der flache Hafen, das Hochland mit dem Depot, der Steinbruch zwischen Felswänden und die Kommandozentrale neben dem Vulkan. Sandbänke verbinden die Inseln, drei Schluchten führen hinauf. Durch das Wasser waten Menschen langsam und ohne Deckung, Bots bleiben auf den Sandbänken.
- **Zonen:** A Küstenbatterie, B Hafen, C Depot, D Steinbruch, E Kommandozentrale. Alle sind von Anfang an offen. Blau gewinnt, sobald es vier der fünf gleichzeitig hält, Rot, wenn die Zeit abläuft. Rot kann Zonen zurückholen. Die erste Eroberung jeder Zone bringt mehr Zeit, ihre Flak fällt aus, und ihr Landeplatz gehört Blau, solange es die Zone hält.
- **Wege hinein:** mit einem der zwei Ospreys vom Schiff zu 15 Absetzstellen, oder zu Fuß und mit dem Militär-Quad aus den zwei Feldlagern am Strand. Landet ein Osprey auf einem eroberten Landeplatz, steigt dort der Nachschub: So viele Angreifer spawnen dann vorne.
- **Gegenstoß:** Rot kann die Feldlager erobern. Blau verliert dann den Einstieg dort, 25 Sekunden und die Hälfte des Nachschubs, bis es das Lager zurückholt. Hält Rot alle Zonen und beide Lager, gewinnt es sofort. Bot-Trupps ziehen von Zeit zu Zeit los, drei Militär-Quads mit MG stehen bereit.
- **Flak:** Acht Geschütze, jede Runde auf 17 Stellungen neu verteilt. Angreifer können sie mit Handwaffen, Sprengstoff oder der Bord-Minigun ausschalten. Nach 75 Sekunden steht das Geschütz wieder, aber in einer anderen Stellung.
- **Bots:** Piloten wählen Absetzstelle, Flugweg und Höhe nach der Lage und weichen bei Beschuss aus. Trupps greifen an, wo wenig Gegner stehen, kommen auch über die Flanke und fahren Quad. Verteidiger verteilen sich nach der Bedrohung.
- **Ereignisse:** Zu zufälligen Zeiten zieht **Nebel** auf (alle sehen weniger weit, auch Bots und Flak), oder eine **Nachschubkiste** landet zwischen den Zonen. Wer vier Sekunden allein daneben steht, bekommt sie: Blau sechs Plätze für vorne, Rot sofort eine neue Flak (stehen noch alle, verliert Blau 30 Sekunden).
- **Platz tauschen:** **B** (Touch: **⇄**) zeigt alle Plätze beider Seiten. Jeden Bot kannst du sofort ablösen, er übernimmt dafür deinen Platz. Plätze echter Spieler lassen sich nicht übernehmen. Spielen mehrere Menschen mit, geht ein Seitenwechsel nur alle 15 Sekunden. Auch **E** am Cockpit oder Geschütz und **X** im Osprey lösen Bots ab.

### Karte Werk

Industriegelände mit drei Wegen von der Laderampe der Angreifer (Osten) zu den Plätzen im Westen:
- **A-Lang** im Norden zwischen Mauer und Lagerhalle, mit Containerlager. Über die Fenster der Halle (Brüstung 1 m) kann man in die Halle hechten.
- **A-Halle:** Die Lagerhalle ist begehbar – Rolltor im Osten, Tür im Westen direkt zum Platz A, dazwischen zwei Hochregale (ein unteres Fach ist frei: geduckt hindurch), Gabelstapler und Brückenkran.
- **Mitte** zwischen den Hallen: Pförtnerhaus mit Schranke (drüber flanken), Rohrbrücke, Container. Am Westende liegen die **Werkstätten** der Verteidiger mit Fenstern zur Mitte, zum Durchgang und nach Westen.
- **Gleis B** im Süden: Kesselwagen, **begehbarer Güterwagen** (beide Schiebetüren offen – hinaufziehen und durchlaufen) und Flachwagen mit Container; Platz B liegt unter einem Portalkran.
- Platz A hat ein Tanklager und einen Wasserturm; gelbe Schilder an den Wänden zeigen den Weg zu A und B.

### Karte Gutshof

Kleine, spiegelsymmetrische Karte (64 × 52 m) für **Punkt erobern**. Rot startet im Westen, Blau im Osten, der Punkt liegt im Brunnenhof in der Mitte (Ring um das Brunnenhäuschen).
- **Brunnenhof:** Gepflasterter Platz mit gemauertem Brunnenhäuschen (2,3 m hoch, Deckung rundum) und zwei Wangenmauern. Sandsäcke, Heuwagen, Tränke und Kisten bieten niedrige Deckung; die Sicht von Spawn zu Spawn ist überall verbaut.
- **Scheune (Norden):** Große Tore im Norden und Süden, in der Halle ein beladener Heuwagen, rechts und links je ein **Heuboden** (Treppe an der Nordwand, Geländer mit Lücke) mit Blick auf den Hof.
- **Gasthaus (Süden):** Zwei Stockwerke mit Schankraum, Kamin und je einer Innentreppe an beiden Enden, oben Gästezimmer mit Fenstern und der **Laubengang** (Balkon) über dem Hof.
- **Wehrturm** (je Seite): Zwei Türen, Schießscharten, Treppe in zwei Läufen bis aufs Dach mit Zinnen – von dort ist der ganze Hof einsehbar.
- **Wachhaus** (je Seite): Wache mit Tisch und Pritsche, Außentreppe auf die **Dachterrasse** mit Brüstung, der Punkt ist von dort gut zu decken.
- **Bauernhaus und Schmiede** (je Seite, außen): Bauernhaus mit Obergeschoss, Balkon und Kamin; die Schmiede hat eine Esse, einen Amboss und eine Dachterrasse über eine Außentreppe.
- **Spawnhof:** Je Seite ein Hof mit Zaun, Mauer als Sichtschutz, Heu, Fässern und zwei offenen Schuppen; mehrere Ausgänge Richtung Torgasse, Wachhaus-Weg und Außenhöfe. Die Wege vom Spawn bis in den Ring sind für beide Teams fast gleich lang (rund 31–35 m).

### Karte Bergstation

Verschneites Bergdorf am späten Nachmittag (76 × 56 m), für alle Kampfmodi. Angreifer bzw. Team Blau starten im Osten am Skibus, Verteidiger bzw. Team Rot im Westen. Wegweiser zeigen zu A und B.
- **Piste (Norden):** Über den 3 m hohen Hügel mit Schneekanone, Felsen und Schneewällen zum **Platz A** in der **Talstation** – Tore im Süden und Osten, Tür im Westen, innen Gondel, Kommandostand und Skiständer.
- **Dorfplatz (Mitte):** Christbaum, vier Marktstände und Lichterketten; hier liegt der Eroberungspunkt. Im Norden der begehbare **Skiverleih** mit Hintertür zur Piste, im Westen die **Pension** zwischen den Plätzen.
- **Gasthof (Süden):** Gaststube mit Tresen, Innentreppe, zwei Zimmer und ein **Balkon** über dem ganzen Dorfplatz.
- **Eisplatz und Dorfgasse (Süden):** Zwischen Banden und Toren hindurch, an der Kapelle vorbei zum **Platz B** im Holzhof mit Holzstapeln und Pistenraupe.

### Karte Dschungeltempel

Überwucherte Ruinenstadt (64 × 50 m), punktsymmetrisch und damit für beide Seiten gleich, für alle Kampfmodi.
- **Stufenpyramide (Mitte):** Unten die Kammer mit leuchtendem Kristall (Eroberungspunkt) und vier Gängen, außen zwei Freitreppen über drei Stufen hinauf zum **Schrein** in 6 m Höhe – beste Übersicht, aber wenig Deckung.
- **Bäche:** Links und rechts der Pyramide, überall durchwatbar, mit Steindamm in der Mitte, umgestürztem Baumstamm und Wasserfall.
- **Säulenhallen** vor den Startbereichen, das Dach ist über eine Treppe erreichbar. Mauern mit Durchbrüchen verdecken die Sicht zum Start.
- **Plätze A und B** im Westen: der Altar unter den Säulen und der Platz vor dem steinernen Riesenkopf. Dazu je Seite ein begehbares Tempelhaus mit halb eingestürztem Dach und eine Ruine unter einem Urwaldriesen.

## Duell

Schnelle Runden mit nur einem Leben: Jede Runde bekommen **alle dieselbe Zufallswaffe** (Pistole bis Longbow, auch Bogen), dazu das Messer. Wer als Letzter steht, gewinnt die Runde (bei Zeitablauf nach 80 s der mit den meisten Leben). Wer zuerst **5 Runden** gewinnt, gewinnt das Spiel. Zu zweit ein echtes 1-gegen-1, mit mehr Spielern „Last Man Standing“.

## Regeln im Detail

- **Gun Game:** Zwei Kills mit der Stufenwaffe oder HE-Granate = +1 Stufe. Ein Messer-Kill (Taste V) bringt sofort +1 Stufe und klaut dem Opfer eine Stufe. Selbstmord kostet den Fortschritt bzw. eine Stufe. Die letzte Stufe ist der **Tomahawk**: ein Tomahawk-Kill (Hieb oder Wurf) gewinnt.
- **Deathmatch:** Wer zuerst 40 Kills hat, gewinnt. Selbstmord kostet einen Kill.
- **Bogenschützen:** Jeder gegen jeden, nur auf **Altstadt**, **Wüstendorf**, **Bergstation** und **Dschungeltempel**. Alle tragen nur den **Jagdbogen** und das **Langschwert** – keine Granaten, kein Werkzeug, kein Messer, keine Killserien. Wer zuerst 25 Kills hat, gewinnt. Taste **V** wechselt schnell zwischen Bogen und Schwert. Bots schießen echte Pfeile mit Flugbahn und Vorhalt und ziehen aus der Nähe das Schwert.
  - **Spezialpfeile:** Auf der Karte liegen schwebende Pfeilbündel mit Leuchtsäule (Altstadt, Bergstation und Dschungeltempel je 6, Wüstendorf 4). Drüberlaufen hebt sie auf – die nächsten **3 Pfeile** sind dann Spezialpfeile (Anzeige unter dem Waffennamen). Nach 16 s liegt dort ein neues Bündel, die Sorte wird jedes Mal ausgelost. Beim Tod sind übrige Spezialpfeile weg. Bots heben sie auch auf und benutzen sie.

    | Pfeil | Farbe | Wirkung |
    |---|---|---|
    | Explosivpfeil | rot | explodiert beim Einschlag (Wand, Boden oder Gegner): bis 100 Schaden im Umkreis von gut 4 m, nach außen weniger. Du selbst bekommst die Hälfte ab |
    | Streupfeile | gelb | fünf Pfeile auf einmal als Fächer – wie eine Schrotflinte, je Pfeil halber Schaden |
    | Brandpfeil | orange | setzt den Boden für 5 s in Brand (Radius knapp 3 m, 16 Schaden pro Sekunde), Volltreffer zünden direkt am Gegner |
- **Punkt erobern:** Zwei Teams (Blau startet im Osten, Rot im Westen, Bots werden aufgeteilt, kein Eigenbeschuss). Steht nur ein Team im leuchtenden Ring in der Kartenmitte, erobert es den Punkt in etwa 7 Sekunden (mit mehr Spielern schneller). Ist der Gegner auch im Ring, ist der Punkt umkämpft. Das Team, das den Punkt hält, bekommt 1 Punkt pro Sekunde; 180 Punkte gewinnen. Jeder Spieler des Siegerteams erhält ein Glückspaket.
- Niedrige Kanten (Bordsteine, Stufen, Geländeanstiege bis 45 cm) werden auch im Sprung überstiegen – man bleibt bei der Landung nicht mehr an der Kante hängen.
- Jeder Kill heilt 30 HP (nicht in Suchen & Zerstören und Duell). Nach dem Spawn gibt es 1,8 s Spawnschutz (endet beim ersten eigenen Schuss).
- **Wallbang:** Kugeln durchschlagen dünnes Material – Holz und Glas leicht, Metall und Putz mittel, Ziegel, Beton und Stein kaum. Pistolen und MPs schaffen wenig, Sturmgewehre mehr, LMG und Longbow am meisten; die Schrotflinte fast nichts. Hinter jeder Wand bleibt weniger Schaden übrig (höchstens zwei Wände). Container, Hallenwände und das Gelände halten alles auf.
- **Lag-Ausgleich:** Der Host prüft jeden Treffer gegen die Position, die der Schütze im Moment des Schusses gesehen hat (halber Ping + Bildverzögerung zurückgespult) – fairer bei hohem Ping und strenger gegen erfundene Treffer.
- **Host im Hintergrund:** Der Spieltakt des Hosts läuft in einem eigenen Worker. Wechselt der Host kurz in einen anderen Tab, läuft das Spiel für alle anderen normal weiter.
- Karte, Modus und Bots stellt der Host in der Lobby ein.

## 4. Alternative: eigener Server mit Node.js (optional)

Wer lieber einen eigenen Server betreibt (z. B. wenn WebRTC im Netz blockiert ist), kann denselben Ordner mit [Node.js](https://nodejs.org) ab Version 18 starten – ohne `npm install`:

- **Windows:** Doppelklick auf `start.bat` · **Mac / Linux:** `./start.sh` (oder `node server.js --tunnel`)
- Danach `http://localhost:3000` öffnen. Im gleichen WLAN gilt die im Fenster angezeigte Adresse `http://192.168.x.x:3000`.
- **Über das Internet:** `cloudflared` installieren (Windows: `winget install --id Cloudflare.cloudflared`, Mac: `brew install cloudflared`) – der Server startet dann automatisch einen Cloudflare Quick Tunnel und zeigt einen `https://…trycloudflare.com`-Link an.
- **Dauerhaft:** Repository bei einem Node-Hoster wie Render als *Web Service* anlegen, Start-Befehl `node server.js`.

Die Seite merkt selbst, ob sie von diesem Server kommt, und zeigt dann statt „Spiel erstellen / Beitreten“ nur **Spielen**.

| Variable | Bedeutung | Standard |
|---|---|---|
| `PORT` | Port des Servers | 3000 |
| `BOTS` | Anzahl Bots beim Start (0–8) | 2 |
| `BOT_SKILL` | 0 = leicht, 1 = mittel, 2 = schwer | 1 |
| `MAP` | `stadt`, `wueste`, `werk` oder `land` (Küstenland) | stadt |
| `MODE` | Start-Modus in der Lobby: `gungame`, `dm`, `sd` (Suchen & Zerstören), `duel`, `ctp` (Punkt erobern) oder `zombies` | gungame |

## Aufbau

| Datei | Inhalt |
|---|---|
| `index.html` | Startseite: Menü, Loadout-Bildschirm, HUD, Scoreboard |
| `game.js` | Client: WebGL-Renderer (Schatten, Materialien, 3D-Modelle), Bewegung, Waffen, Zielen, Animationen, Effekte, Sound |
| `shared.js` | Gemeinsame Spieldaten: Waffen, Aufsätze, Skins, Modi, Karten (inkl. Platzierung der Stadtmodelle), Gelände-Höhenfeld, Raycasts (mit Raster-Beschleunigung), Kollision |
| `host.js` | Spiellogik des Hosts: Treffer, Leben, Stufen, Runden, Bots. Läuft im Browser des Hosts (GitHub Pages) oder in `server.js` |
| `net.js` | Verbindungen: Host im eigenen Browser, Beitritt per WebRTC/PeerJS, oder WebSocket zum eigenen Server |
| `server.js` | Optionaler Node-Server (HTTP + WebSocket ohne Bibliotheken) |
| `assets/models.bin`, `assets/models.json` | Aufbereitete 3D-Modelle (Waffen, Zubehör, Stadt mit drei Farbvarianten, Requisiten, Möbel, Pflanzen, Fahrzeuge) |
| `assets/zombies.bin` | Animierte Zombies (Skinning auf der Grafikkarte; wird im Hintergrund nachgeladen) |
| `tools/build_assets.py` | Erzeugt `assets/` aus den Original-Paketen (siehe unten) |
| `tools/ak47.py`, `tools/m4a1.py` | Bauen AR-47 und M4 aus Code und tauschen sie in `assets/` aus, z. B. `python3 tools/ak47.py assets` |
| `tools/attachments.py` | Baut alle Visiere und Aufsätze aus Code und tauscht sie in `assets/` aus: `python3 tools/attachments.py assets` |
| `tools/v22.py` | Baut den V-22 Osprey (Requisite `bf:V22`) aus Code und trägt ihn in `assets/` ein: `python3 tools/v22.py`; mit `--glb datei.glb` als GLB |
| `tools/gunkit.py` | Baukasten für eigene Waffenmodelle (Grundformen, Picatinny-Schienen, Austausch in `assets/`) |
| `version.txt` | Aktuelle Spielversion. Muss bei jedem Update zusammen mit `VERSION` in `shared.js` und den `?v=`-Angaben der Skripte in `index.html` erhöht werden (sonst lädt der Browser alte Dateien bzw. der Host lehnt Spieler ab) |

Fehlen die Dateien in `assets/` (oder lädt man `index.html` direkt von der Festplatte), läuft das Spiel mit der eingebauten Klötzchen-Grafik weiter – Kollision und Spiellogik sind identisch.

### Modelle neu erzeugen oder austauschen

`tools/build_assets.py` liest die Original-Pakete (OBJ-Waffen von Quaternius, GLB-Gebäude von Kenney), backt die Texturfarben in die Vertices, richtet die Waffen aus (Griff im Ursprung, Lauf nach vorn) und trennt bewegliche Teile (Magazin, Schlitten, Pumpe, Trommel, Zielfernrohr):

```bash
pip install pillow numpy
python3 tools/build_assets.py Pfad/zum/Ultimate_Gun_Pack Pfad/zum/kenney_city-kit-commercial assets \
  --zombie "Pfad/zum/Zombie Apocalypse Kit - March 2024" --nature Pfad/zum/Ultimate_Nature_Pack \
  --kaykit Pfad/zu/KayKit_City_Builder_Bits_1.0_FREE --furniture Pfad/zum/kenney_furniture-kit --roads Pfad/zum/kenney_city-kit-roads
```

Die fünf Zusatzpakete sind optional; ohne sie bleiben an den betreffenden Stellen die Klötzchen. Welche Modelle übernommen werden, steht in `PROPS` im Skript. Platziert werden sie in `shared.js` mit `Q`/`SQ` (`SQ` = punktsymmetrisch gespiegelt): Name wie `'nt:PineTree_1'`, Position, Drehung und Zielmaße in Metern. Die Modelle sind reine Optik – die Kollision kommt von unsichtbaren Kästen (`hide(true)`), damit Server und Browser immer dieselbe Karte haben.

Welche Waffe welches Modell bekommt, steht oben im Skript (`GUNS`). Wo die Häuser stehen, steht in `buildStadt` in `shared.js` (`kblock` für Häuserblöcke, `row` für die Häuserzeilen am Kartenrand).

Technik in Kürze: Die Bewegung rechnet jeder Browser selbst (fühlt sich sofort an), Treffer meldet der Schütze, und der Host prüft sie auf Plausibilität (Feuerrate, Sichtlinie, Position des Ziels). Das ist für Runden unter Freunden gedacht, nicht als Schutz gegen entschlossene Cheater.

## Credits

- 3D-Waffen: **Ultimate Gun Pack** von [Quaternius](https://quaternius.com) – CC0 1.0
- 3D-Gebäude: **City Kit (Commercial) 2.1** von [Kenney](https://www.kenney.nl) – CC0 1.0
- Zombies, Fahrzeuge, Endzeit-Requisiten: **Zombie Apocalypse Kit** von [Quaternius](https://quaternius.com) – CC0 1.0
- Bäume, Pflanzen, Felsen: **Ultimate Nature Pack** von [Quaternius](https://quaternius.com) – CC0 1.0
- Autos, Ampeln, Müllcontainer: **City Builder Bits** von [KayKit](https://www.kaylousberg.com) – CC0 1.0
- Möbel: **Furniture Kit** und Laternen: **City Kit Roads** von [Kenney](https://www.kenney.nl) – CC0 1.0
- Peer-to-Peer-Verbindungen: [PeerJS](https://peerjs.com) – MIT-Lizenz

Details in `CREDITS.md`.
