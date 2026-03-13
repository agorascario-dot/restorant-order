# Status Trivia - PRD

## Problema Originale
Gioco misto tra Risiko e Trivial Pursuit con territori da conquistare. Il flusso di base:
1. All'inizio del turno il giocatore riceve una domanda bonus - se risponde correttamente guadagna una truppa
2. Il giocatore può attaccare territori nemici adiacenti
3. Durante la battaglia, il difensore riceve una domanda - se risponde correttamente l'attaccante perde una truppa, altrimenti il difensore perde una truppa
4. Il territorio viene conquistato quando le truppe del difensore scendono a zero
5. A fine turno il giocatore può spostare truppe tra territori adiacenti di sua proprietà

## User Personas
1. **Famiglie** - Giocano insieme in locale, preferiscono modalità elementari
2. **Studenti** - Multiplayer online, modalità cultura generale
3. **Appassionati di giochi da tavolo** - Partite strategiche con amici

## Requisiti Core (Implementati)
- [x] Multiplayer locale e online (2-8 giocatori)
- [x] **Mappa IMPERIVM ROMANVM** realistica con 41 province come poligoni colorati
- [x] Province colorate interamente con il colore del giocatore proprietario
- [x] Province: Britannia, Gallia (4), Germania (2), Hispania (3), Italia (3), Corsica, Sardinia, Sicilia, Mauretania, Numidia, Africa, Cyrenaica, Aegyptus, Dalmatia, Moesia, Dacia, Thracia, Macedonia, Achaia, Epirus, Creta, Asia, Bithynia, Galatia, Cappadocia, Lycia, Cilicia, Syria, Judaea, Arabia Petraea
- [x] 2 modalità domande: cultura generale + scuola elementare
- [x] Stile Impero Romano con titolo "IMPERIVM ROMANVM" e "Mare Nostrum"
- [x] Autenticazione JWT
- [x] Sistema turni con polling HTTP per aggiornamenti real-time
- [x] Attacco basato su adiacenza territori
- [x] Meccanica di combattimento con riduzione truppe
- [x] Domanda bonus a inizio turno
- [x] Spostamento truppe a fine turno
- [x] Sistema proposte domande da utenti
- [x] Database 206+ domande trivia

## Architettura
- **Backend**: FastAPI + MongoDB + WebSocket
- **Frontend**: React + TailwindCSS + Shadcn/UI
- **Auth**: JWT con bcrypt
- **Real-time**: Polling HTTP ogni 2 secondi + WebSocket

## Cosa è stato Implementato (Gennaio 2025)
1. Landing page con tema Impero Romano
2. Sistema di registrazione/login
3. Lobby con lista partite pubbliche
4. Creazione partite con configurazione
5. Mappa SVG interattiva con 80 regioni in 8 stati fantasy (Nordheim, Valdoria, Silvana, Drakmoor, Meridia, Azuris, Umbria, Terranova)
6. Sistema di attacco e difesa con verifica adiacenza
7. Modal battaglia con domande trivia
8. Sistema turni con domanda bonus
9. Spostamento truppe a fine turno
10. Schermata vittoria
11. Sistema proposte nuove domande
12. Database con 131 domande trivia

## Bug Risolti (Marzo 2025)
- [x] **Mappa non visibile**: Risolto problema di z-index dove l'overlay gradiente copriva l'SVG della mappa

## Miglioramenti (Marzo 2025)
- [x] **Database domande ampliato**: Da 131 a 206 domande trivia (aggiunte categorie Cinema, Musica, Tecnologia, Natura, Animali, Matematica)
- [x] **Refactoring mappa**: Dati della mappa spostati in file JSON separato (`/app/backend/data/fantasy_map.json`)
- [x] **Nuova mappa Mediterraneo Antico realistica**: 
  - Province come poligoni SVG (non più pallini)
  - Ogni provincia colorata interamente con il colore del giocatore
  - 42 territori: Britannia, Hibernia, Gallia (Belgica, Lugdunensis, Aquitania, Narbonensis), Germania, Hispania (Tarraconensis, Lusitania, Baetica), Italia, Corsica, Sardinia, Sicilia, Africa, Graecia, Asia Minor, Oriens, etc.
  - Titolo "MARE NOSTRUM" in cima alla mappa
  - Sfondo blu mare Mediterraneo

## Backlog P0 (Priorità Alta)
- [ ] Migliorare responsiveness su mobile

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

## File Principali
- `/app/backend/server.py` - Backend FastAPI completo
- `/app/frontend/src/components/GameMap.jsx` - Componente mappa SVG
- `/app/frontend/src/pages/GamePage.jsx` - Pagina principale del gioco
- `/app/frontend/src/components/BattleModal.jsx` - Modale battaglia
- `/app/frontend/src/components/BonusQuestionModal.jsx` - Modale domanda bonus
- `/app/frontend/src/components/MoveTroopsModal.jsx` - Modale spostamento truppe

## API Endpoints Principali
- `POST /api/auth/register` - Registrazione
- `POST /api/auth/login` - Login
- `GET /api/games` - Lista partite
- `POST /api/games` - Crea partita
- `POST /api/games/{id}/join` - Unisciti a partita
- `POST /api/games/{id}/start` - Avvia partita
- `GET /api/games/{id}/state` - Stato partita
- `POST /api/games/{id}/attack` - Inizia attacco
- `POST /api/games/{id}/answer` - Rispondi a domanda
- `POST /api/games/{id}/bonus-question` - Ottieni domanda bonus
- `POST /api/games/{id}/bonus-answer` - Rispondi a domanda bonus
- `POST /api/games/{id}/move-troops` - Sposta truppe
- `POST /api/games/{id}/end-turn` - Termina turno

## Credenziali Test
- Email: zebly27@gmail.com / Password: Scario27!
