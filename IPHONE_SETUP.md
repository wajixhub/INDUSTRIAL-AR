# Installazione Certificato HTTPS su iPhone
## Per WorkGuide Industrial — Camera Live

Il sistema usa HTTPS con un certificato locale (mkcert).  
Su Windows è già trusted automaticamente.  
Su iPhone va installato **una volta sola** seguendo questi passi.

---

## Metodo A — Diretto dal browser iPhone (più semplice ⭐)

### Su iPhone

1. Connetti l'iPhone alla **stessa rete WiFi** del PC
2. Apri **Safari** (non Chrome — deve essere Safari)
3. Vai su: **`https://192.168.0.251:3000/rootCA.pem`**
4. Safari mostra "Connessione non privata" → tocca **Avanzate** → **Visita sito web**
5. Apparirà il popup: *"Vuoi scaricare il profilo di configurazione?"* → tocca **Consenti**
6. Vai al passo **4** della sezione "Passo finale" qui sotto

---

## Metodo B — Via Email

### Sul PC (passo 1)

1. Apri il file manager e vai in:
   ```
   C:\Users\wajid\AppData\Local\mkcert\
   ```
2. Trovi il file **`rootCA.pem`**
3. Mandalo a te stesso via email (oppure via AirDrop se hai un Mac)

### Su iPhone (passi 2-6)

**2.** Apri l'email sul telefono e tocca l'allegato `rootCA.pem`

**3.** Apparirà il messaggio:
   > *"Profilo scaricato — Controlla in Impostazioni"*  
   *(Screenshot: popup grigio in alto con lucchetto)*

**4.** Vai in **Impostazioni** → scorri fino a **"Profilo scaricato"** (apparirà in cima)
   *(Screenshot: voce blu "Profilo scaricato" sotto il tuo nome account)*

**5.** Tocca **Installa** in alto a destra → inserisci il PIN del telefono → tocca di nuovo **Installa** → **Installa**
   *(Screenshot: schermata rossa con avviso "Non firmato" — è normale per i certificati di sviluppo)*

**6.** Tocca **Fine** — il profilo è installato

---

## Metodo B — Via AirDrop (se hai un Mac)

1. Sul PC: copia `rootCA.pem` su una chiavetta USB o cartella condivisa
2. Sul Mac: apri il file e trascinalo nella finestra AirDrop verso l'iPhone
3. Su iPhone: accetta l'AirDrop, poi segui i passi 4-6 del Metodo A

---

## Passo finale — Attiva la fiducia del certificato

Questo passo è **obbligatorio** anche dopo l'installazione del profilo:

1. Vai in **Impostazioni** → **Generali** → **Informazioni**
2. Scorri fino in fondo → tocca **"Impostazioni attendibilità certificato"**
   *(Screenshot: voce in fondo alla pagina "Informazioni")*
3. Trova **"mkcert ALI-WAJID\wajid..."** e attiva il **toggle verde**
   *(Screenshot: switch da grigio a verde)*
4. Apparirà un popup di conferma → tocca **Continua**

---

## Verifica che funzioni

1. Su iPhone apri **Safari**
2. Vai su: `https://192.168.0.251:3000`
3. Deve apparire la Dashboard di WorkGuide **con il lucchetto 🔒 verde** in alto
4. Vai su: `https://192.168.0.251:3000/camera`
5. Safari chiede accesso alla camera → tocca **Consenti**
6. La camera si attiva ✅

---

## Se Safari mostra ancora "Connessione non privata"

- Verifica di aver completato il **passo finale** (Impostazioni attendibilità)
- Verifica che iPhone e PC siano sulla **stessa rete WiFi**
- Prova a chiudere Safari completamente e riaprirlo
- Se persiste: ripeti l'installazione del profilo dal passo 2

---

## Riepilogo URL

| Funzione | URL |
|---|---|
| Dashboard supervisore | `https://192.168.0.251:3000` |
| Camera live iPhone | `https://192.168.0.251:3000/camera` |
| Modalità produzione | `https://192.168.0.251:3000/production/<id>` |

---

*Il certificato scade il **7 agosto 2028**. Dopo quella data ripeti questo processo.*
