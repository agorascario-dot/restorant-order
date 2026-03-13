import { useMemo } from "react";

const PLAYER_COLORS = ["#C41E3A", "#1E90FF", "#228B22", "#FFD700", "#9932CC", "#FF8C00", "#00CED1", "#FF1493"];

// Colori delle regioni del Mediterraneo Antico
const STATE_COLORS = {
  italia: "#C41E3A",
  gallia: "#4A90D9", 
  hispania: "#FF8C00",
  britannia: "#228B22",
  germania: "#8B4513",
  africa: "#D4AF37",
  graecia: "#9932CC",
  asia: "#00CED1",
  oriens: "#CD853F"
};

const STATE_NAMES = {
  italia: "Italia",
  gallia: "Gallia",
  hispania: "Hispania",
  britannia: "Britannia",
  germania: "Germania",
  africa: "Africa",
  graecia: "Graecia",
  asia: "Asia Minor",
  oriens: "Oriens"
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
    <div className="w-full map-container relative overflow-hidden bg-[#1a2a3a]" style={{ height: 'calc(100vh - 60px)' }}>
      {/* Map Background Overlay - Mediterranean Sea color */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#1a3a4a] to-[#0f2a3a] pointer-events-none z-0" />
      
      {/* SVG Map */}
      <svg
        viewBox="0 0 100 100"
        className="w-full h-full relative z-10"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Background pattern - Ancient map style */}
        <defs>
          <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
            <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#2a4a5a" strokeWidth="0.1" opacity="0.3"/>
          </pattern>
          {/* Sea wave pattern */}
          <pattern id="waves" width="8" height="4" patternUnits="userSpaceOnUse">
            <path d="M0 2 Q2 0, 4 2 Q6 4, 8 2" fill="none" stroke="#1a4a6a" strokeWidth="0.2" opacity="0.3"/>
          </pattern>
        </defs>
        
        {/* Sea background */}
        <rect width="100" height="100" fill="#1a3a4a" />
        <rect width="100" height="100" fill="url(#waves)" />
        <rect width="100" height="100" fill="url(#grid)" />

        {/* State background regions - Land masses */}
        {Object.entries(territoriesByState).map(([stateId, stateTerritories]) => {
          if (stateTerritories.length === 0) return null;
          const stateColor = STATE_COLORS[stateId] || "#333";
          
          // Calculate bounding box for state
          const minX = Math.min(...stateTerritories.map(t => t.x)) - 4;
          const maxX = Math.max(...stateTerritories.map(t => t.x)) + 4;
          const minY = Math.min(...stateTerritories.map(t => t.y)) - 4;
          const maxY = Math.max(...stateTerritories.map(t => t.y)) + 4;
          
          return (
            <g key={`state-bg-${stateId}`}>
              {/* Land mass with parchment color */}
              <rect
                x={minX}
                y={minY}
                width={maxX - minX}
                height={maxY - minY}
                fill="#e8dcc4"
                opacity="0.15"
                rx="1"
              />
              {/* State color overlay */}
              <rect
                x={minX}
                y={minY}
                width={maxX - minX}
                height={maxY - minY}
                fill={stateColor}
                opacity="0.08"
                rx="1"
              />
              <text
                x={(minX + maxX) / 2}
                y={minY + 2.5}
                textAnchor="middle"
                fill={stateColor}
                fontSize="2.5"
                fontWeight="bold"
                opacity="0.7"
                style={{ fontFamily: 'Cinzel, serif' }}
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
        <h4 className="font-cinzel text-xs text-[#D4AF37] mb-2">Regioni</h4>
        <div className="grid grid-cols-3 gap-1">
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
