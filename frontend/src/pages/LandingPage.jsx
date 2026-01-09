import { useNavigate } from "react-router-dom";
import { useAuth } from "@/App";
import { Swords, Shield, Scroll, Trophy, Users, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";

const LandingPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const handlePlay = () => {
    if (user) {
      navigate("/lobby");
    } else {
      navigate("/auth");
    }
  };

  return (
    <div className="min-h-screen hero-bg relative overflow-hidden">
      {/* Floating particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(20)].map((_, i) => (
          <div
            key={i}
            className="dust-particle"
            style={{
              left: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 10}s`,
              animationDuration: `${10 + Math.random() * 10}s`
            }}
          />
        ))}
      </div>

      {/* Header */}
      <header className="relative z-10 p-6 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <Crown className="w-8 h-8 text-[#D4AF37]" />
          <span className="font-cinzel text-xl text-[#D4AF37]">Imperium Trivia</span>
        </div>
        {user ? (
          <div className="flex items-center gap-4">
            <span className="text-[#A0A0A0]">Ave, <span className="text-[#D4AF37]">{user.username}</span></span>
            <Button
              onClick={() => navigate("/lobby")}
              className="btn-gold"
              data-testid="enter-lobby-btn"
            >
              Entra
            </Button>
          </div>
        ) : (
          <Button
            onClick={() => navigate("/auth")}
            className="btn-gold"
            data-testid="login-btn"
          >
            Accedi
          </Button>
        )}
      </header>

      {/* Hero Section */}
      <main className="relative z-10 flex flex-col items-center justify-center min-h-[80vh] px-6 text-center">
        <div className="animate-slide-up">
          <h1 className="font-cinzel text-5xl sm:text-6xl lg:text-7xl font-bold mb-4">
            <span className="text-gold-gradient">IMPERIUM</span>
            <br />
            <span className="text-[#F2F2F2]">TRIVIA</span>
          </h1>
          
          <p className="font-lato text-lg sm:text-xl text-[#A0A0A0] max-w-2xl mx-auto mb-8 leading-relaxed">
            Conquista territori, sfida i tuoi avversari con domande di cultura generale.
            <br />
            <span className="text-[#D4AF37]">La conoscenza è potere.</span>
          </p>

          <Button
            onClick={handlePlay}
            className="btn-imperial text-lg px-10 py-4 glow-red"
            data-testid="play-now-btn"
          >
            <Swords className="w-5 h-5 mr-2" />
            Gioca Ora
          </Button>
        </div>

        {/* Features */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-20 max-w-5xl animate-fade-in" style={{ animationDelay: "0.3s" }}>
          <FeatureCard
            icon={<Swords className="w-8 h-8" />}
            title="Strategia"
            description="Conquista territori nemici rispondendo alle domande"
          />
          <FeatureCard
            icon={<Scroll className="w-8 h-8" />}
            title="Conoscenza"
            description="Due modalità: cultura generale o domande per bambini"
          />
          <FeatureCard
            icon={<Users className="w-8 h-8" />}
            title="Multiplayer"
            description="Da 2 a 8 giocatori, locale o online"
          />
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 text-center py-8 text-[#666]">
        <p className="font-lato text-sm">
          Gloria Romae • MMXXV
        </p>
      </footer>
    </div>
  );
};

const FeatureCard = ({ icon, title, description }) => (
  <div className="card-roman p-6 text-center group hover:border-[#D4AF37] transition-colors duration-300">
    <div className="text-[#D4AF37] mb-4 flex justify-center group-hover:scale-110 transition-transform duration-300">
      {icon}
    </div>
    <h3 className="font-cinzel text-xl text-[#F2F2F2] mb-2">{title}</h3>
    <p className="font-lato text-[#A0A0A0] text-sm">{description}</p>
  </div>
);

export default LandingPage;
