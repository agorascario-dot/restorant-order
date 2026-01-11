from fastapi import FastAPI, APIRouter, HTTPException, Depends, WebSocket, WebSocketDisconnect
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone
import jwt
import bcrypt
import json
import random

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Config
JWT_SECRET = os.environ.get('JWT_SECRET', 'imperium-trivia-secret-key-2024')
JWT_ALGORITHM = "HS256"

app = FastAPI(title="Status Trivia API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# ==================== MODELS ====================

class UserCreate(BaseModel):
    username: str
    email: str
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    username: str
    email: str
    wins: int = 0
    games_played: int = 0

class TokenResponse(BaseModel):
    token: str
    user: UserResponse

class GameCreate(BaseModel):
    name: str
    max_players: int = 4
    question_mode: str = "generale"  # "generale" or "elementari"
    is_private: bool = False

class GameResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    host_id: str
    host_username: str
    max_players: int
    current_players: int
    question_mode: str
    status: str  # "waiting", "playing", "finished"
    is_private: bool
    created_at: str

class TerritoryState(BaseModel):
    id: str
    name: str
    owner_id: Optional[str] = None
    troops: int = 1

class PlayerState(BaseModel):
    id: str
    username: str
    color: str
    territories: List[str] = []
    is_turn: bool = False
    is_connected: bool = True

class GameState(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    status: str
    question_mode: str
    players: List[PlayerState]
    territories: List[TerritoryState]
    current_turn: int = 0
    turn_phase: str = "attack"  # "attack", "fortify", "end"
    winner_id: Optional[str] = None

class Question(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    category: str
    question: str
    options: List[str]
    correct_answer: int
    difficulty: str  # "generale" or "elementari"

class QuestionProposal(BaseModel):
    category: str
    question: str
    options: List[str]
    correct_answer: int
    difficulty: str  # "generale" or "elementari"

class QuestionProposalResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    category: str
    question: str
    options: List[str]
    correct_answer: int
    difficulty: str
    status: str  # "pending", "approved", "rejected"
    proposed_by: str
    proposed_by_username: str
    created_at: str

class AttackRequest(BaseModel):
    game_id: str
    attacker_territory: str
    defender_territory: str

class AnswerRequest(BaseModel):
    game_id: str
    question_id: str
    answer: int

# ==================== AUTH HELPERS ====================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())

def create_token(user_id: str) -> str:
    payload = {
        "user_id": user_id,
        "exp": datetime.now(timezone.utc).timestamp() + 86400 * 7  # 7 days
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ==================== TERRITORY GENERATOR ====================

PLAYER_COLORS = ["#C41E3A", "#1E90FF", "#228B22", "#FFD700", "#9932CC", "#FF8C00", "#00CED1", "#FF1493"]

# 8 Stati Fantasy con 10 regioni ciascuno (80 territori totali)
FANTASY_STATES = {
    "nordheim": {
        "name": "Regno di Nordheim",
        "color": "#4A90D9",
        "regions": [
            {"id": "nordheim_capital", "name": "Fortezza di Ghiaccio", "x": 25, "y": 8},
            {"id": "nordheim_frost", "name": "Valle del Gelo", "x": 20, "y": 12},
            {"id": "nordheim_wolf", "name": "Bosco dei Lupi", "x": 30, "y": 10},
            {"id": "nordheim_mountain", "name": "Picchi Innevati", "x": 15, "y": 15},
            {"id": "nordheim_lake", "name": "Lago Ghiacciato", "x": 25, "y": 18},
            {"id": "nordheim_village", "name": "Villaggio dei Cacciatori", "x": 35, "y": 14},
            {"id": "nordheim_mine", "name": "Miniere di Ferro", "x": 18, "y": 20},
            {"id": "nordheim_port", "name": "Porto del Nord", "x": 28, "y": 22},
            {"id": "nordheim_tower", "name": "Torre di Vedetta", "x": 33, "y": 18},
            {"id": "nordheim_pass", "name": "Passo del Vento", "x": 38, "y": 20},
        ]
    },
    "valdoria": {
        "name": "Impero di Valdoria",
        "color": "#D4AF37",
        "regions": [
            {"id": "valdoria_capital", "name": "Città d'Oro", "x": 50, "y": 10},
            {"id": "valdoria_palace", "name": "Palazzo Imperiale", "x": 55, "y": 8},
            {"id": "valdoria_gardens", "name": "Giardini Reali", "x": 45, "y": 12},
            {"id": "valdoria_market", "name": "Grande Mercato", "x": 52, "y": 15},
            {"id": "valdoria_temple", "name": "Tempio del Sole", "x": 58, "y": 12},
            {"id": "valdoria_academy", "name": "Accademia Arcana", "x": 48, "y": 18},
            {"id": "valdoria_arena", "name": "Arena dei Campioni", "x": 55, "y": 20},
            {"id": "valdoria_harbor", "name": "Porto Dorato", "x": 60, "y": 16},
            {"id": "valdoria_fields", "name": "Campi Dorati", "x": 42, "y": 20},
            {"id": "valdoria_bridge", "name": "Ponte dei Re", "x": 50, "y": 22},
        ]
    },
    "silvana": {
        "name": "Foresta di Silvana",
        "color": "#228B22",
        "regions": [
            {"id": "silvana_heart", "name": "Cuore della Foresta", "x": 15, "y": 35},
            {"id": "silvana_elven", "name": "Città Elfica", "x": 10, "y": 30},
            {"id": "silvana_grove", "name": "Boschetto Sacro", "x": 20, "y": 32},
            {"id": "silvana_river", "name": "Fiume Argenteo", "x": 12, "y": 38},
            {"id": "silvana_clearing", "name": "Radura Incantata", "x": 18, "y": 42},
            {"id": "silvana_treehouse", "name": "Case sugli Alberi", "x": 25, "y": 35},
            {"id": "silvana_spring", "name": "Sorgente Magica", "x": 8, "y": 42},
            {"id": "silvana_border", "name": "Confine Boscoso", "x": 22, "y": 45},
            {"id": "silvana_ancient", "name": "Albero Antico", "x": 15, "y": 48},
            {"id": "silvana_path", "name": "Sentiero Nascosto", "x": 28, "y": 40},
        ]
    },
    "drakmoor": {
        "name": "Terre di Drakmoor",
        "color": "#8B0000",
        "regions": [
            {"id": "drakmoor_fortress", "name": "Fortezza Nera", "x": 75, "y": 12},
            {"id": "drakmoor_volcano", "name": "Monte Fuoco", "x": 80, "y": 8},
            {"id": "drakmoor_wasteland", "name": "Terre Desolate", "x": 70, "y": 15},
            {"id": "drakmoor_cave", "name": "Caverne del Drago", "x": 85, "y": 14},
            {"id": "drakmoor_lava", "name": "Fiume di Lava", "x": 78, "y": 18},
            {"id": "drakmoor_pit", "name": "Fossa dell'Ombra", "x": 72, "y": 20},
            {"id": "drakmoor_tower", "name": "Torre del Mago Nero", "x": 82, "y": 22},
            {"id": "drakmoor_mines", "name": "Miniere di Ossidiana", "x": 68, "y": 25},
            {"id": "drakmoor_bridge", "name": "Ponte di Pietra", "x": 75, "y": 25},
            {"id": "drakmoor_gate", "name": "Cancello Infernale", "x": 88, "y": 20},
        ]
    },
    "meridia": {
        "name": "Repubblica di Meridia",
        "color": "#FF8C00",
        "regions": [
            {"id": "meridia_capital", "name": "Città del Sole", "x": 35, "y": 55},
            {"id": "meridia_coast", "name": "Costa Dorata", "x": 30, "y": 52},
            {"id": "meridia_vineyard", "name": "Vigneti", "x": 40, "y": 52},
            {"id": "meridia_port", "name": "Porto Commerciale", "x": 28, "y": 58},
            {"id": "meridia_hills", "name": "Colline Soleggiate", "x": 38, "y": 60},
            {"id": "meridia_lighthouse", "name": "Faro Antico", "x": 25, "y": 62},
            {"id": "meridia_forum", "name": "Grande Forum", "x": 42, "y": 58},
            {"id": "meridia_villa", "name": "Villa dei Senatori", "x": 32, "y": 65},
            {"id": "meridia_road", "name": "Via Imperiale", "x": 45, "y": 62},
            {"id": "meridia_temple", "name": "Tempio di Marte", "x": 35, "y": 68},
        ]
    },
    "azuris": {
        "name": "Isole di Azuris",
        "color": "#00CED1",
        "regions": [
            {"id": "azuris_main", "name": "Isola Grande", "x": 60, "y": 55},
            {"id": "azuris_pearl", "name": "Isola delle Perle", "x": 55, "y": 52},
            {"id": "azuris_coral", "name": "Baia dei Coralli", "x": 65, "y": 52},
            {"id": "azuris_lighthouse", "name": "Faro di Cristallo", "x": 58, "y": 58},
            {"id": "azuris_harbor", "name": "Porto Azzurro", "x": 68, "y": 58},
            {"id": "azuris_fishing", "name": "Villaggio Pescatori", "x": 52, "y": 60},
            {"id": "azuris_turtle", "name": "Isola Tartaruga", "x": 62, "y": 62},
            {"id": "azuris_secret", "name": "Cala Segreta", "x": 70, "y": 62},
            {"id": "azuris_shipyard", "name": "Cantiere Navale", "x": 55, "y": 65},
            {"id": "azuris_palace", "name": "Palazzo sul Mare", "x": 65, "y": 68},
        ]
    },
    "umbria": {
        "name": "Regno d'Umbria",
        "color": "#9932CC",
        "regions": [
            {"id": "umbria_castle", "name": "Castello delle Ombre", "x": 80, "y": 45},
            {"id": "umbria_mist", "name": "Valle della Nebbia", "x": 75, "y": 42},
            {"id": "umbria_crypt", "name": "Cripte Antiche", "x": 85, "y": 42},
            {"id": "umbria_swamp", "name": "Palude Oscura", "x": 78, "y": 48},
            {"id": "umbria_ruins", "name": "Rovine Maledette", "x": 88, "y": 48},
            {"id": "umbria_tower", "name": "Torre dei Fantasmi", "x": 72, "y": 52},
            {"id": "umbria_graveyard", "name": "Cimitero Antico", "x": 82, "y": 52},
            {"id": "umbria_forest", "name": "Foresta Stregata", "x": 90, "y": 55},
            {"id": "umbria_lake", "name": "Lago Nero", "x": 76, "y": 58},
            {"id": "umbria_gate", "name": "Porta dell'Ombra", "x": 85, "y": 58},
        ]
    },
    "terranova": {
        "name": "Terre di Terranova",
        "color": "#CD853F",
        "regions": [
            {"id": "terranova_plains", "name": "Grandi Pianure", "x": 50, "y": 75},
            {"id": "terranova_canyon", "name": "Canyon Rosso", "x": 45, "y": 72},
            {"id": "terranova_mesa", "name": "Altopiano", "x": 55, "y": 72},
            {"id": "terranova_oasis", "name": "Oasi Verde", "x": 48, "y": 78},
            {"id": "terranova_desert", "name": "Deserto Dorato", "x": 58, "y": 78},
            {"id": "terranova_nomad", "name": "Campo Nomadi", "x": 42, "y": 82},
            {"id": "terranova_ruins", "name": "Rovine Perdute", "x": 52, "y": 82},
            {"id": "terranova_well", "name": "Pozzo Sacro", "x": 62, "y": 82},
            {"id": "terranova_dunes", "name": "Dune Eterne", "x": 48, "y": 88},
            {"id": "terranova_temple", "name": "Tempio Sepolto", "x": 55, "y": 90},
        ]
    }
}

# Adiacenze tra regioni (interne allo stato + tra stati confinanti)
TERRITORY_ADJACENCIES = {}

# Genera adiacenze interne per ogni stato (ogni regione è connessa alle vicine)
for state_id, state_data in FANTASY_STATES.items():
    regions = state_data["regions"]
    for i, region in enumerate(regions):
        adj = []
        # Connetti alle regioni vicine nello stesso stato
        for j, other in enumerate(regions):
            if i != j:
                # Calcola distanza
                dx = abs(region["x"] - other["x"])
                dy = abs(region["y"] - other["y"])
                if dx <= 12 and dy <= 12:  # Regioni vicine
                    adj.append(other["id"])
        TERRITORY_ADJACENCIES[region["id"]] = adj

# Aggiungi connessioni tra stati confinanti
STATE_BORDERS = [
    ("nordheim", "valdoria", ["nordheim_pass", "nordheim_tower"], ["valdoria_gardens", "valdoria_fields"]),
    ("nordheim", "silvana", ["nordheim_mine", "nordheim_mountain"], ["silvana_elven", "silvana_grove"]),
    ("valdoria", "drakmoor", ["valdoria_harbor", "valdoria_temple"], ["drakmoor_wasteland", "drakmoor_fortress"]),
    ("silvana", "meridia", ["silvana_border", "silvana_ancient"], ["meridia_capital", "meridia_vineyard"]),
    ("valdoria", "meridia", ["valdoria_bridge", "valdoria_fields"], ["meridia_hills", "meridia_road"]),
    ("meridia", "azuris", ["meridia_port", "meridia_lighthouse"], ["azuris_main", "azuris_fishing"]),
    ("azuris", "umbria", ["azuris_secret", "azuris_palace"], ["umbria_tower", "umbria_lake"]),
    ("drakmoor", "umbria", ["drakmoor_bridge", "drakmoor_mines"], ["umbria_mist", "umbria_castle"]),
    ("meridia", "terranova", ["meridia_temple", "meridia_villa"], ["terranova_plains", "terranova_canyon"]),
    ("azuris", "terranova", ["azuris_shipyard", "azuris_palace"], ["terranova_oasis", "terranova_desert"]),
    ("umbria", "terranova", ["umbria_gate", "umbria_lake"], ["terranova_well", "terranova_ruins"]),
]

for border in STATE_BORDERS:
    state1, state2, regions1, regions2 = border
    for r1 in regions1:
        for r2 in regions2:
            if r1 in TERRITORY_ADJACENCIES and r2 not in TERRITORY_ADJACENCIES[r1]:
                TERRITORY_ADJACENCIES[r1].append(r2)
            if r2 in TERRITORY_ADJACENCIES and r1 not in TERRITORY_ADJACENCIES[r2]:
                TERRITORY_ADJACENCIES[r2].append(r1)

def get_adjacent_territories(territory_id: str, active_territories: List[str]) -> List[str]:
    """Get adjacent territories that are currently in play"""
    all_adjacent = TERRITORY_ADJACENCIES.get(territory_id, [])
    return [t for t in all_adjacent if t in active_territories]

def generate_territories(num_players: int) -> List[Dict]:
    """Generate fantasy territories based on player count"""
    all_territories = []
    
    # Collect all regions from all states
    for state_id, state_data in FANTASY_STATES.items():
        for region in state_data["regions"]:
            all_territories.append({
                "id": region["id"],
                "name": region["name"],
                "state": state_id,
                "state_name": state_data["name"],
                "state_color": state_data["color"],
                "x": region["x"],
                "y": region["y"]
            })
    
    # Scale territories based on players (min 10 per player, max 80)
    territories_per_player = 10
    total_territories = min(num_players * territories_per_player, 80)
    
    # Select territories - try to pick evenly from each state
    selected = []
    states_list = list(FANTASY_STATES.keys())
    regions_per_state = total_territories // 8
    extra = total_territories % 8
    
    for i, state_id in enumerate(states_list):
        state_regions = [t for t in all_territories if t["state"] == state_id]
        count = regions_per_state + (1 if i < extra else 0)
        selected.extend(state_regions[:count])
    
    # Get list of active territory IDs
    active_ids = [t["id"] for t in selected]
    
    return [
        {
            "id": t["id"],
            "name": t["name"],
            "state": t["state"],
            "state_name": t["state_name"],
            "owner_id": None,
            "troops": 1,
            "x": t["x"],
            "y": t["y"],
            "adjacent": get_adjacent_territories(t["id"], active_ids)
        }
        for t in selected
    ]
        {
            "id": t["id"],
            "name": t["name"],
            "owner_id": None,
            "troops": 1,
            "x": t["x"],
            "y": t["y"],
            "adjacent": get_adjacent_territories(t["id"], active_ids)
        }
        for t in selected
    ]

# ==================== QUESTIONS DATABASE ====================

QUESTIONS_GENERALE = [
    # STORIA (25 domande)
    {"category": "Storia", "question": "Chi fu il primo imperatore romano?", "options": ["Giulio Cesare", "Augusto", "Nerone", "Tiberio"], "correct_answer": 1},
    {"category": "Storia", "question": "In che anno cadde l'Impero Romano d'Occidente?", "options": ["395 d.C.", "410 d.C.", "476 d.C.", "500 d.C."], "correct_answer": 2},
    {"category": "Storia", "question": "Chi attraversò il Rubicone?", "options": ["Pompeo", "Giulio Cesare", "Marco Antonio", "Ottaviano"], "correct_answer": 1},
    {"category": "Storia", "question": "In che anno scoppiò la Prima Guerra Mondiale?", "options": ["1912", "1914", "1916", "1918"], "correct_answer": 1},
    {"category": "Storia", "question": "Chi era il leader dell'URSS durante la Seconda Guerra Mondiale?", "options": ["Lenin", "Stalin", "Krusciov", "Breznev"], "correct_answer": 1},
    {"category": "Storia", "question": "Quale civiltà costruì Machu Picchu?", "options": ["Maya", "Aztechi", "Inca", "Olmechi"], "correct_answer": 2},
    {"category": "Storia", "question": "In che anno cadde il Muro di Berlino?", "options": ["1987", "1989", "1991", "1993"], "correct_answer": 1},
    {"category": "Storia", "question": "Chi fu il primo presidente degli Stati Uniti?", "options": ["Abraham Lincoln", "Thomas Jefferson", "George Washington", "John Adams"], "correct_answer": 2},
    {"category": "Storia", "question": "La Rivoluzione Francese iniziò nel...", "options": ["1776", "1789", "1799", "1804"], "correct_answer": 1},
    {"category": "Storia", "question": "Chi fu il condottiero cartaginese che attraversò le Alpi?", "options": ["Asdrubale", "Annibale", "Amilcare", "Magone"], "correct_answer": 1},
    {"category": "Storia", "question": "L'unità d'Italia fu completata nel...", "options": ["1848", "1861", "1870", "1882"], "correct_answer": 2},
    {"category": "Storia", "question": "Chi scrisse il 'Manifesto del Partito Comunista'?", "options": ["Lenin", "Marx ed Engels", "Stalin", "Trotsky"], "correct_answer": 1},
    {"category": "Storia", "question": "La battaglia di Waterloo segnò la sconfitta di...", "options": ["Wellington", "Napoleone", "Nelson", "Blücher"], "correct_answer": 1},
    {"category": "Storia", "question": "Chi era Cleopatra?", "options": ["Regina di Roma", "Regina d'Egitto", "Regina di Grecia", "Regina di Persia"], "correct_answer": 1},
    {"category": "Storia", "question": "In che secolo visse Leonardo da Vinci?", "options": ["XIV secolo", "XV-XVI secolo", "XVII secolo", "XVIII secolo"], "correct_answer": 1},
    
    # GEOGRAFIA (25 domande)
    {"category": "Geografia", "question": "Qual è la capitale dell'Australia?", "options": ["Sydney", "Melbourne", "Canberra", "Perth"], "correct_answer": 2},
    {"category": "Geografia", "question": "Qual è il fiume più lungo del mondo?", "options": ["Nilo", "Rio delle Amazzoni", "Yangtze", "Mississippi"], "correct_answer": 1},
    {"category": "Geografia", "question": "In quale continente si trova l'Egitto?", "options": ["Asia", "Europa", "Africa", "Oceania"], "correct_answer": 2},
    {"category": "Geografia", "question": "Qual è la montagna più alta del mondo?", "options": ["K2", "Monte Bianco", "Everest", "Kilimanjaro"], "correct_answer": 2},
    {"category": "Geografia", "question": "Quanti stati ci sono negli USA?", "options": ["48", "50", "51", "52"], "correct_answer": 1},
    {"category": "Geografia", "question": "Qual è la capitale del Giappone?", "options": ["Osaka", "Kyoto", "Tokyo", "Hiroshima"], "correct_answer": 2},
    {"category": "Geografia", "question": "Il deserto del Sahara si trova in...", "options": ["Asia", "Africa", "Australia", "America"], "correct_answer": 1},
    {"category": "Geografia", "question": "Qual è il paese più grande del mondo per superficie?", "options": ["Cina", "USA", "Canada", "Russia"], "correct_answer": 3},
    {"category": "Geografia", "question": "Quale oceano bagna la costa ovest degli USA?", "options": ["Atlantico", "Pacifico", "Indiano", "Artico"], "correct_answer": 1},
    {"category": "Geografia", "question": "La Grande Muraglia si trova in...", "options": ["Giappone", "Corea", "Cina", "Mongolia"], "correct_answer": 2},
    {"category": "Geografia", "question": "Qual è la capitale della Spagna?", "options": ["Barcellona", "Siviglia", "Madrid", "Valencia"], "correct_answer": 2},
    {"category": "Geografia", "question": "Il Rio delle Amazzoni attraversa principalmente...", "options": ["Argentina", "Brasile", "Perù", "Colombia"], "correct_answer": 1},
    {"category": "Geografia", "question": "Qual è l'isola più grande del mondo?", "options": ["Madagascar", "Groenlandia", "Borneo", "Gran Bretagna"], "correct_answer": 1},
    {"category": "Geografia", "question": "In quale paese si trova la Torre Eiffel?", "options": ["Italia", "Spagna", "Francia", "Germania"], "correct_answer": 2},
    {"category": "Geografia", "question": "Qual è la capitale della Germania?", "options": ["Monaco", "Amburgo", "Berlino", "Francoforte"], "correct_answer": 2},
    
    # SCIENZA (25 domande)
    {"category": "Scienza", "question": "Qual è il simbolo chimico dell'oro?", "options": ["Ag", "Au", "Fe", "Cu"], "correct_answer": 1},
    {"category": "Scienza", "question": "Quanti pianeti ci sono nel sistema solare?", "options": ["7", "8", "9", "10"], "correct_answer": 1},
    {"category": "Scienza", "question": "Chi formulò la teoria della relatività?", "options": ["Newton", "Einstein", "Galileo", "Hawking"], "correct_answer": 1},
    {"category": "Scienza", "question": "Qual è l'elemento più abbondante nell'universo?", "options": ["Ossigeno", "Carbonio", "Idrogeno", "Elio"], "correct_answer": 2},
    {"category": "Scienza", "question": "A che temperatura bolle l'acqua a livello del mare?", "options": ["90°C", "100°C", "110°C", "120°C"], "correct_answer": 1},
    {"category": "Scienza", "question": "Qual è l'organo più grande del corpo umano?", "options": ["Fegato", "Cervello", "Pelle", "Intestino"], "correct_answer": 2},
    {"category": "Scienza", "question": "Quante ossa ci sono nel corpo umano adulto?", "options": ["186", "206", "226", "246"], "correct_answer": 1},
    {"category": "Scienza", "question": "Il DNA è l'abbreviazione di...", "options": ["Acido desossiribonucleico", "Acido dinitroaminico", "Acido dorsale naturale", "Acido denatonucleico"], "correct_answer": 0},
    {"category": "Scienza", "question": "Quale pianeta è noto come il 'pianeta rosso'?", "options": ["Venere", "Marte", "Giove", "Saturno"], "correct_answer": 1},
    {"category": "Scienza", "question": "Chi scoprì la penicillina?", "options": ["Pasteur", "Fleming", "Koch", "Jenner"], "correct_answer": 1},
    {"category": "Scienza", "question": "Qual è la velocità della luce nel vuoto?", "options": ["200.000 km/s", "300.000 km/s", "400.000 km/s", "500.000 km/s"], "correct_answer": 1},
    {"category": "Scienza", "question": "Quale gas respiriamo principalmente?", "options": ["Ossigeno", "Azoto", "Anidride carbonica", "Argon"], "correct_answer": 1},
    {"category": "Scienza", "question": "Quanti cromosomi ha l'essere umano?", "options": ["23", "46", "48", "52"], "correct_answer": 1},
    {"category": "Scienza", "question": "Chi inventò la lampadina elettrica?", "options": ["Tesla", "Edison", "Bell", "Marconi"], "correct_answer": 1},
    {"category": "Scienza", "question": "Qual è il pianeta più grande del sistema solare?", "options": ["Saturno", "Urano", "Giove", "Nettuno"], "correct_answer": 2},
    
    # ARTE & CULTURA (25 domande)
    {"category": "Arte", "question": "Chi dipinse la Gioconda?", "options": ["Michelangelo", "Raffaello", "Leonardo da Vinci", "Botticelli"], "correct_answer": 2},
    {"category": "Arte", "question": "In quale città si trova il Colosseo?", "options": ["Atene", "Roma", "Napoli", "Firenze"], "correct_answer": 1},
    {"category": "Arte", "question": "Chi scolpì il David?", "options": ["Bernini", "Donatello", "Michelangelo", "Canova"], "correct_answer": 2},
    {"category": "Arte", "question": "Chi scrisse la Divina Commedia?", "options": ["Petrarca", "Boccaccio", "Dante", "Ariosto"], "correct_answer": 2},
    {"category": "Arte", "question": "Chi compose la Nona Sinfonia?", "options": ["Mozart", "Bach", "Beethoven", "Vivaldi"], "correct_answer": 2},
    {"category": "Arte", "question": "Chi dipinse 'La notte stellata'?", "options": ["Monet", "Van Gogh", "Renoir", "Cézanne"], "correct_answer": 1},
    {"category": "Arte", "question": "Chi scrisse 'Romeo e Giulietta'?", "options": ["Molière", "Shakespeare", "Goethe", "Cervantes"], "correct_answer": 1},
    {"category": "Arte", "question": "In quale museo si trova la Gioconda?", "options": ["Uffizi", "Prado", "Louvre", "British Museum"], "correct_answer": 2},
    {"category": "Arte", "question": "Chi dipinse la Cappella Sistina?", "options": ["Raffaello", "Michelangelo", "Leonardo", "Caravaggio"], "correct_answer": 1},
    {"category": "Arte", "question": "Chi scrisse 'I Promessi Sposi'?", "options": ["Manzoni", "Verga", "Pirandello", "Leopardi"], "correct_answer": 0},
    {"category": "Arte", "question": "Quale movimento artistico fondò Picasso?", "options": ["Impressionismo", "Cubismo", "Surrealismo", "Futurismo"], "correct_answer": 1},
    {"category": "Arte", "question": "Chi compose 'Le quattro stagioni'?", "options": ["Bach", "Handel", "Vivaldi", "Mozart"], "correct_answer": 2},
    {"category": "Arte", "question": "Chi scrisse 'L'Odissea'?", "options": ["Virgilio", "Omero", "Sofocle", "Euripide"], "correct_answer": 1},
    {"category": "Arte", "question": "Dove si trova la Sagrada Familia?", "options": ["Madrid", "Valencia", "Barcellona", "Siviglia"], "correct_answer": 2},
    {"category": "Arte", "question": "Chi dipinse 'Il bacio'?", "options": ["Monet", "Klimt", "Renoir", "Manet"], "correct_answer": 1},
    
    # SPORT (25 domande)
    {"category": "Sport", "question": "Quanti giocatori ci sono in una squadra di calcio?", "options": ["9", "10", "11", "12"], "correct_answer": 2},
    {"category": "Sport", "question": "In quale sport si usa il termine 'ace'?", "options": ["Calcio", "Tennis", "Basket", "Golf"], "correct_answer": 1},
    {"category": "Sport", "question": "Ogni quanti anni si svolgono le Olimpiadi?", "options": ["2", "3", "4", "5"], "correct_answer": 2},
    {"category": "Sport", "question": "Qual è lo sport nazionale del Giappone?", "options": ["Judo", "Karate", "Sumo", "Kendo"], "correct_answer": 2},
    {"category": "Sport", "question": "Quanti set servono per vincere a tennis (uomini, Slam)?", "options": ["2", "3", "4", "5"], "correct_answer": 1},
    {"category": "Sport", "question": "In quale città si tennero le prime Olimpiadi moderne?", "options": ["Roma", "Atene", "Parigi", "Londra"], "correct_answer": 1},
    {"category": "Sport", "question": "Quanti punti vale un canestro da 3 punti?", "options": ["1", "2", "3", "4"], "correct_answer": 2},
    {"category": "Sport", "question": "Chi ha vinto più Mondiali di calcio?", "options": ["Germania", "Italia", "Argentina", "Brasile"], "correct_answer": 3},
    {"category": "Sport", "question": "Quale tennista ha vinto più Slam?", "options": ["Federer", "Nadal", "Djokovic", "Sampras"], "correct_answer": 2},
    {"category": "Sport", "question": "Quanto dura una partita di basket NBA?", "options": ["40 minuti", "48 minuti", "60 minuti", "90 minuti"], "correct_answer": 1},
    {"category": "Sport", "question": "In quale sport si usa il 'puck'?", "options": ["Rugby", "Cricket", "Hockey su ghiaccio", "Lacrosse"], "correct_answer": 2},
    {"category": "Sport", "question": "Quante buche ci sono in una partita di golf?", "options": ["9", "18", "21", "24"], "correct_answer": 1},
    {"category": "Sport", "question": "Chi è il miglior marcatore della storia del calcio?", "options": ["Pelé", "Maradona", "Messi", "Cristiano Ronaldo"], "correct_answer": 3},
    {"category": "Sport", "question": "Quanti giocatori ci sono in una squadra di pallavolo?", "options": ["5", "6", "7", "8"], "correct_answer": 1},
    {"category": "Sport", "question": "In quale anno l'Italia vinse il Mondiale di calcio l'ultima volta?", "options": ["2002", "2006", "2010", "2014"], "correct_answer": 1},
]

QUESTIONS_ELEMENTARI = [
    # STORIA (20 domande)
    {"category": "Storia", "question": "Chi costruì le piramidi?", "options": ["I Romani", "I Greci", "Gli Egizi", "I Persiani"], "correct_answer": 2},
    {"category": "Storia", "question": "Come si chiamava il cavallo di legno usato dai Greci?", "options": ["Cavallo di Roma", "Cavallo di Troia", "Cavallo di Atene", "Cavallo di Sparta"], "correct_answer": 1},
    {"category": "Storia", "question": "Chi scoprì l'America?", "options": ["Marco Polo", "Cristoforo Colombo", "Amerigo Vespucci", "Magellano"], "correct_answer": 1},
    {"category": "Storia", "question": "Come si chiamavano i guerrieri giapponesi?", "options": ["Ninja", "Samurai", "Shogun", "Ronin"], "correct_answer": 1},
    {"category": "Storia", "question": "Chi era il re della giungla nelle favole?", "options": ["L'elefante", "La tigre", "Il leone", "L'orso"], "correct_answer": 2},
    {"category": "Storia", "question": "I dinosauri vivevano con gli uomini?", "options": ["Sì sempre", "No mai", "Solo alcuni", "Solo di notte"], "correct_answer": 1},
    {"category": "Storia", "question": "Come si chiamava il primo uomo sulla Luna?", "options": ["Buzz Aldrin", "Neil Armstrong", "Yuri Gagarin", "John Glenn"], "correct_answer": 1},
    {"category": "Storia", "question": "I cavalieri combattevano con...", "options": ["Pistole", "Spade", "Fucili", "Cannoni"], "correct_answer": 1},
    {"category": "Storia", "question": "Gli antichi Romani parlavano...", "options": ["Italiano", "Latino", "Greco", "Spagnolo"], "correct_answer": 1},
    {"category": "Storia", "question": "Chi abitava nei castelli?", "options": ["I contadini", "I pescatori", "I re e i nobili", "I mercanti"], "correct_answer": 2},
    
    # GEOGRAFIA (20 domande)
    {"category": "Geografia", "question": "Qual è la forma del nostro pianeta?", "options": ["Quadrata", "Piatta", "Sferica", "Triangolare"], "correct_answer": 2},
    {"category": "Geografia", "question": "Come si chiama il mare vicino all'Italia?", "options": ["Mar Rosso", "Mar Mediterraneo", "Mar Nero", "Mar Baltico"], "correct_answer": 1},
    {"category": "Geografia", "question": "Quanti continenti ci sono?", "options": ["4", "5", "6", "7"], "correct_answer": 3},
    {"category": "Geografia", "question": "Dove vivono i pinguini?", "options": ["Africa", "Australia", "Antartide", "Asia"], "correct_answer": 2},
    {"category": "Geografia", "question": "Come si chiama il nostro pianeta?", "options": ["Luna", "Marte", "Terra", "Sole"], "correct_answer": 2},
    {"category": "Geografia", "question": "Dove vivono i canguri?", "options": ["Africa", "Australia", "America", "Europa"], "correct_answer": 1},
    {"category": "Geografia", "question": "Qual è la capitale dell'Italia?", "options": ["Milano", "Napoli", "Roma", "Torino"], "correct_answer": 2},
    {"category": "Geografia", "question": "I vulcani emettono...", "options": ["Acqua", "Lava", "Neve", "Sabbia"], "correct_answer": 1},
    {"category": "Geografia", "question": "Dove si trova la Torre di Pisa?", "options": ["Roma", "Firenze", "Pisa", "Venezia"], "correct_answer": 2},
    {"category": "Geografia", "question": "Cos'è un'isola?", "options": ["Una montagna", "Terra circondata dal mare", "Un lago", "Una foresta"], "correct_answer": 1},
    {"category": "Geografia", "question": "Il Polo Nord è...", "options": ["Caldo", "Freddo", "Temperato", "Tropicale"], "correct_answer": 1},
    {"category": "Geografia", "question": "Dove vivono le giraffe?", "options": ["Europa", "Asia", "Africa", "Antartide"], "correct_answer": 2},
    
    # SCIENZA (20 domande)
    {"category": "Scienza", "question": "Cosa ci dà luce durante il giorno?", "options": ["La Luna", "Le stelle", "Il Sole", "Le nuvole"], "correct_answer": 2},
    {"category": "Scienza", "question": "Quante zampe ha un ragno?", "options": ["4", "6", "8", "10"], "correct_answer": 2},
    {"category": "Scienza", "question": "L'acqua è fatta di...", "options": ["Solo ossigeno", "Solo idrogeno", "Idrogeno e ossigeno", "Aria"], "correct_answer": 2},
    {"category": "Scienza", "question": "Cosa fanno le piante durante il giorno?", "options": ["Dormono", "Producono ossigeno", "Mangiano", "Corrono"], "correct_answer": 1},
    {"category": "Scienza", "question": "Quante zampe ha un insetto?", "options": ["4", "6", "8", "10"], "correct_answer": 1},
    {"category": "Scienza", "question": "L'arcobaleno ha...", "options": ["3 colori", "5 colori", "7 colori", "10 colori"], "correct_answer": 2},
    {"category": "Scienza", "question": "Cosa bevono le piante?", "options": ["Latte", "Succo", "Acqua", "Tè"], "correct_answer": 2},
    {"category": "Scienza", "question": "Gli uccelli hanno...", "options": ["Pelo", "Piume", "Squame", "Pelle liscia"], "correct_answer": 1},
    {"category": "Scienza", "question": "Il cuore serve per...", "options": ["Pensare", "Respirare", "Pompare il sangue", "Digerire"], "correct_answer": 2},
    {"category": "Scienza", "question": "I mammiferi allattano i piccoli?", "options": ["Sì", "No", "Solo alcuni", "Mai"], "correct_answer": 0},
    {"category": "Scienza", "question": "La farfalla prima era...", "options": ["Un verme", "Un bruco", "Una mosca", "Una formica"], "correct_answer": 1},
    {"category": "Scienza", "question": "I pesci respirano con...", "options": ["I polmoni", "Le branchie", "La pelle", "Il naso"], "correct_answer": 1},
    
    # ARTE (15 domande)
    {"category": "Arte", "question": "Di che colore è il cielo quando è sereno?", "options": ["Verde", "Rosso", "Blu", "Giallo"], "correct_answer": 2},
    {"category": "Arte", "question": "Cosa usiamo per colorare?", "options": ["Forbici", "Colla", "Matite colorate", "Righello"], "correct_answer": 2},
    {"category": "Arte", "question": "Mescolando rosso e giallo otteniamo...", "options": ["Verde", "Arancione", "Viola", "Marrone"], "correct_answer": 1},
    {"category": "Arte", "question": "Mescolando blu e giallo otteniamo...", "options": ["Verde", "Arancione", "Viola", "Marrone"], "correct_answer": 0},
    {"category": "Arte", "question": "Mescolando rosso e blu otteniamo...", "options": ["Verde", "Arancione", "Viola", "Giallo"], "correct_answer": 2},
    {"category": "Arte", "question": "Quante note musicali ci sono?", "options": ["5", "6", "7", "8"], "correct_answer": 2},
    {"category": "Arte", "question": "Come si chiama chi dipinge?", "options": ["Scultore", "Pittore", "Musicista", "Scrittore"], "correct_answer": 1},
    {"category": "Arte", "question": "Il pianoforte è uno strumento...", "options": ["A fiato", "A corde", "A percussione", "Elettrico"], "correct_answer": 1},
    {"category": "Arte", "question": "Il tamburo è uno strumento...", "options": ["A fiato", "A corde", "A percussione", "Elettrico"], "correct_answer": 2},
    {"category": "Arte", "question": "Con cosa si disegna?", "options": ["Pennello", "Matita", "Gomma", "Righello"], "correct_answer": 1},
    
    # SPORT (15 domande)
    {"category": "Sport", "question": "Con quale parte del corpo si calcia la palla?", "options": ["Mani", "Testa", "Piedi", "Gomiti"], "correct_answer": 2},
    {"category": "Sport", "question": "Quante squadre giocano in una partita di calcio?", "options": ["1", "2", "3", "4"], "correct_answer": 1},
    {"category": "Sport", "question": "Cosa si usa per nuotare?", "options": ["Braccia e gambe", "Solo braccia", "Solo gambe", "La testa"], "correct_answer": 0},
    {"category": "Sport", "question": "Di che colore è una palla da basket?", "options": ["Bianca", "Nera", "Arancione", "Verde"], "correct_answer": 2},
    {"category": "Sport", "question": "Nel tennis si usa...", "options": ["Una mazza", "Una racchetta", "Un bastone", "Le mani"], "correct_answer": 1},
    {"category": "Sport", "question": "Nel calcio non si possono usare...", "options": ["I piedi", "La testa", "Le mani", "Le gambe"], "correct_answer": 2},
    {"category": "Sport", "question": "Cosa indossa un nuotatore?", "options": ["Pigiama", "Costume", "Vestito", "Giacca"], "correct_answer": 1},
    {"category": "Sport", "question": "Quanti giocatori ci sono in una squadra di basket?", "options": ["4", "5", "6", "7"], "correct_answer": 1},
    {"category": "Sport", "question": "Come si chiama chi arbitra una partita?", "options": ["Allenatore", "Arbitro", "Giocatore", "Tifoso"], "correct_answer": 1},
    {"category": "Sport", "question": "Cosa si vince in una gara?", "options": ["Un libro", "Una medaglia", "Un quaderno", "Una penna"], "correct_answer": 1},
    {"category": "Sport", "question": "La bicicletta ha...", "options": ["Una ruota", "Due ruote", "Tre ruote", "Quattro ruote"], "correct_answer": 1},
    {"category": "Sport", "question": "Nel golf si usa...", "options": ["Una racchetta", "Una mazza", "Un bastone", "Le mani"], "correct_answer": 1},
]

async def seed_questions():
    """Seed questions to database if empty"""
    count = await db.questions.count_documents({})
    if count == 0:
        questions = []
        for q in QUESTIONS_GENERALE:
            questions.append({
                "id": str(uuid.uuid4()),
                "difficulty": "generale",
                **q
            })
        for q in QUESTIONS_ELEMENTARI:
            questions.append({
                "id": str(uuid.uuid4()),
                "difficulty": "elementari",
                **q
            })
        await db.questions.insert_many(questions)
        logging.info(f"Seeded {len(questions)} questions")

# ==================== WEBSOCKET MANAGER ====================

class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, Dict[str, WebSocket]] = {}  # game_id -> {user_id: websocket}
    
    async def connect(self, websocket: WebSocket, game_id: str, user_id: str):
        await websocket.accept()
        if game_id not in self.active_connections:
            self.active_connections[game_id] = {}
        self.active_connections[game_id][user_id] = websocket
    
    def disconnect(self, game_id: str, user_id: str):
        if game_id in self.active_connections:
            self.active_connections[game_id].pop(user_id, None)
            if not self.active_connections[game_id]:
                del self.active_connections[game_id]
    
    async def broadcast_to_game(self, game_id: str, message: dict):
        if game_id in self.active_connections:
            for ws in self.active_connections[game_id].values():
                try:
                    await ws.send_json(message)
                except:
                    pass
    
    async def send_to_player(self, game_id: str, user_id: str, message: dict):
        if game_id in self.active_connections and user_id in self.active_connections[game_id]:
            try:
                await self.active_connections[game_id][user_id].send_json(message)
            except:
                pass

manager = ConnectionManager()

# ==================== AUTH ROUTES ====================

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(data: UserCreate):
    existing = await db.users.find_one({"$or": [{"email": data.email}, {"username": data.username}]})
    if existing:
        raise HTTPException(status_code=400, detail="Email or username already exists")
    
    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "username": data.username,
        "email": data.email,
        "password": hash_password(data.password),
        "wins": 0,
        "games_played": 0,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user_doc)
    
    token = create_token(user_id)
    return TokenResponse(
        token=token,
        user=UserResponse(id=user_id, username=data.username, email=data.email)
    )

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(data: UserLogin):
    user = await db.users.find_one({"email": data.email}, {"_id": 0})
    if not user or not verify_password(data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_token(user["id"])
    return TokenResponse(
        token=token,
        user=UserResponse(
            id=user["id"],
            username=user["username"],
            email=user["email"],
            wins=user.get("wins", 0),
            games_played=user.get("games_played", 0)
        )
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(user: dict = Depends(get_current_user)):
    return UserResponse(
        id=user["id"],
        username=user["username"],
        email=user["email"],
        wins=user.get("wins", 0),
        games_played=user.get("games_played", 0)
    )

# ==================== GAME ROUTES ====================

@api_router.post("/games", response_model=GameResponse)
async def create_game(data: GameCreate, user: dict = Depends(get_current_user)):
    game_id = str(uuid.uuid4())
    game_doc = {
        "id": game_id,
        "name": data.name,
        "host_id": user["id"],
        "host_username": user["username"],
        "max_players": data.max_players,
        "players": [{"id": user["id"], "username": user["username"], "color": PLAYER_COLORS[0]}],
        "question_mode": data.question_mode,
        "status": "waiting",
        "is_private": data.is_private,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.games.insert_one(game_doc)
    
    return GameResponse(
        id=game_id,
        name=data.name,
        host_id=user["id"],
        host_username=user["username"],
        max_players=data.max_players,
        current_players=1,
        question_mode=data.question_mode,
        status="waiting",
        is_private=data.is_private,
        created_at=game_doc["created_at"]
    )

@api_router.get("/games", response_model=List[GameResponse])
async def list_games():
    games = await db.games.find({"status": "waiting", "is_private": False}, {"_id": 0}).to_list(100)
    return [
        GameResponse(
            id=g["id"],
            name=g["name"],
            host_id=g["host_id"],
            host_username=g["host_username"],
            max_players=g["max_players"],
            current_players=len(g["players"]),
            question_mode=g["question_mode"],
            status=g["status"],
            is_private=g["is_private"],
            created_at=g["created_at"]
        )
        for g in games
    ]

@api_router.get("/games/my-games", response_model=List[GameResponse])
async def my_games(user: dict = Depends(get_current_user)):
    """Get games where current user is a player"""
    games = await db.games.find(
        {"players.id": user["id"], "status": {"$in": ["waiting", "playing"]}},
        {"_id": 0}
    ).to_list(100)
    return [
        GameResponse(
            id=g["id"],
            name=g["name"],
            host_id=g["host_id"],
            host_username=g["host_username"],
            max_players=g["max_players"],
            current_players=len(g["players"]),
            question_mode=g["question_mode"],
            status=g["status"],
            is_private=g["is_private"],
            created_at=g["created_at"]
        )
        for g in games
    ]

@api_router.post("/games/{game_id}/join", response_model=GameResponse)
async def join_game(game_id: str, user: dict = Depends(get_current_user)):
    game = await db.games.find_one({"id": game_id}, {"_id": 0})
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")
    
    if game["status"] != "waiting":
        raise HTTPException(status_code=400, detail="Game already started")
    
    if len(game["players"]) >= game["max_players"]:
        raise HTTPException(status_code=400, detail="Game is full")
    
    if any(p["id"] == user["id"] for p in game["players"]):
        raise HTTPException(status_code=400, detail="Already in game")
    
    color_index = len(game["players"]) % len(PLAYER_COLORS)
    new_player = {"id": user["id"], "username": user["username"], "color": PLAYER_COLORS[color_index]}
    
    await db.games.update_one(
        {"id": game_id},
        {"$push": {"players": new_player}}
    )
    
    # Broadcast to other players
    await manager.broadcast_to_game(game_id, {
        "type": "player_joined",
        "player": new_player
    })
    
    updated_game = await db.games.find_one({"id": game_id}, {"_id": 0})
    return GameResponse(
        id=updated_game["id"],
        name=updated_game["name"],
        host_id=updated_game["host_id"],
        host_username=updated_game["host_username"],
        max_players=updated_game["max_players"],
        current_players=len(updated_game["players"]),
        question_mode=updated_game["question_mode"],
        status=updated_game["status"],
        is_private=updated_game["is_private"],
        created_at=updated_game["created_at"]
    )

@api_router.post("/games/{game_id}/start")
async def start_game(game_id: str, user: dict = Depends(get_current_user)):
    game = await db.games.find_one({"id": game_id}, {"_id": 0})
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")
    
    if game["host_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Only host can start the game")
    
    if len(game["players"]) < 2:
        raise HTTPException(status_code=400, detail="Need at least 2 players")
    
    # Generate territories
    territories = generate_territories(len(game["players"]))
    
    # Distribute territories randomly
    random.shuffle(territories)
    for i, territory in enumerate(territories):
        player_idx = i % len(game["players"])
        territory["owner_id"] = game["players"][player_idx]["id"]
        territory["troops"] = random.randint(2, 4)
    
    # Create game state
    players_state = [
        {
            "id": p["id"],
            "username": p["username"],
            "color": p["color"],
            "territories": [t["id"] for t in territories if t["owner_id"] == p["id"]],
            "is_turn": i == 0,
            "is_connected": True
        }
        for i, p in enumerate(game["players"])
    ]
    
    game_state = {
        "id": game_id,
        "name": game["name"],
        "status": "playing",
        "question_mode": game["question_mode"],
        "players": players_state,
        "territories": territories,
        "current_turn": 0,
        "turn_phase": "attack",
        "winner_id": None,
        "current_battle": None
    }
    
    await db.game_states.insert_one(game_state)
    await db.games.update_one({"id": game_id}, {"$set": {"status": "playing"}})
    
    # Broadcast game start
    await manager.broadcast_to_game(game_id, {
        "type": "game_started",
        "state": {k: v for k, v in game_state.items() if k != "_id"}
    })
    
    return {"message": "Game started", "state": {k: v for k, v in game_state.items() if k != "_id"}}

@api_router.get("/games/{game_id}/state")
async def get_game_state(game_id: str, user: dict = Depends(get_current_user)):
    state = await db.game_states.find_one({"id": game_id}, {"_id": 0})
    if not state:
        # Check if game exists but not started
        game = await db.games.find_one({"id": game_id}, {"_id": 0})
        if game:
            return {
                "status": game["status"], 
                "players": game["players"], 
                "id": game_id,
                "host_id": game["host_id"],
                "name": game["name"],
                "max_players": game["max_players"],
                "question_mode": game["question_mode"]
            }
        raise HTTPException(status_code=404, detail="Game not found")
    return state

# ==================== BATTLE ROUTES ====================

@api_router.post("/games/{game_id}/attack")
async def initiate_attack(game_id: str, data: AttackRequest, user: dict = Depends(get_current_user)):
    state = await db.game_states.find_one({"id": game_id}, {"_id": 0})
    if not state:
        raise HTTPException(status_code=404, detail="Game not found")
    
    # Validate it's user's turn
    current_player = state["players"][state["current_turn"]]
    if current_player["id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Not your turn")
    
    # Validate territories
    attacker_territory = next((t for t in state["territories"] if t["id"] == data.attacker_territory), None)
    defender_territory = next((t for t in state["territories"] if t["id"] == data.defender_territory), None)
    
    if not attacker_territory or not defender_territory:
        raise HTTPException(status_code=400, detail="Invalid territory")
    
    if attacker_territory["owner_id"] != user["id"]:
        raise HTTPException(status_code=400, detail="You don't own the attacking territory")
    
    if defender_territory["owner_id"] == user["id"]:
        raise HTTPException(status_code=400, detail="Cannot attack your own territory")
    
    if attacker_territory["troops"] < 2:
        raise HTTPException(status_code=400, detail="Not enough troops to attack")
    
    # Validate adjacency - territories must be neighbors
    adjacent_territories = attacker_territory.get("adjacent", [])
    if data.defender_territory not in adjacent_territories:
        raise HTTPException(status_code=400, detail="Territories are not adjacent - you can only attack neighboring territories")
    
    # Get a random question
    question = await db.questions.aggregate([
        {"$match": {"difficulty": state["question_mode"]}},
        {"$sample": {"size": 1}}
    ]).to_list(1)
    
    if not question:
        raise HTTPException(status_code=500, detail="No questions available")
    
    question = question[0]
    del question["_id"]
    
    # Store battle state
    battle = {
        "attacker_id": user["id"],
        "defender_id": defender_territory["owner_id"],
        "attacker_territory": data.attacker_territory,
        "defender_territory": data.defender_territory,
        "question": question,
        "status": "waiting_answer"
    }
    
    await db.game_states.update_one(
        {"id": game_id},
        {"$set": {"current_battle": battle}}
    )
    
    # Broadcast battle to all players
    await manager.broadcast_to_game(game_id, {
        "type": "battle_started",
        "battle": {
            "attacker_id": battle["attacker_id"],
            "defender_id": battle["defender_id"],
            "attacker_territory": battle["attacker_territory"],
            "defender_territory": battle["defender_territory"],
            "question": {
                "id": question["id"],
                "category": question["category"],
                "question": question["question"],
                "options": question["options"]
            }
        }
    })
    
    return {"message": "Battle started", "question": {
        "id": question["id"],
        "category": question["category"],
        "question": question["question"],
        "options": question["options"]
    }}

@api_router.post("/games/{game_id}/answer")
async def submit_answer(game_id: str, data: AnswerRequest, user: dict = Depends(get_current_user)):
    state = await db.game_states.find_one({"id": game_id}, {"_id": 0})
    if not state or not state.get("current_battle"):
        raise HTTPException(status_code=404, detail="No active battle")
    
    battle = state["current_battle"]
    
    # Only defender can answer
    if battle["defender_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Only defender can answer")
    
    question = battle["question"]
    is_correct = data.answer == question["correct_answer"]
    
    attacker_territory = next(t for t in state["territories"] if t["id"] == battle["attacker_territory"])
    defender_territory = next(t for t in state["territories"] if t["id"] == battle["defender_territory"])
    
    territory_conquered = False
    
    if is_correct:
        # Defender wins - attacker loses 1 troop
        attacker_territory["troops"] -= 1
        result = {
            "correct": True,
            "correct_answer": question["correct_answer"],
            "attacker_wins": False,
            "territory_conquered": False,
            "message": "Difesa riuscita! L'attaccante perde 1 truppa.",
            "attacker_troops_left": attacker_territory["troops"],
            "defender_troops_left": defender_territory["troops"]
        }
    else:
        # Attacker wins - defender loses 1 troop
        defender_territory["troops"] -= 1
        
        # Check if territory is conquered (0 troops)
        if defender_territory["troops"] <= 0:
            territory_conquered = True
            # Transfer 1 troop from attacker to conquered territory
            troops_to_move = min(attacker_territory["troops"] - 1, 1)
            if troops_to_move < 1:
                troops_to_move = 1
                attacker_territory["troops"] = 1
            else:
                attacker_territory["troops"] -= troops_to_move
            
            defender_territory["owner_id"] = battle["attacker_id"]
            defender_territory["troops"] = troops_to_move
            
            # Update player territories
            for player in state["players"]:
                player["territories"] = [t["id"] for t in state["territories"] if t["owner_id"] == player["id"]]
            
            # Check for winner
            for player in state["players"]:
                if len(player["territories"]) == len(state["territories"]):
                    state["winner_id"] = player["id"]
                    state["status"] = "finished"
                    await db.users.update_one({"id": player["id"]}, {"$inc": {"wins": 1}})
                    break
            
            # Check for eliminated players
            for player in state["players"]:
                if len(player["territories"]) == 0:
                    player["is_connected"] = False
        
        result = {
            "correct": False,
            "correct_answer": question["correct_answer"],
            "attacker_wins": True,
            "territory_conquered": territory_conquered,
            "message": "Territorio conquistato!" if territory_conquered else f"Il difensore perde 1 truppa! ({defender_territory['troops']} rimaste)",
            "attacker_troops_left": attacker_territory["troops"],
            "defender_troops_left": defender_territory["troops"]
        }
    
    # Clear battle
    state["current_battle"] = None
    
    await db.game_states.update_one(
        {"id": game_id},
        {"$set": {
            "territories": state["territories"],
            "players": state["players"],
            "current_battle": None,
            "winner_id": state.get("winner_id"),
            "status": state["status"]
        }}
    )
    
    # Broadcast result
    await manager.broadcast_to_game(game_id, {
        "type": "battle_result",
        "result": result,
        "state": state
    })
    
    return {"result": result, "state": state}

# ==================== BONUS QUESTION ROUTES ====================

class PlaceTroopRequest(BaseModel):
    territory_id: str

@api_router.get("/games/{game_id}/bonus-question")
async def get_bonus_question(game_id: str, user: dict = Depends(get_current_user)):
    """Get a bonus question at the start of turn"""
    state = await db.game_states.find_one({"id": game_id}, {"_id": 0})
    if not state:
        raise HTTPException(status_code=404, detail="Game not found")
    
    current_player = state["players"][state["current_turn"]]
    if current_player["id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Not your turn")
    
    # Check if bonus question already answered this turn
    if state.get("bonus_answered"):
        raise HTTPException(status_code=400, detail="Bonus question already answered this turn")
    
    # Get a random question
    question = await db.questions.aggregate([
        {"$match": {"difficulty": state["question_mode"]}},
        {"$sample": {"size": 1}}
    ]).to_list(1)
    
    if not question:
        raise HTTPException(status_code=500, detail="No questions available")
    
    question = question[0]
    del question["_id"]
    
    # Store bonus question in state
    await db.game_states.update_one(
        {"id": game_id},
        {"$set": {"bonus_question": question, "bonus_answered": False}}
    )
    
    return {
        "question": {
            "id": question["id"],
            "category": question["category"],
            "question": question["question"],
            "options": question["options"]
        }
    }

@api_router.post("/games/{game_id}/bonus-answer")
async def answer_bonus_question(game_id: str, data: AnswerRequest, user: dict = Depends(get_current_user)):
    """Answer the bonus question"""
    state = await db.game_states.find_one({"id": game_id}, {"_id": 0})
    if not state:
        raise HTTPException(status_code=404, detail="Game not found")
    
    current_player = state["players"][state["current_turn"]]
    if current_player["id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Not your turn")
    
    if not state.get("bonus_question"):
        raise HTTPException(status_code=400, detail="No bonus question active")
    
    if state.get("bonus_answered"):
        raise HTTPException(status_code=400, detail="Bonus question already answered")
    
    question = state["bonus_question"]
    is_correct = data.answer == question["correct_answer"]
    
    # Update state
    update_data = {
        "bonus_answered": True,
        "bonus_question": None,
        "pending_bonus_troop": is_correct  # If correct, player can place a troop
    }
    
    await db.game_states.update_one(
        {"id": game_id},
        {"$set": update_data}
    )
    
    return {
        "correct": is_correct,
        "correct_answer": question["correct_answer"],
        "earned_troop": is_correct
    }

@api_router.post("/games/{game_id}/place-bonus-troop")
async def place_bonus_troop(game_id: str, data: PlaceTroopRequest, user: dict = Depends(get_current_user)):
    """Place the earned bonus troop on a territory"""
    state = await db.game_states.find_one({"id": game_id}, {"_id": 0})
    if not state:
        raise HTTPException(status_code=404, detail="Game not found")
    
    current_player = state["players"][state["current_turn"]]
    if current_player["id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Not your turn")
    
    if not state.get("pending_bonus_troop"):
        raise HTTPException(status_code=400, detail="No bonus troop to place")
    
    # Find territory
    territory = next((t for t in state["territories"] if t["id"] == data.territory_id), None)
    if not territory:
        raise HTTPException(status_code=400, detail="Territory not found")
    
    if territory["owner_id"] != user["id"]:
        raise HTTPException(status_code=400, detail="You don't own this territory")
    
    # Add troop
    territory["troops"] += 1
    
    await db.game_states.update_one(
        {"id": game_id},
        {"$set": {
            "territories": state["territories"],
            "pending_bonus_troop": False
        }}
    )
    
    return {"message": "Troop placed", "territory": territory["name"], "new_troops": territory["troops"]}

# ==================== MOVE TROOPS ====================

class MoveTroopsRequest(BaseModel):
    from_territory: str
    to_territory: str
    troops: int

@api_router.post("/games/{game_id}/move-troops")
async def move_troops(game_id: str, data: MoveTroopsRequest, user: dict = Depends(get_current_user)):
    """Move troops between adjacent owned territories (once per turn)"""
    state = await db.game_states.find_one({"id": game_id}, {"_id": 0})
    if not state:
        raise HTTPException(status_code=404, detail="Game not found")
    
    current_player = state["players"][state["current_turn"]]
    if current_player["id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Not your turn")
    
    # Check if already moved this turn
    if state.get("troops_moved"):
        raise HTTPException(status_code=400, detail="You can only move troops once per turn")
    
    # Find territories
    from_territory = next((t for t in state["territories"] if t["id"] == data.from_territory), None)
    to_territory = next((t for t in state["territories"] if t["id"] == data.to_territory), None)
    
    if not from_territory or not to_territory:
        raise HTTPException(status_code=400, detail="Territory not found")
    
    # Validate ownership
    if from_territory["owner_id"] != user["id"] or to_territory["owner_id"] != user["id"]:
        raise HTTPException(status_code=400, detail="You must own both territories")
    
    # Validate adjacency
    if data.to_territory not in from_territory.get("adjacent", []):
        raise HTTPException(status_code=400, detail="Territories are not adjacent")
    
    # Validate troop count (must leave at least 1)
    if data.troops < 1:
        raise HTTPException(status_code=400, detail="Must move at least 1 troop")
    
    if data.troops >= from_territory["troops"]:
        raise HTTPException(status_code=400, detail="Must leave at least 1 troop on the territory")
    
    # Move troops
    from_territory["troops"] -= data.troops
    to_territory["troops"] += data.troops
    
    await db.game_states.update_one(
        {"id": game_id},
        {"$set": {
            "territories": state["territories"],
            "troops_moved": True
        }}
    )
    
    return {
        "message": "Troops moved",
        "from": {"name": from_territory["name"], "troops": from_territory["troops"]},
        "to": {"name": to_territory["name"], "troops": to_territory["troops"]}
    }

@api_router.post("/games/{game_id}/end-turn")
async def end_turn(game_id: str, user: dict = Depends(get_current_user)):
    state = await db.game_states.find_one({"id": game_id}, {"_id": 0})
    if not state:
        raise HTTPException(status_code=404, detail="Game not found")
    
    current_player = state["players"][state["current_turn"]]
    if current_player["id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Not your turn")
    
    # Move to next player
    state["players"][state["current_turn"]]["is_turn"] = False
    
    next_turn = (state["current_turn"] + 1) % len(state["players"])
    # Skip eliminated players
    while len(state["players"][next_turn]["territories"]) == 0:
        next_turn = (next_turn + 1) % len(state["players"])
    
    state["current_turn"] = next_turn
    state["players"][next_turn]["is_turn"] = True
    
    await db.game_states.update_one(
        {"id": game_id},
        {"$set": {
            "current_turn": state["current_turn"],
            "players": state["players"],
            "territories": state["territories"],
            "bonus_answered": False,
            "bonus_question": None,
            "pending_bonus_troop": False,
            "troops_moved": False
        }}
    )
    
    await manager.broadcast_to_game(game_id, {
        "type": "turn_changed",
        "current_turn": state["current_turn"],
        "current_player": state["players"][next_turn],
        "state": state
    })
    
    return {"message": "Turn ended", "state": state}

# ==================== QUESTIONS ROUTES ====================

@api_router.get("/questions/random")
async def get_random_question(difficulty: str = "generale"):
    question = await db.questions.aggregate([
        {"$match": {"difficulty": difficulty}},
        {"$sample": {"size": 1}}
    ]).to_list(1)
    
    if not question:
        raise HTTPException(status_code=404, detail="No questions found")
    
    q = question[0]
    del q["_id"]
    return q

@api_router.post("/questions/propose", response_model=QuestionProposalResponse)
async def propose_question(data: QuestionProposal, user: dict = Depends(get_current_user)):
    """Propose a new question for the community"""
    if len(data.options) != 4:
        raise HTTPException(status_code=400, detail="Must have exactly 4 options")
    
    if data.correct_answer < 0 or data.correct_answer > 3:
        raise HTTPException(status_code=400, detail="Correct answer must be 0-3")
    
    if data.difficulty not in ["generale", "elementari"]:
        raise HTTPException(status_code=400, detail="Difficulty must be 'generale' or 'elementari'")
    
    valid_categories = ["Storia", "Geografia", "Scienza", "Arte", "Sport"]
    if data.category not in valid_categories:
        raise HTTPException(status_code=400, detail=f"Category must be one of: {', '.join(valid_categories)}")
    
    proposal_id = str(uuid.uuid4())
    proposal_doc = {
        "id": proposal_id,
        "category": data.category,
        "question": data.question,
        "options": data.options,
        "correct_answer": data.correct_answer,
        "difficulty": data.difficulty,
        "status": "pending",
        "proposed_by": user["id"],
        "proposed_by_username": user["username"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.question_proposals.insert_one(proposal_doc)
    
    return QuestionProposalResponse(**proposal_doc)

@api_router.get("/questions/proposals", response_model=List[QuestionProposalResponse])
async def list_proposals(status: str = "pending"):
    """List question proposals"""
    proposals = await db.question_proposals.find(
        {"status": status}, 
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    return proposals

@api_router.get("/questions/my-proposals", response_model=List[QuestionProposalResponse])
async def my_proposals(user: dict = Depends(get_current_user)):
    """Get current user's proposals"""
    proposals = await db.question_proposals.find(
        {"proposed_by": user["id"]}, 
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    return proposals

@api_router.post("/questions/proposals/{proposal_id}/approve")
async def approve_proposal(proposal_id: str, user: dict = Depends(get_current_user)):
    """Approve a question proposal and add it to the game"""
    proposal = await db.question_proposals.find_one({"id": proposal_id}, {"_id": 0})
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    
    if proposal["status"] != "pending":
        raise HTTPException(status_code=400, detail="Proposal already processed")
    
    # Add to questions collection
    question_doc = {
        "id": str(uuid.uuid4()),
        "category": proposal["category"],
        "question": proposal["question"],
        "options": proposal["options"],
        "correct_answer": proposal["correct_answer"],
        "difficulty": proposal["difficulty"],
        "contributed_by": proposal["proposed_by_username"]
    }
    await db.questions.insert_one(question_doc)
    
    # Update proposal status
    await db.question_proposals.update_one(
        {"id": proposal_id},
        {"$set": {"status": "approved"}}
    )
    
    return {"message": "Question approved and added to the game"}

@api_router.post("/questions/proposals/{proposal_id}/reject")
async def reject_proposal(proposal_id: str, user: dict = Depends(get_current_user)):
    """Reject a question proposal"""
    proposal = await db.question_proposals.find_one({"id": proposal_id}, {"_id": 0})
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")
    
    if proposal["status"] != "pending":
        raise HTTPException(status_code=400, detail="Proposal already processed")
    
    await db.question_proposals.update_one(
        {"id": proposal_id},
        {"$set": {"status": "rejected"}}
    )
    
    return {"message": "Question rejected"}

@api_router.get("/questions/stats")
async def question_stats():
    """Get statistics about questions"""
    total = await db.questions.count_documents({})
    generale = await db.questions.count_documents({"difficulty": "generale"})
    elementari = await db.questions.count_documents({"difficulty": "elementari"})
    pending_proposals = await db.question_proposals.count_documents({"status": "pending"})
    
    return {
        "total_questions": total,
        "generale": generale,
        "elementari": elementari,
        "pending_proposals": pending_proposals
    }

# ==================== WEBSOCKET ====================

@app.websocket("/ws/{game_id}/{token}")
async def websocket_endpoint(websocket: WebSocket, game_id: str, token: str):
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload["user_id"]
    except:
        await websocket.close(code=4001)
        return
    
    await manager.connect(websocket, game_id, user_id)
    
    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            
            if message["type"] == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        manager.disconnect(game_id, user_id)
        await manager.broadcast_to_game(game_id, {
            "type": "player_disconnected",
            "user_id": user_id
        })

# ==================== MAIN ====================

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_event():
    await seed_questions()

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
