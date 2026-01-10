import { useMemo } from "react";

const PLAYER_COLORS = ["#C41E3A", "#1E90FF", "#228B22", "#FFD700", "#9932CC", "#FF8C00", "#00CED1", "#FF1493"];

// Territory shapes (simplified polygons for SVG)
const TERRITORY_SHAPES = {
  roma: "M 45,45 L 55,40 L 60,50 L 55,60 L 45,55 Z",
  carthago: "M 25,65 L 35,60 L 40,70 L 35,80 L 25,75 Z",
  alexandria: "M 65,75 L 75,70 L 80,80 L 75,90 L 65,85 Z",
  byzantium: "M 75,35 L 85,30 L 90,40 L 85,50 L 75,45 Z",
  hispania: "M 10,45 L 20,40 L 25,50 L 20,60 L 10,55 Z",
  gallia: "M 30,25 L 40,20 L 45,30 L 40,40 L 30,35 Z",
  britannia: "M 20,10 L 30,5 L 35,15 L 30,25 L 20,20 Z",
  germania: "M 50,15 L 60,10 L 65,20 L 60,30 L 50,25 Z",
  aegyptus: "M 70,85 L 80,80 L 85,90 L 80,98 L 70,95 Z",
  syria: "M 85,55 L 95,50 L 98,60 L 95,70 L 85,65 Z",
  dacia: "M 65,20 L 75,15 L 80,25 L 75,35 L 65,30 Z",
  arabia: "M 80,70 L 90,65 L 95,75 L 90,85 L 80,80 Z",
  numidia: "M 40,80 L 50,75 L 55,85 L 50,95 L 40,90 Z",
  thracia: "M 70,30 L 80,25 L 85,35 L 80,45 L 70,40 Z",
  pannonia: "M 55,25 L 65,20 L 70,30 L 65,40 L 55,35 Z",
  lusitania: "M 5,55 L 15,50 L 20,60 L 15,70 L 5,65 Z",
  sardinia: "M 38,50 L 46,47 L 48,55 L 45,62 L 38,58 Z",
  sicilia: "M 48,60 L 56,57 L 58,65 L 55,72 L 48,68 Z",
  creta: "M 63,60 L 73,57 L 75,65 L 72,72 L 63,68 Z",
  cyprus: "M 78,50 L 86,47 L 88,55 L 85,62 L 78,58 Z",
};

const GameMap = ({ territories, players, selectedTerritory, onTerritoryClick, currentPlayerId }) => {
  // Get player color by ID
  const getPlayerColor = (ownerId) => {
    if (!ownerId) return "#E6D5AC"; // Unowned color
    const playerIndex = players.findIndex(p => p.id === ownerId);
    return playerIndex >= 0 ? PLAYER_COLORS[playerIndex] : "#E6D5AC";
  };

  // Check if territory is attackable (must be adjacent and enemy-owned)
  const isAttackable = (territory) => {
    if (!selectedTerritory) return false;
    if (territory.owner_id === currentPlayerId) return false;
    
    // Check adjacency
    const adjacentTerritories = selectedTerritory.adjacent || [];
    return adjacentTerritories.includes(territory.id);
  };

  // Check if territory is owned by current player
  const isOwned = (territory) => territory.owner_id === currentPlayerId;

  return (
    <div className="w-full h-full map-container relative overflow-hidden">
      {/* Map Background Overlay - pointer-events-none per permettere click */}
      <div className="absolute inset-0 bg-[#0F0F10]/30 pointer-events-none" />
      
      {/* SVG Map */}
      <svg
        viewBox="0 0 100 100"
        className="w-full h-full"
        style={{ minHeight: "500px" }}
      >
        {/* Water background */}
        <rect x="0" y="0" width="100" height="100" fill="#1E3A5F" opacity="0.5" />
        
        {/* Territories */}
        {territories.map((territory) => {
          const shape = TERRITORY_SHAPES[territory.id] || `M ${territory.x - 5},${territory.y - 5} L ${territory.x + 5},${territory.y - 5} L ${territory.x + 5},${territory.y + 5} L ${territory.x - 5},${territory.y + 5} Z`;
          const isSelected = selectedTerritory?.id === territory.id;
          const canAttack = isAttackable(territory);
          const owned = isOwned(territory);
          
          return (
            <g key={territory.id} className="territory-group">
              {/* Territory shape */}
              <path
                d={shape}
                fill={getPlayerColor(territory.owner_id)}
                stroke={isSelected ? "#D4AF37" : "#5C4033"}
                strokeWidth={isSelected ? 1 : 0.5}
                className={`territory cursor-pointer ${isSelected ? 'selected' : ''} ${canAttack ? 'attackable' : ''}`}
                onClick={() => onTerritoryClick(territory)}
                data-testid={`territory-${territory.id}`}
                style={{
                  filter: isSelected ? 'drop-shadow(0 0 3px rgba(212, 175, 55, 0.8))' : 
                          canAttack ? 'drop-shadow(0 0 2px rgba(139, 0, 0, 0.5))' : 'none',
                  opacity: (!selectedTerritory || isSelected || canAttack || owned) ? 1 : 0.6
                }}
              />
              
              {/* Territory name and troops */}
              <text
                x={territory.x}
                y={territory.y - 2}
                textAnchor="middle"
                fill="#000"
                fontSize="2"
                fontFamily="Cinzel, serif"
                fontWeight="bold"
                style={{ pointerEvents: 'none' }}
              >
                {territory.name}
              </text>
              
              {/* Troop count badge */}
              <circle
                cx={territory.x}
                cy={territory.y + 3}
                r="2.5"
                fill="#1A1A1A"
                stroke="#D4AF37"
                strokeWidth="0.3"
              />
              <text
                x={territory.x}
                y={territory.y + 3.7}
                textAnchor="middle"
                fill="#D4AF37"
                fontSize="2.5"
                fontWeight="bold"
                style={{ pointerEvents: 'none' }}
              >
                {territory.troops}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 hud-panel p-3">
        <h4 className="font-cinzel text-xs text-[#D4AF37] mb-2">Legenda</h4>
        <div className="space-y-1">
          {players.map((player, index) => (
            <div key={player.id} className="flex items-center gap-2 text-xs">
              <div 
                className="w-3 h-3 rounded-sm"
                style={{ backgroundColor: PLAYER_COLORS[index] }}
              />
              <span className="text-[#A0A0A0]">{player.username}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Instructions */}
      {selectedTerritory && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 hud-panel px-4 py-2">
          <p className="text-sm text-[#D4AF37] font-cinzel">
            Attaccando da: {selectedTerritory.name}
          </p>
        </div>
      )}
    </div>
  );
};

export default GameMap;
