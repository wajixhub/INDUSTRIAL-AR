# WorkGuide Industrial

Sistema web per guidare operatori in fabbrica durante cicli di produzione/assemblaggio.
Funziona interamente **offline su LAN locale**, senza internet.

---

## Prerequisiti

| Software | Versione | Note |
|----------|----------|------|
| Node.js  | 20+      | https://nodejs.org |
| ffmpeg   | 6+       | Deve essere nel PATH di sistema |
| whisper.cpp | latest | Per trascrizione audio offline |
| Ollama   | latest   | Per generazione step con AI locale |

---

## 1. Installazione dipendenze Node

```bat
cd C:\PY\AR
npm run install:all
```

---

## 2. Installare ffmpeg

1. Scarica ffmpeg da https://ffmpeg.org/download.html (Windows build)
2. Estrai in `C:\ffmpeg`
3. Aggiungi `C:\ffmpeg\bin` alle variabili d'ambiente PATH
4. Verifica: `ffmpeg -version`

---

## 3. Installare Whisper.cpp

```bat
REM Scarica l'eseguibile pre-compilato per Windows
REM https://github.com/ggerganov/whisper.cpp/releases

REM Crea cartella
mkdir C:\whisper

REM Copia whisper-cli.exe in C:\whisper

REM Scarica modello medium italiano (1.5 GB)
cd C:\whisper
curl -L -o models\ggml-medium.bin https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-medium.bin
```

Testa la trascrizione:
```bat
C:\whisper\whisper-cli.exe -m C:\whisper\models\ggml-medium.bin -f test.wav -l it
```

---

## 4. Installare Ollama + Llama 3.1

```bat
REM Scarica e installa Ollama da https://ollama.com
REM Poi scarica il modello (4.7 GB):

ollama pull llama3.1:8b

REM Verifica che Ollama sia in esecuzione:
ollama serve
```

---

## 5. Configurare IP LAN

Modifica `config.js` nella root del progetto:

```js
LAN_IP: '192.168.1.100',   // Metti qui il tuo IP LAN
```

Per trovare il tuo IP LAN:
```bat
ipconfig
REM Cerca "Indirizzo IPv4" sotto la tua scheda di rete
```

Puoi anche usare variabili d'ambiente invece di modificare il file:
```bat
set LAN_IP=192.168.1.100
set WHISPER_BIN=C:\whisper\whisper-cli.exe
set WHISPER_MODEL=C:\whisper\models\ggml-medium.bin
```

---

## 6. Avvio

### Sviluppo (due terminali)

**Terminale 1 — Server:**
```bat
cd C:\PY\AR
npm run dev:server
```

**Terminale 2 — Client (sviluppo con hot-reload):**
```bat
cd C:\PY\AR
npm run dev:client
```

### Produzione (un solo terminale)

```bat
REM Prima builda il client
npm run build

REM Poi avvia solo il server (serve già il client compilato)
npm start
```

---

## 7. URL di accesso

| Utente | URL | Dispositivo |
|--------|-----|-------------|
| Supervisore (dashboard) | `http://localhost:3000` | PC fabbrica |
| Operatore (produzione) | `http://<IP-LAN>:3000/production/<id>` | PC o tablet vicino macchina |
| Camera live | `http://<IP-LAN>:3000/camera` | **iPhone** (Safari) |

> Sostituisci `<IP-LAN>` con l'indirizzo IP del PC server sulla rete locale (es. `192.168.1.100`).

---

## 8. Architettura

```
/project-root
├── config.js              # ← Configura qui IP, path, modelli
├── package.json           # Script monorepo
├── server/
│   ├── index.js           # Express + Socket.io + WebRTC signaling
│   ├── database.js        # SQLite (workguide.db)
│   ├── routes/
│   │   ├── procedures.js  # CRUD procedure e step
│   │   ├── steps.js       # Modifica/elimina step singolo
│   │   ├── training.js    # Upload video, SSE processing, frame extraction
│   │   ├── sessions.js    # Log sessioni produzione
│   │   └── stream.js      # Info stream
│   └── services/
│       ├── whisper.js     # Chiama whisper.cpp
│       ├── ollama.js      # Chiama Ollama API
│       └── frameExtractor.js  # Estrae frame con ffmpeg
└── client/
    └── src/
        ├── pages/
        │   ├── Dashboard.jsx       # Lista procedure
        │   ├── ProcedureEditor.jsx # Editor step con drag&drop
        │   ├── TrainingMode.jsx    # Registrazione + AI
        │   ├── ProductionMode.jsx  # Player operatore
        │   └── CameraSource.jsx    # Pagina iPhone
        └── components/
            ├── StepCard.jsx
            ├── OverlayCanvas.jsx
            ├── HealthBadge.jsx
            └── AnnotationEditor.jsx
```

---

## 9. Workflow tipico

1. **Supervisore** apre la dashboard → crea una nuova procedura
2. Vai in **Training Mode** → connetti iPhone su `/camera`
3. Premi **INIZIA REGISTRAZIONE** e spiega la procedura davanti alla camera
4. Premi **FINE** → AI trascrive e genera i step automaticamente
5. Revisiona, modifica annotazioni sulle immagini, approva
6. **Operatore** apre `/production/<id>` → inserisce nome → avvia ciclo
7. Il sistema guida step by step con overlay sul feed camera live

---

## 10. Troubleshooting

| Problema | Soluzione |
|----------|-----------|
| "Whisper non disponibile" | Controlla path in `config.js` o var `WHISPER_BIN` |
| "Ollama connection error" | Assicurati che `ollama serve` sia in esecuzione |
| Camera iPhone non si connette | Verifica che PC e iPhone siano sulla stessa rete WiFi; usa IP LAN |
| ffmpeg non trovato | Aggiungi `C:\ffmpeg\bin` al PATH di sistema |
| Database locked | Riavvia il server; SQLite usa WAL mode per ridurre lock |

---

## Licenza

MIT — uso interno aziendale
