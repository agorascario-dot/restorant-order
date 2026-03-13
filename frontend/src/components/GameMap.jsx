import { useMemo } from "react";

const PLAYER_COLORS = ["#C41E3A", "#1E90FF", "#228B22", "#FFD700", "#9932CC", "#FF8C00", "#00CED1", "#FF1493"];

// Colori degli stati per lo sfondo
const STATE_COLORS = {
  nordheim: "#4A90D9",
  valdoria: "#D4AF37", 
  silvana: "#228B22",
  drakmoor: "#8B0000",
  meridia: "#FF8C00",
  azuris: "#00CED1",
  umbria: "#9932CC",
  terranova: "#CD853F"
};

const STATE_NAMES = {
  nordheim: "Nordheim",
  valdoria: "Valdoria",
  silvana: "Silvana",
  drakmoor: "Drakmoor",
  meridia: "Meridia",
  azuris: "Azuris",
  umbria: "Umbria",
  terranova: "Terranova"
};

const GameMap = ({ territories, players, selectedTerritory, onTerritoryClick, currentPlayerId }) => {
  // Get player color by ID
  const getPlayerColor = (ownerId) => {
    if (!ownerId) return "#3A3A3A"; // Unowned color
    const playerIndex = players.findIndex(p => p.id === ownerId);
    return playerIndex >= 0 ? PLAYER_COLORS[playerIndex] : "#3A3A3A";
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

  // Group territories by state
  const territoriesByState = useMemo(() => {
    const grouped = {};
    territories.forEach(t => {
      const state = t.state || 'unknown';
      if (!grouped[state]) grouped[state] = [];
      grouped[state].push(t);
    });
    return grouped;
  }, [territories]);

  return (
    <div className="w-full map-container relative overflow-hidden bg-[#1a1a2e]" style={{ height: 'calc(100vh - 60px)' }}>
      {/* Map Background Overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0f0f1a] to-[#1a1a2e] pointer-events-none z-0" />
      
      {/* SVG Map */}
      <svg
        viewBox="0 0 100 100"
        className="w-full h-full relative z-10"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Background pattern */}
        <defs>
          <pattern id="grid" width="5" height="5" patternUnits="userSpaceOnUse">
            <path d="M 5 0 L 0 0 0 5" fill="none" stroke="#2a2a4a" strokeWidth="0.1" opacity="0.5"/>
          </pattern>
        </defs>
        <rect width="100" height="100" fill="url(#grid)" />

        {/* State background regions */}
        {Object.entries(territoriesByState).map(([stateId, stateTerritories]) => {
          if (stateTerritories.length === 0) return null;
          const stateColor = STATE_COLORS[stateId] || "#333";
          
          // Calculate bounding box for state
          const minX = Math.min(...stateTerritories.map(t => t.x)) - 5;
          const maxX = Math.max(...stateTerritories.map(t => t.x)) + 5;
          const minY = Math.min(...stateTerritories.map(t => t.y)) - 5;
          const maxY = Math.max(...stateTerritories.map(t => t.y)) + 5;
          
          return (
            <g key={`state-bg-${stateId}`}>
              <rect
                x={minX}
                y={minY}
                width={maxX - minX}
                height={maxY - minY}
                fill={stateColor}
                opacity="0.1"
                rx="2"
              />
              <text
                x={(minX + maxX) / 2}
                y={minY + 2}
                textAnchor="middle"
                fill={stateColor}
                fontSize="2"
                fontWeight="bold"
                opacity="0.6"
              >
                {STATE_NAMES[stateId] || stateId}
              </text>
            </g>
          );
        })}

        {/* Connection lines between adjacent territories */}
        {territories.map((territory) => (
          territory.adjacent?.map(adjId => {
            const adjTerritory = territories.find(t => t.id === adjId);
            if (!adjTerritory || territory.id > adjId) return null; // Draw each line once
            
            return (
              <line
                key={`line-${territory.id}-${adjId}`}
                x1={territory.x}
                y1={territory.y}
                x2={adjTerritory.x}
                y2={adjTerritory.y}
                stroke="#4a4a6a"
                strokeWidth="0.3"
                opacity="0.4"
              />
            );
          })
        ))}
        
        {/* Territories */}
        {territories.map((territory) => {
          const isSelected = selectedTerritory?.id === territory.id;
          const canAttack = isAttackable(territory);
          const owned = isOwned(territory);
          const playerColor = getPlayerColor(territory.owner_id);
          
          return (
            <g key={territory.id} className="territory-group">
              {/* Territory circle */}
              <circle
                cx={territory.x}
                cy={territory.y}
                r={isSelected ? 3.5 : 3}
                fill={playerColor}
                stroke={isSelected ? "#D4AF37" : canAttack ? "#ff4444" : "#000"}
                strokeWidth={isSelected ? 0.8 : 0.3}
                className="cursor-pointer transition-all"
                onClick={() => onTerritoryClick(territory)}
                data-testid={`territory-${territory.id}`}
                style={{
                  filter: isSelected ? 'drop-shadow(0 0 4px rgba(212, 175, 55, 0.8))' : 
                          canAttack ? 'drop-shadow(0 0 3px rgba(255, 68, 68, 0.6))' : 'none',
                  opacity: (!selectedTerritory || isSelected || canAttack || owned) ? 1 : 0.5
                }}
              />
              
              {/* Pulsing effect for attackable */}
              {canAttack && (
                <circle
                  cx={territory.x}
                  cy={territory.y}
                  r="4"
                  fill="none"
                  stroke="#ff4444"
                  strokeWidth="0.3"
                  opacity="0.6"
                  className="animate-ping"
                  style={{ animationDuration: '1.5s' }}
                />
              )}
              
              {/* Territory name */}
              <text
                x={territory.x}
                y={territory.y - 4}
                textAnchor="middle"
                fill="#fff"
                fontSize="1.4"
                fontFamily="sans-serif"
                fontWeight="500"
                style={{ pointerEvents: 'none', textShadow: '0 0 2px #000' }}
              >
                {territory.name.length > 15 ? territory.name.substring(0, 12) + '...' : territory.name}
              </text>
              
              {/* Troop count */}
              <text
                x={territory.x}
                y={territory.y + 1}
                textAnchor="middle"
                fill="#fff"
                fontSize="2.5"
                fontWeight="bold"
                style={{ pointerEvents: 'none', textShadow: '0 0 3px #000' }}
              >
                {territory.troops}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 hud-panel p-3 max-h-48 overflow-y-auto">
        <h4 className="font-cinzel text-xs text-[#D4AF37] mb-2">Giocatori</h4>
        <div className="space-y-1">
          {players.map((player, index) => (
            <div key={player.id} className="flex items-center gap-2 text-xs">
              <div 
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: PLAYER_COLORS[index] }}
              />
              <span className="text-[#A0A0A0]">{player.username}</span>
              <span className="text-[#666]">({player.territories?.length || 0})</span>
            </div>
          ))}
        </div>
      </div>

      {/* State Legend */}
      <div className="absolute bottom-4 right-4 hud-panel p-3">
        <h4 className="font-cinzel text-xs text-[#D4AF37] mb-2">Stati</h4>
        <div className="grid grid-cols-2 gap-1">
          {Object.entries(STATE_NAMES).map(([id, name]) => (
            <div key={id} className="flex items-center gap-1 text-xs">
              <div 
                className="w-2 h-2 rounded-sm"
                style={{ backgroundColor: STATE_COLORS[id] }}
              />
              <span className="text-[#A0A0A0]">{name}</span>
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
