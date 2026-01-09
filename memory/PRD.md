# Status Trivia - PRD

## Problema Originale
Gioco misto tra Risiko e Trivial Pursuit con territori da conquistare. Quando si attacca, il difensore riceve una domanda trivia. Se risponde correttamente, l'attacco viene respinto. Se sbaglia, l'attaccante conquista il territorio.

## User Personas
1. **Famiglie** - Giocano insieme in locale, preferiscono modalità elementari
2. **Studenti** - Multiplayer online, modalità cultura generale
3. **Appassionati di giochi da tavolo** - Partite strategiche con amici

## Requisiti Core (Implementati ✅)
- [x] Multiplayer locale e online (2-8 giocatori)
- [x] Mappa fantasy dinamica basata sul numero di giocatori
- [x] 2 modalità domande: cultura generale + scuola elementare
- [x] Stile fantasy/Impero Romano
- [x] Autenticazione JWT
- [x] Sistema turni
- [x] Attacco con domande trivia
- [x] Conquista territori
- [x] WebSocket per real-time
- [x] 131 domande trivia (75 generali + 56 elementari)

## Architettura
- **Backend**: FastAPI + MongoDB + WebSocket
- **Frontend**: React + TailwindCSS + Shadcn/UI
- **Auth**: JWT con bcrypt
- **Real-time**: WebSocket nativo

## Cosa è stato Implementato (Gennaio 2025)
1. Landing page con tema Impero Romano
2. Sistema di registrazione/login
3. Lobby con lista partite pubbliche
4. Creazione partite con configurazione
5. Mappa SVG interattiva con territori
6. Sistema di attacco e difesa
7. Modal battaglia con domande trivia
8. Sistema turni
9. Schermata vittoria
10. 30 domande predefinite (15 generali + 15 elementari)

## Backlog P0 (Priorità Alta)
- [ ] Aggiungere più domande al database
- [ ] Logica adiacenza territori per attacchi
- [ ] Rinforzi inizio turno

## Backlog P1 (Priorità Media)
- [ ] Chat in-game
- [ ] Statistiche giocatore dettagliate
- [ ] Animazioni conquista territori
- [ ] Suoni ed effetti

## Backlog P2 (Priorità Bassa)
- [ ] Classifica globale
- [ ] Mappe personalizzate
- [ ] Modalità tornei
- [ ] Sistema amici

## Next Actions
1. Scegliere un nome definitivo per il gioco
2. Testare multiplayer con più utenti
3. Aggiungere più domande trivia
