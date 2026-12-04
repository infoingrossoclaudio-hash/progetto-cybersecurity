# AI Coach

L'AI Coach è la tab **AI COACH** a destra durante la partita. Ha due livelli che lavorano insieme:

1. **Pianificatore della Kill Chain** (nel browser, istantaneo, funziona sempre): calcola due Kill Chain complete dalla situazione attuale fino a un'azione finale.
2. **LLM locale** (sulla VM del laboratorio, a richiesta): un piccolo modello linguistico sceglie la mossa e il percorso e spiega il perché a parole.

Se l'LLM non è raggiungibile, il pianificatore e un consiglio di riserva calcolato dal motore restano disponibili.

## 1. Pianificatore della Kill Chain

File: `src/engine/planner.ts`, interfaccia in `src/ui/components/PercorsiCoach.tsx`.

### Cosa fa

Esplora l'albero delle carte Red (ogni carta sblocca le successive) e costruisce **tutti i percorsi** dalla posizione attuale fino a una carta di fase 7 (azione finale). Usa **solo le informazioni della vista** di chi chiede: niente informazioni nascoste.

Per ogni passo valuta:

- **falle richieste**: se la falla è nota e aperta il passo è fattibile; se è chiusa o assente il percorso è scartato; se l'area non è ancora esplorata il passo resta possibile ma con un rischio proporzionale alla **probabilità** che la falla ci sia (calcolata sulle falle possibili di quell'area);
- **forza prevista**: forza della carta più i punti forti e deboli **noti** della clinica (vedi [profilo-clinica.md](profilo-clinica.md)); se scende a 0 il percorso è scartato;
- **difese note**: per il Red, una difesa del Blue già rivelata che ferma il passo scarta il percorso;
- **costo** in risorse e **round stimati** per completarlo.

Il punteggio di un percorso premia i punti dell'azione finale e penalizza costo, rischio e lunghezza.

### Percorso principale e alternativo

- **Percorso A**: quello con il punteggio migliore.
- **Percorso B (alternativa)**: il migliore che **non ha attacchi in comune** con A e tocca categorie diverse. È il piano B se A viene fermato: entra nella clinica da un'altra parte.

Ogni passo mostra fase, carta, categoria e forza, e le note (ad esempio "serve la falla X, probabilità 33%: prima va scoperta con la ricognizione" o "punto forte della clinica: forza −2"). Il tasto **EVIDENZIA PASSO** evidenzia nella mano la carta del prossimo passo.

### Vista del Blue

Per il Blue il pianificatore calcola la **Kill Chain più probabile del Red** e un'alternativa, segnando per ogni attacco se è già **COPERTO** da una difesa schierata o **SCOPERTO**. Sotto indica **dove fermarlo**: il primo attacco scoperto del percorso e, se c'è, la carta della mano che lo ferma (tasto **EVIDENZIA CARTA**).

## 2. LLM locale

File: `cyber-range/ai_advisor.py` (servizio sulla VM), pannello in `src/ui/components/AiAdvisorPanel.tsx`.

### Infrastruttura

- Modello: **Qwen2.5 0.5B** eseguito con **Ollama** sulla VM Google Cloud del laboratorio (CPU, nessuna GPU). Risposta tipica: 2-6 secondi.
- `ai_advisor.py` è un piccolo server HTTP (porta locale 7685, servizio systemd `breach-ai`) che riceve lo stato dal gioco, costruisce il prompt, interroga Ollama e restituisce un JSON.
- L'endpoint è pubblicato in HTTPS con Tailscale Funnel sul percorso `/api/ai`. Installazione: `cyber-range/deploy/setup-ai.sh`.
- Il modello gira in locale: lo stato della partita non viene inviato a servizi esterni.

### Cosa riceve il modello

- Lo **stato compatto**: round, fase, risorse o budget, catena del Red o difese del Blue, punti o fatturato, aree con falle scoperte.
- Fino a **4 mosse legali** in **ordine casuale**, etichettate A-D. L'ordine casuale evita che il modello scelga sempre la prima opzione.
- Le due **Kill Chain** calcolate dal pianificatore, etichettate 1 e 2.
- L'eventuale domanda del giocatore.

### Cosa risponde

Righe fisse, facili da leggere anche per un modello piccolo:

```
PRINCIPALE: <lettera> - <perché>
ALTERNATIVA: <altra lettera> - <perché>
CONTROMOSSA: <cosa farà l'avversario>
PERCORSO: <1 o 2> - <quale Kill Chain seguire (o presidiare) e perché>
```

Il modello indica solo la **lettera**: è il server a rimettere il nome esatto della carta, così il gioco la riconosce sempre e può evidenziarla nella mano. Se il modello scrive il nome della carta invece della lettera, il server lo riconosce lo stesso.

Il parser tollera le varianti tipiche di un modello piccolo: motivazione sulla riga successiva, righe numerate o in grassetto, trattini lunghi, "perché" senza trattino. Se una riga manca davvero, usa una spiegazione di riserva. La risposta JSON contiene anche il campo `raw` con il testo originale del modello (primi 600 caratteri), utile per verificare come risponde.

Parametri: temperatura 0.8, seed casuale a ogni richiesta (risposte diverse a parità di stato), contesto 1024 token, al massimo 150 token di risposta.

### Effetto sul gioco

- La carta consigliata dall'LLM diventa la carta **evidenziata nella mano** (segnalibro "CONSIGLIATA DA AI COACH"), anche con la modalità consigli disattivata. Si apre la sezione giusta della mano e la carta compare nell'anteprima.
- Su entrambe le strategie ci sono i tasti **EVIDENZIA** (sposta l'evidenziazione) e **APPLICA** (gioca la mossa).
- Il percorso scelto dall'LLM viene marcato "SCELTO DALL'LLM" e la motivazione compare sotto le strategie.
- L'evidenziazione si azzera a ogni cambio di turno o di fase, così non resta mai un consiglio vecchio.

### Limiti noti

Un modello da 0,5 miliardi di parametri è veloce su CPU ma ha un ragionamento limitato: le motivazioni sono brevi e a volte generiche. Per questo le decisioni "pesanti" (quali percorsi esistono, quali sono fattibili) le prende il pianificatore deterministico, e l'LLM sceglie e spiega tra opzioni già valide. Sulla stessa VM è installato anche `qwen2.5:1.5b`, più lento ma più preciso.

## Codice e test

- Pianificatore: `src/engine/planner.ts`, test in `tests/condizioni.test.ts`
- Pannello: `src/ui/components/AiAdvisorPanel.tsx`, `src/ui/components/PercorsiCoach.tsx`
- Server LLM: `cyber-range/ai_advisor.py`
