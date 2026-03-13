import { useMemo } from "react";

const PLAYER_COLORS = ["#C41E3A", "#1E90FF", "#228B22", "#FFD700", "#9932CC", "#FF8C00", "#00CED1", "#FF1493"];

const GameMap = ({ territories, players, selectedTerritory, onTerritoryClick, currentPlayerId }) => {
  // Get player color by ID
  const getPlayerColor = (ownerId) => {
    if (!ownerId) return "#4a4a4a"; // Neutral gray
    const playerIndex = players.findIndex(p => p.id === ownerId);
    return PLAYER_COLORS[playerIndex] || "#4a4a4a";
  };

  // Check if a territory is adjacent to the selected one
  const isAdjacent = (territory) => {
    if (!selectedTerritory) return false;
    return selectedTerritory.adjacent?.includes(territory.id);
  };

  // Check if territory belongs to current player
  const isOwned = (territory) => {
    return territory.owner_id === currentPlayerId;
  };

  // Check if territory can be attacked (adjacent enemy territory)
  const canAttack = (territory) => {
    if (!selectedTerritory) return false;
    return isAdjacent(territory) && !isOwned(territory);
  };

  return (
    <div className="w-full map-container relative overflow-hidden" style={{ height: 'calc(100vh - 60px)', backgroundColor: '#1a3a5c' }}>
      {/* Mediterranean Sea Background */}
      <div className="absolute inset-0 pointer-events-none z-0" style={{
        background: 'linear-gradient(180deg, #1a3a5c 0%, #0f2a4a 50%, #1a3a5c 100%)'
      }} />
      
      {/* SVG Map */}
      <svg
        viewBox="0 0 1000 600"
        className="w-full h-full relative z-10"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Definitions */}
        <defs>
          {/* Sea pattern */}
          <pattern id="seaPattern" width="30" height="30" patternUnits="userSpaceOnUse">
            <path d="M0 15 Q7.5 10, 15 15 Q22.5 20, 30 15" fill="none" stroke="#2a4a6a" strokeWidth="0.5" opacity="0.3"/>
          </pattern>
          
          {/* Glow filter for selected */}
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
            <feMerge>
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
          
          {/* Pulse animation for attackable */}
          <filter id="pulse">
            <feGaussianBlur stdDeviation="2" result="blur"/>
            <feMerge>
              <feMergeNode in="blur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>
        
        {/* Sea background */}
        <rect width="1000" height="600" fill="#1a3a5c" />
        <rect width="1000" height="600" fill="url(#seaPattern)" />
        
        {/* Territory paths */}
        {territories.map((territory) => {
          const playerColor = getPlayerColor(territory.owner_id);
          const isSelected = selectedTerritory?.id === territory.id;
          const attackable = canAttack(territory);
          const owned = isOwned(territory);
          
          return (
            <g key={territory.id} className="territory-group">
              {/* Territory shape */}
              <path
                d={territory.path}
                fill={playerColor}
                stroke={isSelected ? "#FFD700" : attackable ? "#FF4444" : "#2a2a2a"}
                strokeWidth={isSelected ? 4 : attackable ? 3 : 1.5}
                opacity={(!selectedTerritory || isSelected || attackable || owned) ? 0.9 : 0.5}
                filter={isSelected ? "url(#glow)" : attackable ? "url(#pulse)" : "none"}
                onClick={() => onTerritoryClick(territory)}
                style={{ 
                  cursor: 'pointer',
                  transition: 'all 0.3s ease'
                }}
                className={`hover:opacity-100 ${attackable ? 'animate-pulse' : ''}`}
                data-testid={`territory-${territory.id}`}
              />
              
              {/* Territory border highlight */}
              <path
                d={territory.path}
                fill="none"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="1"
                pointerEvents="none"
              />
              
              {/* Territory name and troops */}
              <text
                x={territory.labelX}
                y={territory.labelY - 8}
                textAnchor="middle"
                fill="#ffffff"
                fontSize="10"
                fontWeight="bold"
                fontFamily="Cinzel, serif"
                pointerEvents="none"
                style={{ 
                  textShadow: '1px 1px 2px rgba(0,0,0,0.8)',
                  letterSpacing: '0.5px'
                }}
              >
                {territory.name}
              </text>
              
              {/* Troop count */}
              <circle
                cx={territory.labelX}
                cy={territory.labelY + 8}
                r="12"
                fill="rgba(0,0,0,0.7)"
                stroke={playerColor}
                strokeWidth="2"
              />
              <text
                x={territory.labelX}
                y={territory.labelY + 13}
                textAnchor="middle"
                fill="#ffffff"
                fontSize="12"
                fontWeight="bold"
                pointerEvents="none"
              >
                {territory.troops}
              </text>
            </g>
          );
        })}
        
        {/* Map title */}
        <text
          x="500"
          y="30"
          textAnchor="middle"
          fill="#D4AF37"
          fontSize="24"
          fontWeight="bold"
          fontFamily="Cinzel, serif"
          opacity="0.8"
        >
          MARE NOSTRUM
        </text>
      </svg>

      {/* Player Legend */}
      <div className="absolute bottom-4 left-4 hud-panel p-3">
        <h4 className="font-cinzel text-xs text-[#D4AF37] mb-2">Giocatori</h4>
        <div className="space-y-1">
          {players.map((player, index) => (
            <div key={player.id} className="flex items-center gap-2 text-xs">
              <div 
                className="w-3 h-3 rounded-sm"
                style={{ backgroundColor: PLAYER_COLORS[index] }}
              />
              <span className="text-[#E0E0E0]">{player.username}</span>
              <span className="text-[#A0A0A0] ml-auto">
                {territories.filter(t => t.owner_id === player.id).length}
              </span>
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
