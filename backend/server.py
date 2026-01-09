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

app = FastAPI(title="Imperium Trivia API")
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

def generate_territories(num_players: int) -> List[Dict]:
    """Generate fantasy Roman territories based on player count"""
    base_territories = [
        {"id": "roma", "name": "Roma Aeterna", "x": 50, "y": 50},
        {"id": "carthago", "name": "Carthago Nova", "x": 30, "y": 70},
        {"id": "alexandria", "name": "Alexandria", "x": 70, "y": 80},
        {"id": "byzantium", "name": "Byzantium", "x": 80, "y": 40},
        {"id": "hispania", "name": "Hispania", "x": 15, "y": 50},
        {"id": "gallia", "name": "Gallia", "x": 35, "y": 30},
        {"id": "britannia", "name": "Britannia", "x": 25, "y": 15},
        {"id": "germania", "name": "Germania", "x": 55, "y": 20},
    ]
    
    extra_territories = [
        {"id": "aegyptus", "name": "Aegyptus", "x": 75, "y": 90},
        {"id": "syria", "name": "Syria", "x": 90, "y": 60},
        {"id": "dacia", "name": "Dacia", "x": 70, "y": 25},
        {"id": "arabia", "name": "Arabia Felix", "x": 85, "y": 75},
        {"id": "numidia", "name": "Numidia", "x": 45, "y": 85},
        {"id": "thracia", "name": "Thracia", "x": 75, "y": 35},
        {"id": "pannonia", "name": "Pannonia", "x": 60, "y": 30},
        {"id": "lusitania", "name": "Lusitania", "x": 10, "y": 60},
        {"id": "sardinia", "name": "Sardinia", "x": 42, "y": 55},
        {"id": "sicilia", "name": "Sicilia", "x": 52, "y": 65},
        {"id": "creta", "name": "Creta", "x": 68, "y": 65},
        {"id": "cyprus", "name": "Cyprus", "x": 82, "y": 55},
    ]
    
    # Scale territories based on players
    territories_per_player = 3
    total_territories = num_players * territories_per_player
    
    all_territories = base_territories + extra_territories
    selected = all_territories[:min(total_territories, len(all_territories))]
    
    return [
        {
            "id": t["id"],
            "name": t["name"],
            "owner_id": None,
            "troops": 1,
            "x": t["x"],
            "y": t["y"]
        }
        for t in selected
    ]

# ==================== QUESTIONS DATABASE ====================

QUESTIONS_GENERALE = [
    {"category": "Storia", "question": "Chi fu il primo imperatore romano?", "options": ["Giulio Cesare", "Augusto", "Nerone", "Tiberio"], "correct_answer": 1},
    {"category": "Storia", "question": "In che anno cadde l'Impero Romano d'Occidente?", "options": ["395 d.C.", "410 d.C.", "476 d.C.", "500 d.C."], "correct_answer": 2},
    {"category": "Storia", "question": "Chi attraversò il Rubicone?", "options": ["Pompeo", "Giulio Cesare", "Marco Antonio", "Ottaviano"], "correct_answer": 1},
    {"category": "Geografia", "question": "Qual è la capitale dell'Australia?", "options": ["Sydney", "Melbourne", "Canberra", "Perth"], "correct_answer": 2},
    {"category": "Geografia", "question": "Qual è il fiume più lungo del mondo?", "options": ["Nilo", "Amazonia", "Yangtze", "Mississippi"], "correct_answer": 1},
    {"category": "Geografia", "question": "In quale continente si trova l'Egitto?", "options": ["Asia", "Europa", "Africa", "Oceania"], "correct_answer": 2},
    {"category": "Scienza", "question": "Qual è il simbolo chimico dell'oro?", "options": ["Ag", "Au", "Fe", "Cu"], "correct_answer": 1},
    {"category": "Scienza", "question": "Quanti pianeti ci sono nel sistema solare?", "options": ["7", "8", "9", "10"], "correct_answer": 1},
    {"category": "Scienza", "question": "Chi formulò la teoria della relatività?", "options": ["Newton", "Einstein", "Galileo", "Hawking"], "correct_answer": 1},
    {"category": "Arte", "question": "Chi dipinse la Gioconda?", "options": ["Michelangelo", "Raffaello", "Leonardo da Vinci", "Botticelli"], "correct_answer": 2},
    {"category": "Arte", "question": "In quale città si trova il Colosseo?", "options": ["Atene", "Roma", "Napoli", "Firenze"], "correct_answer": 1},
    {"category": "Arte", "question": "Chi scolpì il David?", "options": ["Bernini", "Donatello", "Michelangelo", "Canova"], "correct_answer": 2},
    {"category": "Sport", "question": "Quanti giocatori ci sono in una squadra di calcio?", "options": ["9", "10", "11", "12"], "correct_answer": 2},
    {"category": "Sport", "question": "In quale sport si usa il termine 'ace'?", "options": ["Calcio", "Tennis", "Basket", "Golf"], "correct_answer": 1},
    {"category": "Sport", "question": "Ogni quanti anni si svolgono le Olimpiadi?", "options": ["2", "3", "4", "5"], "correct_answer": 2},
]

QUESTIONS_ELEMENTARI = [
    {"category": "Storia", "question": "Chi costruì le piramidi?", "options": ["I Romani", "I Greci", "Gli Egizi", "I Persiani"], "correct_answer": 2},
    {"category": "Storia", "question": "Come si chiamava il cavallo di legno usato dai Greci?", "options": ["Cavallo di Roma", "Cavallo di Troia", "Cavallo di Atene", "Cavallo di Sparta"], "correct_answer": 1},
    {"category": "Storia", "question": "Chi scoprì l'America?", "options": ["Marco Polo", "Cristoforo Colombo", "Amerigo Vespucci", "Magellano"], "correct_answer": 1},
    {"category": "Geografia", "question": "Qual è la forma del nostro pianeta?", "options": ["Quadrata", "Piatta", "Sferica", "Triangolare"], "correct_answer": 2},
    {"category": "Geografia", "question": "Come si chiama il mare vicino all'Italia?", "options": ["Mar Rosso", "Mar Mediterraneo", "Mar Nero", "Mar Baltico"], "correct_answer": 1},
    {"category": "Geografia", "question": "Quanti continenti ci sono?", "options": ["4", "5", "6", "7"], "correct_answer": 3},
    {"category": "Scienza", "question": "Cosa ci dà luce durante il giorno?", "options": ["La Luna", "Le stelle", "Il Sole", "Le nuvole"], "correct_answer": 2},
    {"category": "Scienza", "question": "Quante zampe ha un ragno?", "options": ["4", "6", "8", "10"], "correct_answer": 2},
    {"category": "Scienza", "question": "L'acqua è fatta di...", "options": ["Solo ossigeno", "Solo idrogeno", "Idrogeno e ossigeno", "Aria"], "correct_answer": 2},
    {"category": "Arte", "question": "Di che colore è il cielo quando è sereno?", "options": ["Verde", "Rosso", "Blu", "Giallo"], "correct_answer": 2},
    {"category": "Arte", "question": "Cosa usiamo per colorare?", "options": ["Forbici", "Colla", "Matite colorate", "Righello"], "correct_answer": 2},
    {"category": "Arte", "question": "Mescolando rosso e giallo otteniamo...", "options": ["Verde", "Arancione", "Viola", "Marrone"], "correct_answer": 1},
    {"category": "Sport", "question": "Con quale parte del corpo si calcia la palla?", "options": ["Mani", "Testa", "Piedi", "Gomiti"], "correct_answer": 2},
    {"category": "Sport", "question": "Quante squadre giocano in una partita di calcio?", "options": ["1", "2", "3", "4"], "correct_answer": 1},
    {"category": "Sport", "question": "Cosa si usa per nuotare?", "options": ["Braccia e gambe", "Solo braccia", "Solo gambe", "La testa"], "correct_answer": 0},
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
        territory["troops"] = random.randint(1, 3)
    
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
            return {"status": game["status"], "players": game["players"], "id": game_id}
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
    
    result = {
        "correct": is_correct,
        "correct_answer": question["correct_answer"],
        "attacker_wins": not is_correct
    }
    
    # Update territories based on result
    if not is_correct:
        # Attacker wins - conquer territory
        attacker_territory = next(t for t in state["territories"] if t["id"] == battle["attacker_territory"])
        defender_territory = next(t for t in state["territories"] if t["id"] == battle["defender_territory"])
        
        # Transfer troops
        troops_to_move = attacker_territory["troops"] - 1
        defender_territory["owner_id"] = battle["attacker_id"]
        defender_territory["troops"] = troops_to_move
        attacker_territory["troops"] = 1
        
        # Update player territories
        for player in state["players"]:
            player["territories"] = [t["id"] for t in state["territories"] if t["owner_id"] == player["id"]]
        
        # Check for winner
        for player in state["players"]:
            if len(player["territories"]) == len(state["territories"]):
                state["winner_id"] = player["id"]
                state["status"] = "finished"
                # Update user stats
                await db.users.update_one({"id": player["id"]}, {"$inc": {"wins": 1}})
                break
        
        # Check for eliminated players
        for player in state["players"]:
            if len(player["territories"]) == 0:
                player["is_connected"] = False
    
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
    
    # Add reinforcement troop to a random territory
    current_player_territories = [t for t in state["territories"] if t["owner_id"] == state["players"][next_turn]["id"]]
    if current_player_territories:
        random.choice(current_player_territories)["troops"] += 1
    
    await db.game_states.update_one(
        {"id": game_id},
        {"$set": {
            "current_turn": state["current_turn"],
            "players": state["players"],
            "territories": state["territories"]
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
