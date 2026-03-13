import { useMemo } from "react";

const PLAYER_COLORS = ["#C41E3A", "#1E90FF", "#228B22", "#FFD700", "#9932CC", "#FF8C00", "#00CED1", "#FF1493"];

const GameMap = ({ territories, players, selectedTerritory, onTerritoryClick, currentPlayerId }) => {
  // Get player color by ID
  const getPlayerColor = (ownerId) => {
    if (!ownerId) return "#5a5a5a"; // Neutral gray
    const playerIndex = players.findIndex(p => p.id === ownerId);
    return PLAYER_COLORS[playerIndex] || "#5a5a5a";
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
    <div className="w-full map-container relative overflow-hidden" style={{ height: 'calc(100vh - 60px)', backgroundColor: '#2a5a7a' }}>
      {/* Mediterranean Sea Background */}
      <div className="absolute inset-0 pointer-events-none z-0" style={{
        background: 'radial-gradient(ellipse at center, #3a7a9a 0%, #1a4a6a 50%, #0a2a4a 100%)'
      }} />
      
      {/* SVG Map */}
      <svg
        viewBox="0 0 1200 900"
        className="w-full h-full relative z-10"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Definitions */}
        <defs>
          {/* Sea wave pattern */}
          <pattern id="seaWaves" width="60" height="30" patternUnits="userSpaceOnUse">
            <path d="M0 15 Q15 5, 30 15 Q45 25, 60 15" fill="none" stroke="#4a8aaa" strokeWidth="0.8" opacity="0.3"/>
          </pattern>
          
          {/* Land texture */}
          <pattern id="landTexture" width="20" height="20" patternUnits="userSpaceOnUse">
            <rect width="20" height="20" fill="transparent"/>
            <circle cx="5" cy="5" r="0.5" fill="rgba(0,0,0,0.1)"/>
            <circle cx="15" cy="15" r="0.5" fill="rgba(0,0,0,0.1)"/>
          </pattern>
          
          {/* Glow filter for selected */}
          <filter id="selectedGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" result="coloredBlur"/>
            <feMerge>
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
          
          {/* Drop shadow for territories */}
          <filter id="dropShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="2" dy="2" stdDeviation="2" floodColor="#000" floodOpacity="0.3"/>
          </filter>
        </defs>
        
        {/* Sea background */}
        <rect width="1200" height="900" fill="#2a6a8a" />
        <rect width="1200" height="900" fill="url(#seaWaves)" />
        
        {/* "Mare Nostrum" text in the sea */}
        <text x="580" y="720" textAnchor="middle" fill="#4a9aba" fontSize="36" fontFamily="Cinzel, serif" fontStyle="italic" opacity="0.5">
          Mare Nostrum
        </text>
        
        {/* Territory paths or circles */}
        {territories.map((territory) => {
          const playerColor = getPlayerColor(territory.owner_id);
          const isSelected = selectedTerritory?.id === territory.id;
          const attackable = canAttack(territory);
          const owned = isOwned(territory);
          
          // Check if territory has path data (new format) or x,y coordinates (old format)
          const hasPath = territory.path && territory.path.length > 0;
          
          return (
            <g key={territory.id} className="territory-group">
              {hasPath ? (
                /* New format: Polygon territories */
                <>
                  <path
                    d={territory.path}
                    fill={playerColor}
                    stroke={isSelected ? "#FFD700" : attackable ? "#FF4444" : "#1a1a1a"}
                    strokeWidth={isSelected ? 5 : attackable ? 4 : 2}
                    opacity={(!selectedTerritory || isSelected || attackable || owned) ? 0.95 : 0.6}
                    filter={isSelected ? "url(#selectedGlow)" : "url(#dropShadow)"}
                    onClick={() => onTerritoryClick(territory)}
                    style={{ cursor: 'pointer', transition: 'all 0.3s ease' }}
                    className={`hover:opacity-100 ${attackable ? 'animate-pulse' : ''}`}
                    data-testid={`territory-${territory.id}`}
                  />
                  <path
                    d={territory.path}
                    fill="url(#landTexture)"
                    pointerEvents="none"
                    opacity="0.5"
                  />
                  <text
                    x={territory.labelX}
                    y={territory.labelY - 12}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="11"
                    fontWeight="bold"
                    fontFamily="Cinzel, serif"
                    pointerEvents="none"
                    style={{ textShadow: '2px 2px 3px rgba(0,0,0,0.9)' }}
                  >
                    {territory.name}
                  </text>
                  <circle
                    cx={territory.labelX}
                    cy={territory.labelY + 8}
                    r="14"
                    fill="rgba(0,0,0,0.8)"
                    stroke={playerColor}
                    strokeWidth="2.5"
                  />
                  <text
                    x={territory.labelX}
                    y={territory.labelY + 13}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="14"
                    fontWeight="bold"
                    pointerEvents="none"
                  >
                    {territory.troops}
                  </text>
                </>
              ) : (
                /* Old format: Circle territories */
                <>
                  <circle
                    cx={territory.x * 12}
                    cy={territory.y * 9}
                    r="28"
                    fill={playerColor}
                    stroke={isSelected ? "#FFD700" : attackable ? "#FF4444" : "#1a1a1a"}
                    strokeWidth={isSelected ? 4 : attackable ? 3 : 2}
                    opacity={(!selectedTerritory || isSelected || attackable || owned) ? 0.95 : 0.6}
                    filter={isSelected ? "url(#selectedGlow)" : "url(#dropShadow)"}
                    onClick={() => onTerritoryClick(territory)}
                    style={{ cursor: 'pointer', transition: 'all 0.3s ease' }}
                    className={`hover:opacity-100 ${attackable ? 'animate-pulse' : ''}`}
                    data-testid={`territory-${territory.id}`}
                  />
                  <text
                    x={territory.x * 12}
                    y={territory.y * 9 - 10}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="9"
                    fontWeight="bold"
                    fontFamily="Cinzel, serif"
                    pointerEvents="none"
                    style={{ textShadow: '1px 1px 2px rgba(0,0,0,0.9)' }}
                  >
                    {territory.name}
                  </text>
                  <text
                    x={territory.x * 12}
                    y={territory.y * 9 + 5}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="16"
                    fontWeight="bold"
                    pointerEvents="none"
                  >
                    {territory.troops}
                  </text>
                </>
              )}
            </g>
          );
        })}
        
        {/* Map title */}
        <text
          x="600"
          y="45"
          textAnchor="middle"
          fill="#D4AF37"
          fontSize="32"
          fontWeight="bold"
          fontFamily="Cinzel, serif"
          style={{ textShadow: '2px 2px 4px rgba(0,0,0,0.8)' }}
        >
          IMPERIVM ROMANVM
        </text>
        
        {/* Subtitle */}
        <text
          x="600"
          y="75"
          textAnchor="middle"
          fill="#a08050"
          fontSize="14"
          fontFamily="Cinzel, serif"
          opacity="0.8"
        >
          Da Augusto ai Severi (27 a.C. - 235 d.C.)
        </text>
      </svg>

      {/* Player Legend */}
      <div className="absolute bottom-4 left-4 hud-panel p-4" style={{ backgroundColor: 'rgba(20,20,30,0.9)', borderRadius: '8px', border: '1px solid #D4AF37' }}>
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
                <span className="text-[#A0A0A0]">{playerTerritories.length} prov.</span>
                <span className="text-[#D4AF37] font-bold">{totalTroops}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Instructions */}
      {selectedTerritory && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 px-6 py-3" style={{ backgroundColor: 'rgba(20,20,30,0.95)', borderRadius: '8px', border: '2px solid #D4AF37' }}>
          <p className="text-lg text-[#D4AF37] font-cinzel">
            Attaccando da: <span className="text-white">{selectedTerritory.name}</span>
          </p>
        </div>
      )}
    </div>
  );
};

export default GameMap;
