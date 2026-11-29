# ⛷️ SCHUSSFAHRT – Pixel-Ski-Rennen im Browser

**▶ Spielen & teilen: https://yannickwiesner.github.io/Ski-Spiel/**

Läuft am PC und im Handy-Browser. Einzelspieler gegen Bots oder Multiplayer (bis 8 Fahrer) über einen Link.

## Spielprinzip
- Alle starten gleichzeitig – die **Startplätze werden jede Runde ausgelost**.
- Nach jeder Runde:
  - 🏗️ **Platz 1** wählt eins von 3 Streckenteilen und **fügt es an einer beliebigen Stelle ein** – die Piste wird länger.
  - 🎁 **Platz 2** platziert **Items** (Standard 2) und 🚧 **Platz 3** platziert **Hindernisse** (Standard 2) – gleichzeitig, je eins aus 3 Vorschlägen. Bei nur 2 Spielern macht Platz 2 beides.
- **Hindernisse bleiben liegen**, **Items gibt es nur eine Runde** – danach müssen neue platziert werden.
- Manche Streckenteile haben **keine Absperrung** (gelbe ⚠-Schilder, auf der Minikarte orange). Wer dort runterfällt, ist für die Runde raus und fährt in der nächsten wieder mit.
- Im Startbildschirm stellt man ein, wie viele Streckenteile gebaut werden (3–30). Sind alle verbaut, kommt der Endstand.
- Punkte pro Runde: 3 / 2 / 1. Abgestürzt = 0. Nach dem ersten Zieleinlauf haben die anderen noch 20 s.
- An der Bande prallt man ab statt hängenzubleiben.
- In andere Fahrer kann man nicht reinfahren – außer mit Bier, dann rempelt man sie um.

## Steuerung
| Taste | Wirkung |
|---|---|
| ↓ / S | Schussfahrt – sehr schnell |
| ← → / A D | schräg fahren |
| ↑ / W | bremsen |
| Leertaste / E | Item benutzen (Angel) |

Der Fahrer fährt immer in die **zuletzt gedrückte** Richtung. Auf dem Handy gibt es Tasten am unteren Bildschirmrand.

## Streckenteile
Gerade · Links-/Rechtskurve · Scharfe Kurve (mit Rampe abkürzen!) · Schlangenlinie · Zickzack · Engpass · Weite Piste · Steilhang · Schanzen-Lücke · **Riesenschanze** (nur mit Vollgas) · Eispassage · Buckelpiste · **Gabelung** (Abgrund in der Mitte) · **Hüttengaudi** (Après-Ski-Hütte mittig) · **Tunnel** (stockdunkel) – viele davon mit oder ohne Absperrung.
**Bewegliche Teile:** Wackelbrücke (schwingt hin und her, oft ohne Absperrung), Gummipiste (wird breit und schmal), Wanderkurve (die Kurve wandert). **Verrückte Kurven:** Serpentinen, Riesenbogen. **Teilen & wieder zusammenführen:** Gabelung, Abkürzung (schmaler + breiter Weg), Dreispur.
Neue Teile können **überall eingefügt** werden – der Rest der Strecke rückt automatisch nach, inklusive aller Hindernisse.

## Einstellungen (⚙)
Anzahl Streckenteile (3–30), Platzierungen pro Runde, Bauzeit, Anteil ohne Absperrung, **Stärke jedes Items** (25–200 %), Bot-Stärke und welche Items/Hindernisse/Streckenteile vorkommen dürfen. Der Host entscheidet, alle Mitspieler übernehmen seine Einstellungen.

## Ränge
Jedes Rennen gibt XP (Platzierung, Zieleinlauf, Sieg, Gesamtsieg). Ränge: Pistenneuling → Pflugfahrer → Kurvenkratzer → Carving-Profi → Buckelpisten-Ass → Schanzenkönig → Pistengott. Die XP werden im Browser gespeichert und in der Lobby angezeigt.

## Hindernisse (bleiben liegen)
Baum, Felsen, Ski-Paar, verletzter Skifahrer (Sturz) · Schneemann, Busch (bremsen) · **Loch** (reinfallen = raus, drüberspringen geht) · **Rampe** (Sprung – über Löcher, Lücken oder quer über den Abgrund abkürzen) · **Booster** (Turbo).

## Neu: Bär & Skilift (Hindernisse)
- 🕳️ **Gletscherspalte** – quer über die Piste, nur mit Sprung zu schaffen. 🛷 **Schanze + Loch** – Rampe mit Loch direkt dahinter (Rampen kann man auch einzeln vor Löcher setzen).
- 🐻 **Bär** – läuft langsam von rechts nach links über die Piste. Zusammenstoß = Sturz.
- 🚡 **Skilift** – Gondeln fahren quer über die Piste. Beim Platzieren lässt er sich drehen (Knöpfe ↺ ↻ oder Taste R, −60° bis +60°). Wer reinfährt, wird kurz mitgenommen (die Rüstung schützt davor).

## Items (nur eine Runde, jedes kann nur EIN Spieler einsammeln)
- 🗡️ **Lanze** – Leertaste, wenn ein Gegner ganz nah ist: Er wird aufgespießt und kurz mitgenommen
- 🛡️ **Rüstung** – schützt vor einem Angriff (Rempler, Angel, Lanze, Verdreher, Ball, Gondel). Eine neue gibt es erst, wenn die alte weg ist
- 🏐 **Luftball** – Gegner, in die du reinfährst, werden einmal weggebounct; schützt auch vor Hindernissen
- 🍺 **Bier** – 5 s unbesiegbar, andere umrempeln
- 🪽 **Flügel** – fängt dich beim Absturz auf und fliegt dich zurück auf die Piste
- 🎣 **Angel** – Leertaste: holt den nächsten Gegner im Kreis (am Boden angezeigt) zu dir
- 🔄 **Verdreher** – invertiert die Steuerung des aktuellen 1. Platzes für den Rest der Runde
- 🌿 **Joint** – leichter Schwindel (Bild wabert, Lenkung schwankt)

## Online stellen (GitHub Pages)
Im Ordner `Ski spiel`:
```
git add .
git commit -m "Schussfahrt"
git push -u origin main
```
Einmalig auf github.com im Repo **Settings → Pages** → *Deploy from a branch* → Branch `main`, Ordner `/ (root)` → **Save**.
Nach 1–2 Minuten läuft das Spiel unter **https://yannickwiesner.github.io/Ski-Spiel/** (das Repo muss öffentlich sein).

## Mit Freunden spielen
Link öffnen → **Raum erstellen** → **Teilen** → Freunde öffnen den Link → **Raum beitreten** → **Rennen starten**.
Der Browser-Tab des Raum-Erstellers muss offen bleiben. In sehr strengen WLANs (Uni/Firma) kann die Direktverbindung blockiert sein – dann mobile Daten nutzen.

## Technik
Reines HTML/JavaScript ohne Server. Multiplayer direkt zwischen den Browsern (WebRTC über PeerJS). Lokal testen: `python -m http.server` im Ordner, dann `http://localhost:8000`.
