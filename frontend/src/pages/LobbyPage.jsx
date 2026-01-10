import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/App";
import { toast } from "sonner";
import { 
  Crown, LogOut, Plus, Users, Swords, Scroll, 
  RefreshCw, Shield, Trophy, GraduationCap, HelpCircle 
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

const API_URL = process.env.REACT_APP_BACKEND_URL;

const LobbyPage = () => {
  const navigate = useNavigate();
  const { user, token, logout } = useAuth();
  const [games, setGames] = useState([]);
  const [myGames, setMyGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  // Create game form
  const [gameName, setGameName] = useState("");
  const [maxPlayers, setMaxPlayers] = useState("4");
  const [questionMode, setQuestionMode] = useState("generale");
  const [isPrivate, setIsPrivate] = useState(false);

  const fetchGames = async () => {
    try {
      const [gamesRes, myGamesRes] = await Promise.all([
        fetch(`${API_URL}/api/games`),
        fetch(`${API_URL}/api/games/my-games`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);
      
      if (gamesRes.ok) {
        const gamesData = await gamesRes.json();
        setGames(gamesData);
      }
      if (myGamesRes.ok) {
        const myGamesData = await myGamesRes.json();
        setMyGames(myGamesData);
      }
    } catch (error) {
      console.error("Failed to fetch games:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGames();
    const interval = setInterval(fetchGames, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleCreateGame = async (e) => {
    e.preventDefault();
    
    try {
      const response = await fetch(`${API_URL}/api/games`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          name: gameName,
          max_players: parseInt(maxPlayers),
          question_mode: questionMode,
          is_private: isPrivate
        })
      });

      const data = await response.json();

      if (response.ok) {
        toast.success("Partita creata! In attesa di altri giocatori...");
        setCreateDialogOpen(false);
        navigate(`/game/${data.id}`);
      } else {
        toast.error(data.detail || "Errore nella creazione della partita");
      }
    } catch (error) {
      toast.error("Errore di connessione");
    }
  };

  const handleJoinGame = async (gameId) => {
    try {
      const response = await fetch(`${API_URL}/api/games/${gameId}/join`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok) {
        toast.success("Ti sei unito alla partita!");
        navigate(`/game/${gameId}`);
      } else {
        toast.error(data.detail || "Impossibile unirsi alla partita");
      }
    } catch (error) {
      toast.error("Errore di connessione");
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-[#0F0F10] relative">
      {/* Header */}
      <header className="border-b border-[#2A2A2A] bg-[#1A1A1A]/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <Crown className="w-8 h-8 text-[#D4AF37]" />
            <span className="font-cinzel text-xl text-[#D4AF37]">Status Trivia</span>
          </div>
          
          <div className="flex items-center gap-6">
            <button
              onClick={() => navigate("/proposals")}
              className="flex items-center gap-2 text-[#A0A0A0] hover:text-[#D4AF37] transition-colors"
              data-testid="proposals-link"
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Proponi Domande</span>
            </button>
            <div className="flex items-center gap-2 text-[#A0A0A0]">
              <Trophy className="w-4 h-4 text-[#D4AF37]" />
              <span>{user?.wins || 0} vittorie</span>
            </div>
            <div className="text-[#F2F2F2] font-cinzel">{user?.username}</div>
            <button
              onClick={handleLogout}
              className="text-[#A0A0A0] hover:text-[#D4AF37] transition-colors"
              data-testid="logout-btn"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Actions */}
        <div className="flex justify-between items-center mb-8">
          <h1 className="font-cinzel text-3xl text-[#F2F2F2]">
            Sala d'Attesa
          </h1>
          
          <div className="flex gap-4">
            <Button
              onClick={fetchGames}
              className="btn-gold flex items-center gap-2"
              data-testid="refresh-games-btn"
            >
              <RefreshCw className="w-4 h-4" />
              Aggiorna
            </Button>
            
            <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button className="btn-imperial flex items-center gap-2" data-testid="create-game-btn">
                  <Plus className="w-4 h-4" />
                  Crea Partita
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-[#1A1A1A] border border-[#D4AF37]/30 text-[#F2F2F2]">
                <DialogHeader>
                  <DialogTitle className="font-cinzel text-2xl text-[#D4AF37]">
                    Nuova Conquista
                  </DialogTitle>
                </DialogHeader>
                
                <form onSubmit={handleCreateGame} className="space-y-6 mt-4">
                  <div className="space-y-2">
                    <Label className="text-[#A0A0A0]">Nome della Partita</Label>
                    <Input
                      value={gameName}
                      onChange={(e) => setGameName(e.target.value)}
                      placeholder="La Battaglia di Roma"
                      className="input-roman"
                      required
                      data-testid="game-name-input"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[#A0A0A0]">Numero Massimo Giocatori</Label>
                    <Select value={maxPlayers} onValueChange={setMaxPlayers}>
                      <SelectTrigger className="input-roman" data-testid="max-players-select">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-[#1A1A1A] border-[#3A3A3A]">
                        {[2, 3, 4, 5, 6, 7, 8].map(num => (
                          <SelectItem key={num} value={String(num)} className="text-[#F2F2F2] focus:bg-[#2A2A2A]">
                            {num} giocatori
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[#A0A0A0]">Modalità Domande</Label>
                    <Select value={questionMode} onValueChange={setQuestionMode}>
                      <SelectTrigger className="input-roman" data-testid="question-mode-select">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-[#1A1A1A] border-[#3A3A3A]">
                        <SelectItem value="generale" className="text-[#F2F2F2] focus:bg-[#2A2A2A]">
                          <div className="flex items-center gap-2">
                            <Scroll className="w-4 h-4" />
                            Cultura Generale
                          </div>
                        </SelectItem>
                        <SelectItem value="elementari" className="text-[#F2F2F2] focus:bg-[#2A2A2A]">
                          <div className="flex items-center gap-2">
                            <GraduationCap className="w-4 h-4" />
                            Scuola Elementare
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between">
                    <Label className="text-[#A0A0A0]">Partita Privata</Label>
                    <Switch
                      checked={isPrivate}
                      onCheckedChange={setIsPrivate}
                      data-testid="private-switch"
                    />
                  </div>

                  <Button type="submit" className="btn-imperial w-full" data-testid="create-game-submit">
                    <Swords className="w-4 h-4 mr-2" />
                    Inizia la Conquista
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* My Games Section */}
        {myGames.length > 0 && (
          <div className="mb-8">
            <h2 className="font-cinzel text-xl text-[#D4AF37] mb-4">Le Tue Partite</h2>
            <div className="grid gap-4">
              {myGames.map((game) => (
                <div
                  key={game.id}
                  className="lobby-card p-6 flex items-center justify-between border-[#D4AF37]/50 cursor-pointer hover:border-[#D4AF37]"
                  data-testid={`my-game-card-${game.id}`}
                  onClick={() => navigate(`/game/${game.id}`)}
                >
                  <div className="flex items-center gap-6">
                    <div className="w-12 h-12 rounded-sm bg-[#D4AF37]/20 border border-[#D4AF37] flex items-center justify-center">
                      <Swords className="w-6 h-6 text-[#D4AF37]" />
                    </div>
                    
                    <div>
                      <h3 className="font-cinzel text-lg text-[#F2F2F2]">
                        {game.name}
                        {game.host_id === user?.id && <span className="text-xs text-[#D4AF37] ml-2">(host)</span>}
                      </h3>
                      <div className="flex items-center gap-4 mt-1 text-sm text-[#A0A0A0]">
                        <span className="flex items-center gap-1">
                          <Users className="w-4 h-4" />
                          {game.current_players}/{game.max_players}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-xs ${
                          game.status === "playing" ? "bg-green-900/50 text-green-400" : "bg-yellow-900/50 text-yellow-400"
                        }`}>
                          {game.status === "playing" ? "In corso" : "In attesa"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <Button
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/game/${game.id}`);
                    }}
                    className="btn-imperial"
                    data-testid={`enter-my-game-${game.id}`}
                  >
                    Entra
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Games List */}
        <h2 className="font-cinzel text-xl text-[#A0A0A0] mb-4">Partite Disponibili</h2>
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="spinner"></div>
          </div>
        ) : games.length === 0 ? (
          <div className="text-center py-20">
            <Shield className="w-16 h-16 text-[#3A3A3A] mx-auto mb-4" />
            <h2 className="font-cinzel text-xl text-[#A0A0A0] mb-2">
              Nessuna partita in attesa
            </h2>
            <p className="text-[#666]">
              Crea una nuova partita per iniziare la conquista!
            </p>
          </div>
        ) : (
          <div className="grid gap-4">
            {games.map((game) => {
              const isInGame = game.host_id === user?.id || false; // Check if user is host
              const isFull = game.current_players >= game.max_players;
              
              return (
                <div
                  key={game.id}
                  className="lobby-card p-6 flex items-center justify-between cursor-pointer"
                  data-testid={`game-card-${game.id}`}
                  onClick={() => {
                    // If already in game or is host, go directly to game
                    if (isInGame) {
                      navigate(`/game/${game.id}`);
                    }
                  }}
                >
                  <div className="flex items-center gap-6">
                    <div className="w-12 h-12 rounded-sm bg-[#8B0000]/30 border border-[#8B0000] flex items-center justify-center">
                      <Swords className="w-6 h-6 text-[#D4AF37]" />
                    </div>
                    
                    <div>
                      <h3 className="font-cinzel text-lg text-[#F2F2F2]">
                        {game.name}
                        {isInGame && <span className="text-xs text-[#D4AF37] ml-2">(tua partita)</span>}
                      </h3>
                      <div className="flex items-center gap-4 mt-1 text-sm text-[#A0A0A0]">
                        <span className="flex items-center gap-1">
                          <Users className="w-4 h-4" />
                          {game.current_players}/{game.max_players}
                        </span>
                        <span className="flex items-center gap-1">
                          {game.question_mode === "generale" ? (
                            <>
                              <Scroll className="w-4 h-4" />
                              Generale
                            </>
                          ) : (
                            <>
                              <GraduationCap className="w-4 h-4" />
                              Elementari
                            </>
                          )}
                        </span>
                        <span>Host: {game.host_username}</span>
                      </div>
                    </div>
                  </div>

                  {isInGame ? (
                    <Button
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/game/${game.id}`);
                      }}
                      className="btn-imperial"
                      data-testid={`enter-game-${game.id}`}
                    >
                      Entra
                    </Button>
                  ) : (
                    <Button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleJoinGame(game.id);
                      }}
                      className="btn-gold"
                      disabled={isFull}
                      data-testid={`join-game-${game.id}`}
                    >
                      {isFull ? "Piena" : "Unisciti"}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};

export default LobbyPage;
