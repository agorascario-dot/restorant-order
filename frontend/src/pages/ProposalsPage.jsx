import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/App";
import { toast } from "sonner";
import { 
  Crown, ArrowLeft, Scroll, Plus, Check, X, 
  Clock, GraduationCap, BookOpen, HelpCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const API_URL = process.env.REACT_APP_BACKEND_URL;

const ProposalsPage = () => {
  const navigate = useNavigate();
  const { token } = useAuth();
  const [myProposals, setMyProposals] = useState([]);
  const [pendingProposals, setPendingProposals] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  // Form state
  const [category, setCategory] = useState("Storia");
  const [difficulty, setDifficulty] = useState("generale");
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", "", "", ""]);
  const [correctAnswer, setCorrectAnswer] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const fetchData = async () => {
    try {
      const [myRes, pendingRes, statsRes] = await Promise.all([
        fetch(`${API_URL}/api/questions/my-proposals`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        fetch(`${API_URL}/api/questions/proposals?status=pending`),
        fetch(`${API_URL}/api/questions/stats`)
      ]);

      if (myRes.ok) setMyProposals(await myRes.json());
      if (pendingRes.ok) setPendingProposals(await pendingRes.json());
      if (statsRes.ok) setStats(await statsRes.json());
    } catch (error) {
      console.error("Failed to fetch data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  const handleOptionChange = (index, value) => {
    const newOptions = [...options];
    newOptions[index] = value;
    setOptions(newOptions);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (options.some(opt => !opt.trim())) {
      toast.error("Tutte le opzioni devono essere compilate");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(`${API_URL}/api/questions/propose`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          category,
          difficulty,
          question,
          options,
          correct_answer: correctAnswer
        })
      });

      if (response.ok) {
        toast.success("Domanda proposta con successo!");
        setDialogOpen(false);
        resetForm();
        fetchData();
      } else {
        const data = await response.json();
        toast.error(data.detail || "Errore nell'invio");
      }
    } catch (error) {
      toast.error("Errore di connessione");
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (proposalId) => {
    try {
      const response = await fetch(`${API_URL}/api/questions/proposals/${proposalId}/approve`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.ok) {
        toast.success("Domanda approvata!");
        fetchData();
      } else {
        const data = await response.json();
        toast.error(data.detail || "Errore");
      }
    } catch (error) {
      toast.error("Errore di connessione");
    }
  };

  const handleReject = async (proposalId) => {
    try {
      const response = await fetch(`${API_URL}/api/questions/proposals/${proposalId}/reject`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.ok) {
        toast.success("Domanda rifiutata");
        fetchData();
      } else {
        const data = await response.json();
        toast.error(data.detail || "Errore");
      }
    } catch (error) {
      toast.error("Errore di connessione");
    }
  };

  const resetForm = () => {
    setCategory("Storia");
    setDifficulty("generale");
    setQuestion("");
    setOptions(["", "", "", ""]);
    setCorrectAnswer(0);
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "pending":
        return <span className="flex items-center gap-1 text-yellow-500"><Clock className="w-3 h-3" /> In attesa</span>;
      case "approved":
        return <span className="flex items-center gap-1 text-green-500"><Check className="w-3 h-3" /> Approvata</span>;
      case "rejected":
        return <span className="flex items-center gap-1 text-red-500"><X className="w-3 h-3" /> Rifiutata</span>;
      default:
        return status;
    }
  };

  return (
    <div className="min-h-screen bg-[#0F0F10]">
      {/* Header */}
      <header className="border-b border-[#2A2A2A] bg-[#1A1A1A]/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate("/lobby")}
              className="text-[#A0A0A0] hover:text-[#D4AF37] transition-colors"
              data-testid="back-to-lobby"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-3">
              <Crown className="w-8 h-8 text-[#D4AF37]" />
              <span className="font-cinzel text-xl text-[#D4AF37]">Status Trivia</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-6 py-8">
        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <div className="card-roman p-4 text-center">
              <BookOpen className="w-6 h-6 text-[#D4AF37] mx-auto mb-2" />
              <p className="text-2xl font-cinzel text-[#F2F2F2]">{stats.total_questions}</p>
              <p className="text-xs text-[#A0A0A0]">Domande Totali</p>
            </div>
            <div className="card-roman p-4 text-center">
              <Scroll className="w-6 h-6 text-[#D4AF37] mx-auto mb-2" />
              <p className="text-2xl font-cinzel text-[#F2F2F2]">{stats.generale}</p>
              <p className="text-xs text-[#A0A0A0]">Generali</p>
            </div>
            <div className="card-roman p-4 text-center">
              <GraduationCap className="w-6 h-6 text-[#D4AF37] mx-auto mb-2" />
              <p className="text-2xl font-cinzel text-[#F2F2F2]">{stats.elementari}</p>
              <p className="text-xs text-[#A0A0A0]">Elementari</p>
            </div>
            <div className="card-roman p-4 text-center">
              <Clock className="w-6 h-6 text-yellow-500 mx-auto mb-2" />
              <p className="text-2xl font-cinzel text-[#F2F2F2]">{stats.pending_proposals}</p>
              <p className="text-xs text-[#A0A0A0]">In Attesa</p>
            </div>
          </div>
        )}

        {/* Title & Add Button */}
        <div className="flex justify-between items-center mb-6">
          <h1 className="font-cinzel text-3xl text-[#F2F2F2]">
            <HelpCircle className="w-8 h-8 inline mr-2 text-[#D4AF37]" />
            Proponi Domande
          </h1>
          
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="btn-imperial" data-testid="propose-question-btn">
                <Plus className="w-4 h-4 mr-2" />
                Nuova Domanda
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-[#1A1A1A] border border-[#D4AF37]/30 text-[#F2F2F2] max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="font-cinzel text-xl text-[#D4AF37]">
                  Proponi una Domanda
                </DialogTitle>
              </DialogHeader>

              <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-[#A0A0A0]">Categoria</Label>
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger className="input-roman" data-testid="category-select">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-[#1A1A1A] border-[#3A3A3A]">
                        {["Storia", "Geografia", "Scienza", "Arte", "Sport"].map(cat => (
                          <SelectItem key={cat} value={cat} className="text-[#F2F2F2] focus:bg-[#2A2A2A]">
                            {cat}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[#A0A0A0]">Difficoltà</Label>
                    <Select value={difficulty} onValueChange={setDifficulty}>
                      <SelectTrigger className="input-roman" data-testid="difficulty-select">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-[#1A1A1A] border-[#3A3A3A]">
                        <SelectItem value="generale" className="text-[#F2F2F2] focus:bg-[#2A2A2A]">
                          Cultura Generale
                        </SelectItem>
                        <SelectItem value="elementari" className="text-[#F2F2F2] focus:bg-[#2A2A2A]">
                          Scuola Elementare
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-[#A0A0A0]">Domanda</Label>
                  <Textarea
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Scrivi la domanda..."
                    className="input-roman min-h-[80px]"
                    required
                    data-testid="question-input"
                  />
                </div>

                <div className="space-y-3">
                  <Label className="text-[#A0A0A0]">Opzioni di risposta (seleziona quella corretta)</Label>
                  {options.map((opt, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCorrectAnswer(index)}
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-cinzel transition-colors ${
                          correctAnswer === index 
                            ? 'bg-green-600 text-white' 
                            : 'bg-[#2A2A2A] text-[#A0A0A0] hover:bg-[#3A3A3A]'
                        }`}
                        data-testid={`correct-answer-${index}`}
                      >
                        {String.fromCharCode(65 + index)}
                      </button>
                      <Input
                        value={opt}
                        onChange={(e) => handleOptionChange(index, e.target.value)}
                        placeholder={`Opzione ${String.fromCharCode(65 + index)}`}
                        className="input-roman flex-1"
                        required
                        data-testid={`option-input-${index}`}
                      />
                    </div>
                  ))}
                  <p className="text-xs text-[#666]">Clicca sulla lettera per selezionare la risposta corretta</p>
                </div>

                <Button
                  type="submit"
                  className="btn-imperial w-full"
                  disabled={submitting}
                  data-testid="submit-proposal"
                >
                  {submitting ? <div className="spinner w-5 h-5"></div> : "Invia Proposta"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="pending" className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-[#1A1A1A] border border-[#3A3A3A]">
            <TabsTrigger 
              value="pending" 
              className="font-cinzel data-[state=active]:bg-[#8B0000] data-[state=active]:text-white"
            >
              Da Approvare ({pendingProposals.length})
            </TabsTrigger>
            <TabsTrigger 
              value="mine" 
              className="font-cinzel data-[state=active]:bg-[#8B0000] data-[state=active]:text-white"
            >
              Le Mie ({myProposals.length})
            </TabsTrigger>
          </TabsList>

          {/* Pending Proposals */}
          <TabsContent value="pending" className="mt-6 space-y-4">
            {loading ? (
              <div className="flex justify-center py-10">
                <div className="spinner"></div>
              </div>
            ) : pendingProposals.length === 0 ? (
              <div className="text-center py-10 text-[#A0A0A0]">
                <Clock className="w-12 h-12 mx-auto mb-4 text-[#3A3A3A]" />
                <p>Nessuna proposta in attesa</p>
              </div>
            ) : (
              pendingProposals.map((proposal) => (
                <ProposalCard 
                  key={proposal.id} 
                  proposal={proposal}
                  showActions
                  onApprove={() => handleApprove(proposal.id)}
                  onReject={() => handleReject(proposal.id)}
                />
              ))
            )}
          </TabsContent>

          {/* My Proposals */}
          <TabsContent value="mine" className="mt-6 space-y-4">
            {loading ? (
              <div className="flex justify-center py-10">
                <div className="spinner"></div>
              </div>
            ) : myProposals.length === 0 ? (
              <div className="text-center py-10 text-[#A0A0A0]">
                <Scroll className="w-12 h-12 mx-auto mb-4 text-[#3A3A3A]" />
                <p>Non hai ancora proposto domande</p>
              </div>
            ) : (
              myProposals.map((proposal) => (
                <ProposalCard 
                  key={proposal.id} 
                  proposal={proposal}
                  showStatus
                  getStatusBadge={getStatusBadge}
                />
              ))
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

const ProposalCard = ({ proposal, showActions, showStatus, onApprove, onReject, getStatusBadge }) => (
  <div className="card-roman p-4" data-testid={`proposal-${proposal.id}`}>
    <div className="flex justify-between items-start mb-3">
      <div className="flex items-center gap-2">
        <span className="text-xs text-[#D4AF37] uppercase">{proposal.category}</span>
        <span className="text-xs text-[#666]">•</span>
        <span className="text-xs text-[#A0A0A0]">
          {proposal.difficulty === "generale" ? "Generale" : "Elementari"}
        </span>
      </div>
      {showStatus && getStatusBadge && (
        <div className="text-xs">{getStatusBadge(proposal.status)}</div>
      )}
    </div>
    
    <h3 className="text-[#F2F2F2] font-medium mb-3">{proposal.question}</h3>
    
    <div className="grid grid-cols-2 gap-2 mb-3">
      {proposal.options.map((opt, i) => (
        <div 
          key={i}
          className={`text-sm p-2 rounded-sm ${
            i === proposal.correct_answer 
              ? 'bg-green-900/30 border border-green-700 text-green-400' 
              : 'bg-[#2A2A2A] text-[#A0A0A0]'
          }`}
        >
          <span className="font-cinzel mr-2">{String.fromCharCode(65 + i)}.</span>
          {opt}
        </div>
      ))}
    </div>
    
    <div className="flex justify-between items-center">
      <span className="text-xs text-[#666]">
        Proposta da: {proposal.proposed_by_username}
      </span>
      
      {showActions && (
        <div className="flex gap-2">
          <Button 
            onClick={onReject}
            size="sm"
            className="bg-red-900/50 hover:bg-red-900 text-white"
            data-testid={`reject-${proposal.id}`}
          >
            <X className="w-4 h-4" />
          </Button>
          <Button 
            onClick={onApprove}
            size="sm"
            className="bg-green-900/50 hover:bg-green-900 text-white"
            data-testid={`approve-${proposal.id}`}
          >
            <Check className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  </div>
);

export default ProposalsPage;
