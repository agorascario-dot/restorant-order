import { useState, useEffect } from "react";
import { ArrowRight, Users } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";

const MoveTroopsModal = ({ 
  isOpen, 
  onClose,
  territories,
  onMoveTroops
}) => {
  const [fromTerritory, setFromTerritory] = useState(null);
  const [toTerritory, setToTerritory] = useState(null);
  const [troopsToMove, setTroopsToMove] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  // Reset when modal opens
  useEffect(() => {
    if (isOpen) {
      setFromTerritory(null);
      setToTerritory(null);
      setTroopsToMove(1);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Get territories that can send troops (more than 1 troop)
  const canSendTerritories = territories.filter(t => t.troops > 1);

  // Get adjacent territories when from is selected
  const adjacentTerritories = fromTerritory 
    ? territories.filter(t => fromTerritory.adjacent?.includes(t.id))
    : [];

  const maxTroops = fromTerritory ? fromTerritory.troops - 1 : 0;

  const handleSubmit = async () => {
    if (!fromTerritory || !toTerritory || troopsToMove < 1) return;
    
    setSubmitting(true);
    try {
      await onMoveTroops(fromTerritory.id, toTerritory.id, troopsToMove);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="bg-[#1A1A1A] border border-[#D4AF37]/30 text-[#F2F2F2] max-w-lg">
        <div className="p-4">
          <div className="text-center mb-6">
            <Users className="w-10 h-10 text-[#D4AF37] mx-auto mb-3" />
            <h2 className="font-cinzel text-xl text-[#D4AF37]">
              SPOSTA TRUPPE
            </h2>
            <p className="text-[#A0A0A0] text-sm mt-1">
              Puoi spostare truppe una volta per turno tra territori adiacenti
            </p>
          </div>

          {/* Step 1: Select FROM territory */}
          <div className="mb-4">
            <label className="text-sm text-[#A0A0A0] mb-2 block">
              1. Seleziona territorio di partenza:
            </label>
            <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto">
              {canSendTerritories.length === 0 ? (
                <p className="col-span-2 text-center text-[#666] py-4">
                  Nessun territorio con truppe sufficienti
                </p>
              ) : (
                canSendTerritories.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      setFromTerritory(t);
                      setToTerritory(null);
                      setTroopsToMove(1);
                    }}
                    className={`p-2 rounded-sm text-left text-sm transition-all ${
                      fromTerritory?.id === t.id
                        ? 'bg-[#D4AF37]/30 border border-[#D4AF37]'
                        : 'bg-[#2A2A2A] border border-[#3A3A3A] hover:border-[#D4AF37]/50'
                    }`}
                  >
                    <div className="flex justify-between">
                      <span>{t.name}</span>
                      <span className="text-[#D4AF37]">{t.troops} 🛡️</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Step 2: Select TO territory */}
          {fromTerritory && (
            <div className="mb-4">
              <label className="text-sm text-[#A0A0A0] mb-2 block">
                2. Seleziona territorio di destinazione (adiacente):
              </label>
              <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto">
                {adjacentTerritories.length === 0 ? (
                  <p className="col-span-2 text-center text-[#666] py-4">
                    Nessun territorio adiacente tuo
                  </p>
                ) : (
                  adjacentTerritories.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => setToTerritory(t)}
                      className={`p-2 rounded-sm text-left text-sm transition-all ${
                        toTerritory?.id === t.id
                          ? 'bg-[#D4AF37]/30 border border-[#D4AF37]'
                          : 'bg-[#2A2A2A] border border-[#3A3A3A] hover:border-[#D4AF37]/50'
                      }`}
                    >
                      <div className="flex justify-between">
                        <span>{t.name}</span>
                        <span className="text-[#D4AF37]">{t.troops} 🛡️</span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Step 3: Select number of troops */}
          {fromTerritory && toTerritory && (
            <div className="mb-6">
              <label className="text-sm text-[#A0A0A0] mb-2 block">
                3. Quante truppe vuoi spostare? (max {maxTroops})
              </label>
              <div className="flex items-center gap-4">
                <Slider
                  value={[troopsToMove]}
                  onValueChange={(value) => setTroopsToMove(value[0])}
                  min={1}
                  max={maxTroops}
                  step={1}
                  className="flex-1"
                />
                <span className="text-2xl font-cinzel text-[#D4AF37] w-12 text-center">
                  {troopsToMove}
                </span>
              </div>
              
              {/* Preview */}
              <div className="mt-4 p-3 bg-[#2A2A2A] rounded-sm flex items-center justify-center gap-4">
                <div className="text-center">
                  <p className="text-xs text-[#A0A0A0]">{fromTerritory.name}</p>
                  <p className="text-lg text-[#F2F2F2]">{fromTerritory.troops - troopsToMove} 🛡️</p>
                </div>
                <ArrowRight className="w-6 h-6 text-[#D4AF37]" />
                <div className="text-center">
                  <p className="text-xs text-[#A0A0A0]">{toTerritory.name}</p>
                  <p className="text-lg text-[#F2F2F2]">{toTerritory.troops + troopsToMove} 🛡️</p>
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3">
            <Button
              onClick={onClose}
              className="btn-gold flex-1"
            >
              Annulla
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!fromTerritory || !toTerritory || submitting}
              className="btn-imperial flex-1"
            >
              {submitting ? "..." : "Sposta"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default MoveTroopsModal;
