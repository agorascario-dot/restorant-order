import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/App";
import { toast } from "sonner";
import { Crown, ArrowLeft, User, Mail, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const API_URL = process.env.REACT_APP_BACKEND_URL;

const AuthPage = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [loading, setLoading] = useState(false);

  // Login form
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Register form
  const [registerUsername, setRegisterUsername] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword })
      });

      const data = await response.json();

      if (response.ok) {
        login(data.token, data.user);
        toast.success("Ave! Benvenuto nell'Impero!");
        navigate("/lobby");
      } else {
        toast.error(data.detail || "Credenziali non valide");
      }
    } catch (error) {
      toast.error("Errore di connessione al server");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: registerUsername,
          email: registerEmail,
          password: registerPassword
        })
      });

      const data = await response.json();

      if (response.ok) {
        login(data.token, data.user);
        toast.success("Benvenuto nell'Impero, nuovo cittadino!");
        navigate("/lobby");
      } else {
        toast.error(data.detail || "Registrazione fallita");
      }
    } catch (error) {
      toast.error("Errore di connessione al server");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen hero-bg flex flex-col">
      {/* Header */}
      <header className="p-6">
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-2 text-[#A0A0A0] hover:text-[#D4AF37] transition-colors"
          data-testid="back-btn"
        >
          <ArrowLeft className="w-5 h-5" />
          <span>Torna indietro</span>
        </button>
      </header>

      {/* Auth Form */}
      <main className="flex-1 flex items-center justify-center px-6 pb-12">
        <div className="card-roman w-full max-w-md p-8 animate-scale-in">
          {/* Logo */}
          <div className="text-center mb-8">
            <Crown className="w-12 h-12 text-[#D4AF37] mx-auto mb-4" />
            <h1 className="font-cinzel text-2xl text-gold-gradient">Imperium Trivia</h1>
          </div>

          <Tabs defaultValue="login" className="w-full">
            <TabsList className="grid w-full grid-cols-2 bg-[#1A1A1A] border border-[#3A3A3A]">
              <TabsTrigger 
                value="login" 
                className="font-cinzel data-[state=active]:bg-[#8B0000] data-[state=active]:text-white"
                data-testid="login-tab"
              >
                Accedi
              </TabsTrigger>
              <TabsTrigger 
                value="register" 
                className="font-cinzel data-[state=active]:bg-[#8B0000] data-[state=active]:text-white"
                data-testid="register-tab"
              >
                Registrati
              </TabsTrigger>
            </TabsList>

            {/* Login Tab */}
            <TabsContent value="login" className="mt-6">
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="login-email" className="text-[#A0A0A0]">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#666]" />
                    <Input
                      id="login-email"
                      type="email"
                      placeholder="imperator@roma.it"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      className="input-roman pl-10"
                      required
                      data-testid="login-email"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="login-password" className="text-[#A0A0A0]">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#666]" />
                    <Input
                      id="login-password"
                      type="password"
                      placeholder="••••••••"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="input-roman pl-10"
                      required
                      data-testid="login-password"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  className="btn-imperial w-full mt-6"
                  disabled={loading}
                  data-testid="login-submit"
                >
                  {loading ? <div className="spinner w-5 h-5"></div> : "Accedi"}
                </Button>
              </form>
            </TabsContent>

            {/* Register Tab */}
            <TabsContent value="register" className="mt-6">
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="register-username" className="text-[#A0A0A0]">Nome da gladiatore</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#666]" />
                    <Input
                      id="register-username"
                      type="text"
                      placeholder="Maximus"
                      value={registerUsername}
                      onChange={(e) => setRegisterUsername(e.target.value)}
                      className="input-roman pl-10"
                      required
                      data-testid="register-username"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="register-email" className="text-[#A0A0A0]">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#666]" />
                    <Input
                      id="register-email"
                      type="email"
                      placeholder="imperator@roma.it"
                      value={registerEmail}
                      onChange={(e) => setRegisterEmail(e.target.value)}
                      className="input-roman pl-10"
                      required
                      data-testid="register-email"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="register-password" className="text-[#A0A0A0]">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#666]" />
                    <Input
                      id="register-password"
                      type="password"
                      placeholder="••••••••"
                      value={registerPassword}
                      onChange={(e) => setRegisterPassword(e.target.value)}
                      className="input-roman pl-10"
                      minLength={6}
                      required
                      data-testid="register-password"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  className="btn-imperial w-full mt-6"
                  disabled={loading}
                  data-testid="register-submit"
                >
                  {loading ? <div className="spinner w-5 h-5"></div> : "Unisciti all'Impero"}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
};

export default AuthPage;
