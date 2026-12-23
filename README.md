# Sito del Collettivo Vento

Sito statico: niente database, niente servizi esterni, font inclusi. I testi stanno in `content/`, le pagine HTML vengono generate.

## Cambiare testi, date, contatti

| Cosa | File |
|---|---|
| Date | `content/appuntamenti.json` |
| Testi generali, contatti, newsletter | `content/sito.json` |
| Membri | `content/membri.json` |
| Spettacoli e progetti per l'infanzia | `content/spettacoli.json` |
| Laboratori | `content/laboratori.json` |

Dopo ogni modifica:

```bash
python3 tools/build_pages.py
```

Una data nuova si scrive così (`fine` serve solo se dura più giorni):

```json
{"data": "2027-03-14", "fine": "2027-03-15", "titolo": "chapeau", "tipo": "Spettacolo", "luogo": "Teatro X", "citta": "Bologna"}
```

`titolo` è il nome della pagina (`chapeau`, `gen`, `corpo-collettivo`...) oppure un testo libero. Quando la data passa, sparisce da sola dai prossimi appuntamenti; entra nell'archivio alla generazione successiva.

## Foto

Gli originali restano nella cartella del progetto, fuori da `sito/`. L'elenco delle foto usate è in `tools/build_images.py`.

```bash
python3 tools/build_images.py foto chapeau
```

`foto` = gallerie, `sagome` = ritagli di carta (solo su Mac), `schede` = PDF alleggeriti.

## Vederlo in locale

```bash
python3 -m http.server 8123
```

Poi aprire http://localhost:8123.

## Prima di pubblicare

In `content/sito.json`:

- `"font"`: `rosario`, `alegreya` oppure `bitter`
- `"bozza": false` toglie il selettore dei font e il blocco ai motori di ricerca (`noindex`)

## Schede in PDF

I PDF in `schede/` contengono telefoni ed email personali, quindi per ora non sono su GitHub (vedi `.gitignore`) e nelle pagine c'è scritto "in arrivo". Quando il collettivo dà l'ok: togliere la riga `schede/` da `.gitignore`, mettere `"schede_online": true` in `content/sito.json` e rigenerare le pagine.

## Newsletter

La newsletter per ora apre la posta con la richiesta già scritta: va collegata a un servizio di invio quando il collettivo ne sceglie uno.

## Girandola e logo

La girandola e l'anello in movimento sono immagini già pronte in `images/logo/`, così scorrono senza scatti. Se cambiano i colori degli spettacoli vanno rifatte (serve Google Chrome):

```
python3 tools/build_logo.py
```
