import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/App";
import { toast } from "sonner";
import { 
  Crown, Swords, Shield, Users, LogOut, 
  Trophy, Clock, ArrowRight, CheckCircle, XCircle, Gift
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle 
} from "@/components/ui/dialog";
import GameMap from "@/components/GameMap";
import BattleModal from "@/components/BattleModal";
import BonusQuestionModal from "@/components/BonusQuestionModal";
import MoveTroopsModal from "@/components/MoveTroopsModal";

const API_URL = process.env.REACT_APP_BACKEND_URL;
const WS_URL = process.env.REACT_APP_BACKEND_URL?.replace('https://', 'wss://').replace('http://', 'ws://');

const GamePage = () => {
  const { gameId } = useParams();
  const navigate = useNavigate();
  const { user, token } = useAuth();
  
  const [gameState, setGameState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedTerritory, setSelectedTerritory] = useState(null);
  const [battleModal, setBattleModal] = useState(null);
  const [battleResult, setBattleResult] = useState(null);
  const [isMyTurn, setIsMyTurn] = useState(false);
  const [bonusQuestion, setBonusQuestion] = useState(null);
  const [bonusResult, setBonusResult] = useState(null);
  const [pendingBonusTroop, setPendingBonusTroop] = useState(false);
  const [turnStarted, setTurnStarted] = useState(false);
  const [showMoveTroops, setShowMoveTroops] = useState(false);
  const wsRef = useRef(null);

  // Fetch game state
  const fetchGameState = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/api/games/${gameId}/state`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      setGameState(data);
      
      // Check for active battle
      if (data.current_battle && !battleModal) {
        setBattleModal(data.current_battle);
      } else if (!data.current_battle && battleModal) {
        // Battle ended, clear modal after showing result
        setTimeout(() => {
          setBattleModal(null);
          setBattleResult(null);
        }, 100);
      }
      
      if (data.players) {
        const currentPlayer = data.players[data.current_turn];
        setIsMyTurn(currentPlayer?.id === user?.id);
      }
    } catch (error) {
      console.error("Failed to fetch game state:", error);
    } finally {
      setLoading(false);
    }
  }, [gameId, token, user?.id, battleModal]);

  // Auto-refresh game state every 2 seconds
  useEffect(() => {
    if (gameState?.status !== "playing") return;
    
    const interval = setInterval(() => {
      fetchGameState();
    }, 2000);
    
    return () => clearInterval(interval);
  }, [fetchGameState, gameState?.status]);

  // WebSocket connection
  useEffect(() => {
    if (!token || !gameId) return;

    const ws = new WebSocket(`${WS_URL}/ws/${gameId}/${token}`);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log("WebSocket connected");
    };

    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      console.log("WS Message:", message);

      switch (message.type) {
        case "player_joined":
          toast.info(`${message.player.username} si è unito alla partita`);
          fetchGameState();
          break;
        case "game_started":
          toast.success("La partita è iniziata!");
          setGameState(message.state);
          break;
        case "battle_started":
          setBattleModal(message.battle);
          break;
        case "battle_result":
          setBattleResult(message.result);
          setGameState(message.state);
          setTimeout(() => {
            setBattleModal(null);
            setBattleResult(null);
          }, 3000);
          break;
        case "turn_changed":
          setGameState(message.state);
          if (message.current_player.id === user?.id) {
            toast.info("È il tuo turno!");
          }
          break;
        case "player_disconnected":
          toast.warning("Un giocatore si è disconnesso");
          fetchGameState();
          break;
        default:
          break;
      }
    };

    ws.onerror = (error) => {
      console.error("WebSocket error:", error);
    };

    ws.onclose = () => {
      console.log("WebSocket disconnected");
    };

    return () => {
      ws.close();
    };
  }, [token, gameId, user?.id, fetchGameState]);

  // Initial fetch
  useEffect(() => {
    fetchGameState();
  }, [fetchGameState]);

  // Update isMyTurn when game state changes
  useEffect(() => {
    if (gameState?.players && gameState.current_turn !== undefined) {
      const currentPlayer = gameState.players[gameState.current_turn];
      setIsMyTurn(currentPlayer?.id === user?.id);
    }
  }, [gameState, user?.id]);

  // Start game
  const handleStartGame = async () => {
    try {
      const response = await fetch(`${API_URL}/api/games/${gameId}/start`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (!response.ok) {
        const data = await response.json();
        toast.error(data.detail || "Impossibile avviare la partita");
      }
    } catch (error) {
      toast.error("Errore di connessione");
    }
  };

  // Handle territory click
  const handleTerritoryClick = (territory) => {
    if (gameState?.status !== "playing") {
      toast.warning("La partita non è ancora iniziata");
      return;
    }
    
    if (!isMyTurn) {
      toast.warning("Non è il tuo turno! Aspetta che l'altro giocatore finisca.");
      return;
    }

    if (!selectedTerritory) {
      // Select attacking territory (must be owned by player)
      if (territory.owner_id === user?.id && territory.troops >= 2) {
        setSelectedTerritory(territory);
        toast.info(`${territory.name} selezionato. Scegli un territorio nemico adiacente da attaccare.`);
      } else if (territory.owner_id === user?.id) {
        toast.warning("Serve almeno 2 truppe per attaccare");
      } else {
        toast.warning("Seleziona prima un tuo territorio per attaccare");
      }
    } else {
      // Select defending territory
      if (territory.owner_id !== user?.id) {
        // Check adjacency
        const isAdjacent = selectedTerritory.adjacent?.includes(territory.id);
        if (!isAdjacent) {
          toast.error(`${territory.name} non è adiacente a ${selectedTerritory.name}!`);
          return;
        }
        handleAttack(selectedTerritory.id, territory.id);
        setSelectedTerritory(null);
      } else {
        // Deselect or select new attacking territory
        if (territory.id === selectedTerritory.id) {
          setSelectedTerritory(null);
          toast.info("Selezione annullata");
        } else if (territory.troops >= 2) {
          setSelectedTerritory(territory);
          toast.info(`${territory.name} selezionato. Scegli un territorio nemico adiacente.`);
        }
      }
    }
  };

  // Handle attack
  const handleAttack = async (attackerId, defenderId) => {
    try {
      const response = await fetch(`${API_URL}/api/games/${gameId}/attack`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          game_id: gameId,
          attacker_territory: attackerId,
          defender_territory: defenderId
        })
      });

      if (!response.ok) {
        const data = await response.json();
        toast.error(data.detail || "Attacco fallito");
      } else {
        const data = await response.json();
        // Show battle modal with question
        if (data.question) {
          const battle = {
            attacker_id: user?.id,
            defender_id: gameState?.territories?.find(t => t.id === defenderId)?.owner_id,
            attacker_territory: attackerId,
            defender_territory: defenderId,
            question: data.question
          };
          setBattleModal(battle);
          toast.success("Attacco iniziato! In attesa della risposta del difensore...");
        }
        // Refresh state
        fetchGameState();
      }
    } catch (error) {
      toast.error("Errore di connessione");
    }
  };

  // Handle answer
  const handleAnswer = async (answer) => {
    const currentBattle = battleModal || gameState?.current_battle;
    if (!currentBattle?.question?.id) {
      toast.error("Errore: domanda non trovata");
      return;
    }
    
    try {
      const response = await fetch(`${API_URL}/api/games/${gameId}/answer`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          game_id: gameId,
          question_id: currentBattle.question.id,
          answer
        })
      });

      if (!response.ok) {
        const data = await response.json();
        toast.error(data.detail || "Errore nell'invio della risposta");
      } else {
        const data = await response.json();
        // Show result
        setBattleResult(data.result);
        
        // Update game state
        if (data.state) {
          setGameState(data.state);
        }
        
        // Close modal after 4 seconds
        setTimeout(() => {
          setBattleModal(null);
          setBattleResult(null);
          fetchGameState();
        }, 4000);
      }
    } catch (error) {
      toast.error("Errore di connessione");
    }
  };

  // End turn
  const handleEndTurn = async () => {
    try {
      const response = await fetch(`${API_URL}/api/games/${gameId}/end-turn`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!response.ok) {
        const data = await response.json();
        toast.error(data.detail || "Errore nel terminare il turno");
      } else {
        // Reset turn state for next player
        setTurnStarted(false);
        setBonusQuestion(null);
        setBonusResult(null);
        setPendingBonusTroop(false);
        fetchGameState();
      }
    } catch (error) {
      toast.error("Errore di connessione");
    }
  };

  // Fetch bonus question at start of turn
  const fetchBonusQuestion = async () => {
    try {
      const response = await fetch(`${API_URL}/api/games/${gameId}/bonus-question`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.ok) {
        const data = await response.json();
        setBonusQuestion(data.question);
        setTurnStarted(true);
      } else {
        // Bonus question already answered or error
        setTurnStarted(true);
      }
    } catch (error) {
      console.error("Error fetching bonus question:", error);
      setTurnStarted(true);
    }
  };

  // Answer bonus question
  const handleBonusAnswer = async (answer) => {
    try {
      const response = await fetch(`${API_URL}/api/games/${gameId}/bonus-answer`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          game_id: gameId,
          question_id: bonusQuestion?.id,
          answer
        })
      });

      if (response.ok) {
        const data = await response.json();
        setBonusResult(data);
        
        if (data.earned_troop) {
          setPendingBonusTroop(true);
          toast.success("Risposta corretta! Scegli dove posizionare la truppa bonus.");
        } else {
          // Wrong answer - close modal after delay
          setTimeout(() => {
            setBonusQuestion(null);
            setBonusResult(null);
          }, 2500);
        }
      }
    } catch (error) {
      toast.error("Errore di connessione");
    }
  };

  // Place bonus troop
  const handlePlaceBonusTroop = async (territoryId) => {
    try {
      const response = await fetch(`${API_URL}/api/games/${gameId}/place-bonus-troop`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ territory_id: territoryId })
      });

      if (response.ok) {
        const data = await response.json();
        toast.success(`Truppa posizionata su ${data.territory}! (${data.new_troops} truppe)`);
        setBonusQuestion(null);
        setBonusResult(null);
        setPendingBonusTroop(false);
        fetchGameState();
      } else {
        const data = await response.json();
        toast.error(data.detail || "Errore nel posizionamento");
      }
    } catch (error) {
      toast.error("Errore di connessione");
    }
  };

  // Show bonus question when it's my turn and turn hasn't started
  useEffect(() => {
    if (isMyTurn && gameState?.status === "playing" && !turnStarted && !gameState?.bonus_answered) {
      fetchBonusQuestion();
    }
  }, [isMyTurn, gameState?.status, turnStarted, gameState?.bonus_answered]);

  // Move troops
  const handleMoveTroops = async (fromId, toId, troops) => {
    try {
      const response = await fetch(`${API_URL}/api/games/${gameId}/move-troops`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          from_territory: fromId,
          to_territory: toId,
          troops: troops
        })
      });

      if (response.ok) {
        const data = await response.json();
        toast.success(`Truppe spostate da ${data.from.name} a ${data.to.name}!`);
        setShowMoveTroops(false);
        fetchGameState();
      } else {
        const data = await response.json();
        toast.error(data.detail || "Errore nello spostamento");
      }
    } catch (error) {
      toast.error("Errore di connessione");
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-[#0F0F10] flex items-center justify-center">
        <div className="spinner"></div>
      </div>
    );
  }

  // Waiting room
  if (gameState?.status === "waiting") {
    const isUserHost = gameState.host_id === user?.id;
    console.log("Debug WaitingRoom:", { host_id: gameState.host_id, user_id: user?.id, isHost: isUserHost });
    return (
      <WaitingRoom
        gameState={gameState}
        isHost={isUserHost}
        onStart={handleStartGame}
        onLeave={() => navigate("/lobby")}
        currentUserId={user?.id}
      />
    );
  }

  // Victory screen
  if (gameState?.status === "finished") {
    const winner = gameState.players?.find(p => p.id === gameState.winner_id);
    const isWinner = winner?.id === user?.id;

    return (
      <VictoryScreen
        winner={winner}
        isWinner={isWinner}
        onLeave={() => navigate("/lobby")}
      />
    );
  }

  // Get current player info
  const currentPlayer = gameState?.players?.[gameState.current_turn];
  const myPlayer = gameState?.players?.find(p => p.id === user?.id);
  
  // Check for battle from state OR from websocket
  const activeBattle = battleModal || gameState?.current_battle;
  const amDefender = activeBattle?.defender_id === user?.id;

  return (
    <div className="min-h-screen bg-[#0F0F10] flex flex-col">
      {/* Header HUD */}
      <header className="hud-panel px-6 py-3 flex justify-between items-center">
        <div className="flex items-center gap-4">
          <Crown className="w-6 h-6 text-[#D4AF37]" />
          <span className="font-cinzel text-[#D4AF37]">{gameState?.name}</span>
        </div>

        <div className="flex items-center gap-6">
          {currentPlayer && (
            <div className={`flex items-center gap-2 ${isMyTurn ? 'turn-indicator' : ''}`}>
              <Clock className="w-4 h-4 text-[#A0A0A0]" />
              <span className="text-[#A0A0A0]">
                Turno di: <span style={{ color: currentPlayer.color }}>{currentPlayer.username}</span>
              </span>
            </div>
          )}
          
          <button
            onClick={() => navigate("/lobby")}
            className="text-[#A0A0A0] hover:text-[#D4AF37] transition-colors"
            data-testid="leave-game-btn"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Game Area */}
      <main className="flex-1 flex overflow-hidden">
        {/* Map */}
        <div className="flex-1 relative h-full">
          <GameMap
            territories={gameState?.territories || []}
            players={gameState?.players || []}
            selectedTerritory={selectedTerritory}
            onTerritoryClick={handleTerritoryClick}
            currentPlayerId={user?.id}
          />
        </div>

        {/* Side Panel */}
        <aside className="w-80 hud-panel border-l border-[#2A2A2A] p-4 flex flex-col gap-4">
          {/* My Info */}
          <div className="card-roman p-4">
            <h3 className="font-cinzel text-[#D4AF37] mb-3">Il Tuo Impero</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#A0A0A0]">Territori:</span>
                <span className="text-[#F2F2F2]">{myPlayer?.territories?.length || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A0A0A0]">Truppe totali:</span>
                <span className="text-[#F2F2F2]">
                  {gameState?.territories
                    ?.filter(t => t.owner_id === user?.id)
                    .reduce((sum, t) => sum + t.troops, 0) || 0}
                </span>
              </div>
            </div>
          </div>

          {/* Players */}
          <div className="card-roman p-4 flex-1">
            <h3 className="font-cinzel text-[#D4AF37] mb-3">Giocatori</h3>
            <div className="space-y-3">
              {gameState?.players?.map((player, index) => (
                <div 
                  key={player.id}
                  className={`flex items-center justify-between p-2 rounded-sm ${
                    gameState.current_turn === index ? 'bg-[#2A2A2A]' : ''
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div 
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: player.color }}
                    />
                    <span className="text-[#F2F2F2]">{player.username}</span>
                    {player.id === user?.id && (
                      <span className="text-xs text-[#D4AF37]">(tu)</span>
                    )}
                  </div>
                  <span className="text-[#A0A0A0] text-sm">
                    {player.territories?.length || 0}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          {isMyTurn && (
            <div className="space-y-2">
              <p className="text-sm text-[#A0A0A0] text-center">
                {selectedTerritory 
                  ? "Seleziona un territorio nemico da attaccare" 
                  : "Seleziona un tuo territorio per attaccare"}
              </p>
              
              {/* Move Troops Button */}
              {!gameState?.troops_moved && (
                <Button
                  onClick={() => setShowMoveTroops(true)}
                  className="btn-gold w-full"
                  data-testid="move-troops-btn"
                >
                  <Users className="w-4 h-4 mr-2" />
                  Sposta Truppe
                </Button>
              )}
              {gameState?.troops_moved && (
                <p className="text-xs text-[#666] text-center">
                  ✓ Truppe già spostate questo turno
                </p>
              )}
              
              <Button
                onClick={handleEndTurn}
                className="btn-imperial w-full"
                data-testid="end-turn-btn"
              >
                Termina Turno
              </Button>
            </div>
          )}
        </aside>
      </main>

      {/* Battle Modal */}
      <BattleModal
        isOpen={!!activeBattle}
        battle={activeBattle}
        result={battleResult}
        isDefender={amDefender}
        onAnswer={handleAnswer}
        players={gameState?.players || []}
        territories={gameState?.territories || []}
      />

      {/* Bonus Question Modal */}
      <BonusQuestionModal
        isOpen={!!bonusQuestion && isMyTurn}
        question={bonusQuestion}
        onAnswer={handleBonusAnswer}
        result={bonusResult}
        territories={gameState?.territories?.filter(t => t.owner_id === user?.id) || []}
        onPlaceTroop={handlePlaceBonusTroop}
        pendingTroop={pendingBonusTroop}
      />

      {/* Move Troops Modal */}
      <MoveTroopsModal
        isOpen={showMoveTroops}
        onClose={() => setShowMoveTroops(false)}
        territories={gameState?.territories?.filter(t => t.owner_id === user?.id) || []}
        onMoveTroops={handleMoveTroops}
      />
    </div>
  );
};

// Waiting Room Component
const WaitingRoom = ({ gameState, isHost, onStart, onLeave, currentUserId }) => (
  <div className="min-h-screen hero-bg flex items-center justify-center">
    <div className="card-roman p-8 max-w-md w-full animate-scale-in">
      <div className="text-center mb-6">
        <Crown className="w-12 h-12 text-[#D4AF37] mx-auto mb-4" />
        <h1 className="font-cinzel text-2xl text-[#F2F2F2]">{gameState.name}</h1>
        <p className="text-[#A0A0A0] mt-2">In attesa di giocatori...</p>
      </div>

      <div className="space-y-3 mb-6">
        {gameState.players?.map((player, index) => (
          <div 
            key={player.id || index}
            className="flex items-center gap-3 p-3 bg-[#2A2A2A] rounded-sm"
          >
            <div 
              className="w-4 h-4 rounded-full"
              style={{ backgroundColor: player.color }}
            />
            <span className="text-[#F2F2F2]">{player.username}</span>
            {player.id === currentUserId && (
              <span className="text-xs text-[#D4AF37] ml-1">(tu)</span>
            )}
            {player.id === gameState.host_id && (
              <Crown className="w-4 h-4 text-[#D4AF37] ml-auto" />
            )}
          </div>
        ))}
      </div>

      <div className="flex gap-3">
        <Button onClick={onLeave} className="btn-gold flex-1" data-testid="leave-waiting-btn">
          Esci
        </Button>
        {isHost && (
          <Button
            onClick={onStart}
            className="btn-imperial flex-1"
            disabled={gameState.players?.length < 2}
            data-testid="start-game-btn"
          >
            <Swords className="w-4 h-4 mr-2" />
            Inizia
          </Button>
        )}
      </div>
    </div>
  </div>
);

// Victory Screen Component
const VictoryScreen = ({ winner, isWinner, onLeave }) => (
  <div className="min-h-screen hero-bg flex items-center justify-center">
    <div className="card-roman p-12 max-w-lg w-full text-center animate-scale-in">
      <Trophy className={`w-24 h-24 mx-auto mb-6 ${isWinner ? 'text-[#D4AF37]' : 'text-[#A0A0A0]'}`} />
      
      <h1 className={`font-cinzel text-4xl mb-4 ${isWinner ? 'victory-banner' : 'text-[#F2F2F2]'}`}>
        {isWinner ? "VICTORIA!" : "SCONFITTA"}
      </h1>
      
      <p className="text-xl text-[#A0A0A0] mb-8">
        {isWinner 
          ? "Hai conquistato l'Impero!" 
          : `${winner?.username} ha conquistato l'Impero`}
      </p>

      <Button onClick={onLeave} className="btn-imperial" data-testid="back-to-lobby-btn">
        Torna alla Lobby
      </Button>
    </div>
  </div>
);

export default GamePage;
