import { useState, useEffect } from "react";
import { Gift, CheckCircle, XCircle, MapPin } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const BonusQuestionModal = ({ 
  isOpen, 
  question, 
  onAnswer,
  result,
  territories,
  onPlaceTroop,
  pendingTroop
}) => {
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedTerritory, setSelectedTerritory] = useState(null);

  useEffect(() => {
    if (question) {
      setSelectedAnswer(null);
      setAnswered(false);
      setSubmitting(false);
      setSelectedTerritory(null);
    }
  }, [question?.id]);

  if (!isOpen) return null;

  const handleAnswerClick = async (index) => {
    if (answered || submitting) return;
    setSelectedAnswer(index);
    setSubmitting(true);
    
    try {
      await onAnswer(index);
      setAnswered(true);
    } catch (error) {
      console.error("Error:", error);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePlaceTroop = () => {
    if (selectedTerritory) {
      onPlaceTroop(selectedTerritory);
    }
  };

  const getAnswerStyle = (index) => {
    if (!result) {
      if (selectedAnswer === index) return "bg-[#D4AF37]/30 border-[#D4AF37]";
      return "";
    }
    
    if (index === result.correct_answer) {
      return "bg-green-900/50 border-green-500";
    }
    if (selectedAnswer === index && index !== result.correct_answer) {
      return "bg-red-900/50 border-red-500";
    }
    return "opacity-50";
  };

  // Show territory selection if earned a troop
  if (result?.earned_troop && pendingTroop) {
    return (
      <Dialog open={true}>
        <DialogContent className="bg-transparent border-none shadow-none max-w-lg p-0">
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center">
            <div className="question-card p-8 max-w-lg w-full mx-4 animate-scale-in">
              <div className="text-center mb-6">
                <Gift className="w-16 h-16 text-[#D4AF37] mx-auto mb-4" />
                <h2 className="font-cinzel text-2xl text-[#D4AF37] mb-2">
                  HAI GUADAGNATO UNA TRUPPA!
                </h2>
                <p className="text-[#A0A0A0]">
                  Scegli un tuo territorio dove posizionarla:
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-6 max-h-60 overflow-y-auto">
                {territories.map((territory) => (
                  <button
                    key={territory.id}
                    onClick={() => setSelectedTerritory(territory.id)}
                    className={`p-3 rounded-sm text-left transition-all ${
                      selectedTerritory === territory.id
                        ? 'bg-[#D4AF37]/30 border-2 border-[#D4AF37]'
                        : 'bg-[#2A2A2A] border border-[#3A3A3A] hover:border-[#D4AF37]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[#F2F2F2] font-medium">{territory.name}</span>
                      <span className="text-[#D4AF37]">{territory.troops} 🛡️</span>
                    </div>
                  </button>
                ))}
              </div>

              <Button
                onClick={handlePlaceTroop}
                disabled={!selectedTerritory}
                className="btn-imperial w-full"
              >
                <MapPin className="w-4 h-4 mr-2" />
                Posiziona Truppa
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Show question
  return (
    <Dialog open={true}>
      <DialogContent className="bg-transparent border-none shadow-none max-w-xl p-0">
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center">
          <div className="question-card p-8 max-w-xl w-full mx-4 animate-scale-in">
            {/* Header */}
            <div className="text-center mb-6">
              <Gift className="w-12 h-12 text-[#D4AF37] mx-auto mb-3" />
              <h2 className="font-cinzel text-xl text-[#D4AF37]">
                DOMANDA BONUS
              </h2>
              <p className="text-[#A0A0A0] text-sm mt-1">
                Rispondi correttamente per guadagnare una truppa extra!
              </p>
            </div>

            {/* Question */}
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs text-[#D4AF37] uppercase tracking-wider">
                  {question?.category}
                </span>
              </div>
              <h3 className="font-cinzel text-lg text-[#F2F2F2]">
                {question?.question}
              </h3>
            </div>

            {/* Options */}
            <div className="space-y-3 mb-6">
              {question?.options?.map((option, index) => (
                <button
                  key={index}
                  onClick={() => handleAnswerClick(index)}
                  disabled={answered || submitting}
                  className={`answer-option w-full text-left flex items-center gap-3 ${getAnswerStyle(index)}`}
                >
                  <span className="w-8 h-8 rounded-full bg-[#3A3A3A] flex items-center justify-center text-[#D4AF37] font-cinzel">
                    {String.fromCharCode(65 + index)}
                  </span>
                  <span className="text-[#F2F2F2] flex-1">{option}</span>
                  {result && index === result.correct_answer && (
                    <CheckCircle className="w-5 h-5 text-green-500" />
                  )}
                  {result && selectedAnswer === index && index !== result.correct_answer && (
                    <XCircle className="w-5 h-5 text-red-500" />
                  )}
                </button>
              ))}
            </div>

            {/* Result */}
            {result && (
              <div className={`p-4 rounded-sm text-center ${
                result.earned_troop ? 'bg-green-900/30 border border-green-600' : 'bg-red-900/30 border border-red-600'
              }`}>
                {result.earned_troop ? (
                  <div>
                    <CheckCircle className="w-8 h-8 text-green-500 mx-auto mb-2" />
                    <p className="font-cinzel text-green-400">CORRETTO!</p>
                    <p className="text-green-300 text-sm">Hai guadagnato una truppa bonus!</p>
                  </div>
                ) : (
                  <div>
                    <XCircle className="w-8 h-8 text-red-500 mx-auto mb-2" />
                    <p className="font-cinzel text-red-400">SBAGLIATO!</p>
                    <p className="text-red-300 text-sm">Nessuna truppa bonus questo turno.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default BonusQuestionModal;
