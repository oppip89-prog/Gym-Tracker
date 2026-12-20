# GymTracker 9.9.3

Aggiornamento d'uso costruito sopra la 9.9.2. Tutto il nuovo codice sta in `upgrade_v993.js` e `styles_v993.css`, caricati per ultimi: avvolgono le funzioni esistenti senza riscriverle. Storico, schede, profili palestra, protocollo Watch e Salute non cambiano formato.

## Novità in allenamento

**Carico nelle serie successive.** Quando cambi i kg di una serie, il valore passa alle serie seguenti non ancora confermate se erano vuote oppure avevano lo stesso carico della serie modificata. Una serie con un carico diverso scelto a mano e le serie già confermate restano come sono. Non si applica ai protocolli speciali né agli esercizi con serie pianificate carico per carico. Si disattiva in Altro, "Comodità in palestra".

**Dischi per lato.** Sugli esercizi con bilanciere (bilanciere, EZ, trap bar) compare sotto le serie una riga con i dischi da caricare per lato per la serie in corso. Toccandola si apre il dettaglio con il disegno del bilanciere, la scelta del bilanciere (20, 15, 10 o 7,5 kg) e dei formati di disco disponibili in palestra. Se il carico non si può comporre esattamente, l'app indica quanti kg mancano.

**Timer di recupero.** Nuovo tasto `−15` accanto a `+30` e `Salta`. Il segnale acustico ora usa un solo contesto audio riutilizzato e sbloccato al primo tocco: nella 9.9.2 ogni recupero ne creava uno nuovo senza chiuderlo, e dopo molte serie il browser poteva smettere di suonare.

**Riepilogo a fine seduta.** Dopo "Termina e salva" dal telefono compare un riepilogo con minuti allenanti, serie, volume e variazione rispetto all'ultima seduta dello stesso allenamento, i record personali registrati e, per ogni esercizio, la migliore serie di oggi confrontata con quella della volta precedente. La chiusura confermata dal Watch non apre il riepilogo sul telefono. Si disattiva in Altro.

## Correzioni

- Storico: le schede delle sedute mostrano i primi quattro esercizi; ora una riga indica quanti altri esercizi ci sono, invece di nasconderli senza avviso.
- Scheda: il pulsante "Copia scheda" compare solo quando esiste una scheda da copiare.
- Schermata iniziale: la versione mostrata è quella reale dell'app, non più "9.9" fissa.
- Pagina web: aggiunta l'icona della scheda del browser (evita una richiesta a vuoto).

## Preferenze e backup

Le nuove impostazioni stanno in `state.settings` (`kgFill993`, `finishSummary993`, `barKg993`, `plates993`) e quindi nel backup completo. L'esportazione delle sole preferenze le include con controllo dei valori ammessi. Al primo avvio della 9.9.3 l'app crea come di consueto la copia di sicurezza pre-aggiornamento.

## Verifica

`node tests/upgrade-v993.test.cjs` controlla calcolo dei dischi, passaggio del carico tra le serie (vuote, uguali, svuotate e riscritte, pianificate, funzione disattivata), riga dischi, riepilogo solo da telefono, whitelist delle preferenze e cablaggio in `index.html`, `sw.js` e `android/app/build.gradle`. Il workflow GitHub esegue anche questo test.
