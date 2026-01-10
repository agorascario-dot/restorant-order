import { useState, useEffect } from "react";
import { Swords, Shield, CheckCircle, XCircle, Clock } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const BattleModal = ({ 
  isOpen, 
  battle, 
  result, 
  isDefender, 
  onAnswer, 
  players,
  territories 
}) => {
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Reset state when battle changes
  useEffect(() => {
    if (battle) {
      setSelectedAnswer(null);
      setAnswered(false);
      setSubmitting(false);
    }
  }, [battle?.attacker_territory, battle?.defender_territory]);

  if (!battle) return null;

  const attacker = players.find(p => p.id === battle.attacker_id);
  const defender = players.find(p => p.id === battle.defender_id);
  const attackerTerritory = territories.find(t => t.id === battle.attacker_territory);
  const defenderTerritory = territories.find(t => t.id === battle.defender_territory);

  const handleAnswerClick = async (index) => {
    if (answered || !isDefender || submitting) return;
    setSelectedAnswer(index);
    setSubmitting(true);
    
    try {
      await onAnswer(index);
      setAnswered(true);
    } catch (error) {
      console.error("Error submitting answer:", error);
      setSubmitting(false);
    }
  };

  const getAnswerStyle = (index) => {
    if (!result) {
      if (selectedAnswer === index) return "bg-[#D4AF37]/30 border-[#D4AF37]";
      return "";
    }
    
    if (index === result.correct_answer) {
      return "bg-green-900/50 border-green-500 correct";
    }
    if (selectedAnswer === index && index !== result.correct_answer) {
      return "bg-red-900/50 border-red-500 incorrect";
    }
    return "opacity-50";
  };

  return (
    <Dialog open={isOpen}>
      <DialogContent className="bg-transparent border-none shadow-none max-w-2xl p-0">
        <div className="battle-overlay fixed inset-0 flex items-center justify-center">
          <div className="question-card p-8 max-w-xl w-full mx-4 animate-scale-in">
            {/* Battle Header */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <Swords className="w-6 h-6 text-[#8B0000]" />
                <div>
                  <p className="text-sm text-[#A0A0A0]">Attaccante</p>
                  <p className="font-cinzel text-[#F2F2F2]" style={{ color: attacker?.color }}>
                    {attacker?.username}
                  </p>
                  <p className="text-xs text-[#666]">{attackerTerritory?.name}</p>
                </div>
              </div>
              
              <div className="text-center">
                <span className="text-3xl">⚔️</span>
              </div>
              
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-sm text-[#A0A0A0]">Difensore</p>
                  <p className="font-cinzel text-[#F2F2F2]" style={{ color: defender?.color }}>
                    {defender?.username}
                  </p>
                  <p className="text-xs text-[#666]">{defenderTerritory?.name}</p>
                </div>
                <Shield className="w-6 h-6 text-[#1E90FF]" />
              </div>
            </div>

            {/* Question */}
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs text-[#D4AF37] uppercase tracking-wider">
                  {battle.question?.category}
                </span>
              </div>
              <h2 className="font-cinzel text-xl text-[#F2F2F2]">
                {battle.question?.question}
              </h2>
            </div>

            {/* Answer Options */}
            <div className="space-y-3 mb-6">
              {battle.question?.options.map((option, index) => (
                <button
                  key={index}
                  onClick={() => handleAnswerClick(index)}
                  disabled={!isDefender || answered}
                  className={`answer-option w-full text-left flex items-center gap-3 ${getAnswerStyle(index)}`}
                  data-testid={`answer-option-${index}`}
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

            {/* Status / Result */}
            <div className="text-center">
              {!result && !isDefender && (
                <div className="flex items-center justify-center gap-2 text-[#A0A0A0]">
                  <Clock className="w-4 h-4 animate-pulse" />
                  <span>In attesa della risposta del difensore...</span>
                </div>
              )}
              
              {!result && isDefender && !answered && (
                <p className="text-[#D4AF37] font-cinzel">
                  Rispondi per difendere il tuo territorio!
                </p>
              )}

              {!result && isDefender && answered && (
                <div className="flex items-center justify-center gap-2 text-[#A0A0A0]">
                  <Clock className="w-4 h-4 animate-pulse" />
                  <span>Elaborazione risposta...</span>
                </div>
              )}

              {result && (
                <div className={`p-6 rounded-sm ${result.correct ? 'bg-green-900/50 border-2 border-green-500' : 'bg-red-900/50 border-2 border-red-500'}`}>
                  {result.correct ? (
                    <div className="text-center">
                      <Shield className="w-16 h-16 text-green-500 mx-auto mb-3" />
                      <h3 className="font-cinzel text-green-400 text-2xl mb-2">
                        DIFESA RIUSCITA!
                      </h3>
                      <p className="text-green-300">
                        {result.message || "L'attaccante perde 1 truppa!"}
                      </p>
                      <div className="mt-3 flex justify-center gap-6 text-sm">
                        <span className="text-red-400">Attaccante: {result.attacker_troops_left} 🛡️</span>
                        <span className="text-green-400">Difensore: {result.defender_troops_left} 🛡️</span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center">
                      <Swords className="w-16 h-16 text-red-500 mx-auto mb-3" />
                      <h3 className="font-cinzel text-red-400 text-2xl mb-2">
                        {result.territory_conquered ? "TERRITORIO CONQUISTATO!" : "DIFESA FALLITA!"}
                      </h3>
                      <p className="text-red-300">
                        {result.message || "Il difensore perde 1 truppa!"}
                      </p>
                      {!result.territory_conquered && (
                        <div className="mt-3 flex justify-center gap-6 text-sm">
                          <span className="text-blue-400">Attaccante: {result.attacker_troops_left} 🛡️</span>
                          <span className="text-red-400">Difensore: {result.defender_troops_left} 🛡️</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default BattleModal;
