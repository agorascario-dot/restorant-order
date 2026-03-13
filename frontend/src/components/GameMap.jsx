import { useMemo } from "react";

const PLAYER_COLORS = ["#C41E3A", "#1E90FF", "#228B22", "#FFD700", "#9932CC", "#FF8C00", "#00CED1", "#FF1493"];

// URL della mappa reale
const MAP_IMAGE_URL = "https://customer-assets.emergentagent.com/job_17903550-263f-441a-8403-70e745c7f9ed/artifacts/xuplssfl_lauracanali.jpg";

const GameMap = ({ territories, players, selectedTerritory, onTerritoryClick, currentPlayerId }) => {
  // Get player color by ID
  const getPlayerColor = (ownerId) => {
    if (!ownerId) return "transparent";
    const playerIndex = players.findIndex(p => p.id === ownerId);
    return PLAYER_COLORS[playerIndex] || "transparent";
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

  // Check if territory can be attacked
  const canAttack = (territory) => {
    if (!selectedTerritory) return false;
    return isAdjacent(territory) && !isOwned(territory);
  };

  return (
    <div className="w-full map-container relative overflow-hidden" style={{ height: 'calc(100vh - 60px)' }}>
      {/* Real Map Image as Background */}
      <img 
        src={MAP_IMAGE_URL} 
        alt="Mappa Impero Romano"
        className="absolute inset-0 w-full h-full object-contain"
        style={{ backgroundColor: '#1a2a3a' }}
      />
      
      {/* SVG Overlay for clickable territories */}
      <svg
        viewBox="0 0 1200 850"
        className="absolute inset-0 w-full h-full"
        preserveAspectRatio="xMidYMid meet"
        style={{ pointerEvents: 'none' }}
      >
        <defs>
          {/* Glow filter for selected */}
          <filter id="selectedGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
            <feMerge>
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>
        
        {/* Territory overlays */}
        {territories.map((territory) => {
          const playerColor = getPlayerColor(territory.owner_id);
          const isSelected = selectedTerritory?.id === territory.id;
          const attackable = canAttack(territory);
          const owned = isOwned(territory);
          const hasPath = territory.path && territory.path.length > 0;
          
          if (!hasPath) {
            // Fallback for old format - show circle
            return (
              <g key={territory.id}>
                <circle
                  cx={territory.x * 12}
                  cy={territory.y * 8.5}
                  r="25"
                  fill={playerColor}
                  fillOpacity="0.6"
                  stroke={isSelected ? "#FFD700" : attackable ? "#FF0000" : playerColor}
                  strokeWidth={isSelected ? 4 : attackable ? 3 : 2}
                  onClick={() => onTerritoryClick(territory)}
                  style={{ cursor: 'pointer', pointerEvents: 'all' }}
                  className={attackable ? 'animate-pulse' : ''}
                  data-testid={`territory-${territory.id}`}
                />
                <text
                  x={territory.x * 12}
                  y={territory.y * 8.5 + 5}
                  textAnchor="middle"
                  fill="#fff"
                  fontSize="14"
                  fontWeight="bold"
                  style={{ textShadow: '2px 2px 2px #000', pointerEvents: 'none' }}
                >
                  {territory.troops}
                </text>
              </g>
            );
          }
          
          return (
            <g key={territory.id}>
              {/* Territory area - colored overlay */}
              <path
                d={territory.path}
                fill={playerColor}
                fillOpacity={territory.owner_id ? 0.45 : 0}
                stroke={isSelected ? "#FFD700" : attackable ? "#FF0000" : "transparent"}
                strokeWidth={isSelected ? 4 : attackable ? 3 : 0}
                filter={isSelected ? "url(#selectedGlow)" : "none"}
                onClick={() => onTerritoryClick(territory)}
                style={{ cursor: 'pointer', pointerEvents: 'all', transition: 'all 0.3s' }}
                className={attackable ? 'animate-pulse' : ''}
                data-testid={`territory-${territory.id}`}
              />
              
              {/* Troop count badge */}
              <circle
                cx={territory.labelX}
                cy={territory.labelY}
                r="18"
                fill="rgba(0,0,0,0.85)"
                stroke={playerColor || "#888"}
                strokeWidth="3"
                style={{ pointerEvents: 'none' }}
              />
              <text
                x={territory.labelX}
                y={territory.labelY + 6}
                textAnchor="middle"
                fill="#ffffff"
                fontSize="16"
                fontWeight="bold"
                style={{ pointerEvents: 'none' }}
              >
                {territory.troops}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Player Legend */}
      <div className="absolute bottom-4 left-4 p-4 rounded-lg" style={{ backgroundColor: 'rgba(20,20,30,0.95)', border: '2px solid #D4AF37' }}>
        <h4 className="font-cinzel text-sm text-[#D4AF37] mb-3 border-b border-[#D4AF37] pb-2">Giocatori</h4>
        <div className="space-y-2">
          {players.map((player, index) => {
            const playerTerritories = territories.filter(t => t.owner_id === player.id);
            const totalTroops = playerTerritories.reduce((sum, t) => sum + t.troops, 0);
            return (
              <div key={player.id} className="flex items-center gap-3 text-sm">
                <div 
                  className="w-4 h-4 rounded"
                  style={{ backgroundColor: PLAYER_COLORS[index], border: '1px solid rgba(255,255,255,0.3)' }}
                />
                <span className="text-[#E0E0E0] flex-1">{player.username}</span>
                <span className="text-[#A0A0A0]">{playerTerritories.length}</span>
                <span className="text-[#D4AF37] font-bold">{totalTroops}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Attack indicator */}
      {selectedTerritory && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 px-6 py-3 rounded-lg" style={{ backgroundColor: 'rgba(20,20,30,0.95)', border: '2px solid #D4AF37' }}>
          <p className="text-lg text-[#D4AF37] font-cinzel">
            Attaccando da: <span className="text-white">{selectedTerritory.name}</span>
          </p>
        </div>
      )}
    </div>
  );
};

export default GameMap;
