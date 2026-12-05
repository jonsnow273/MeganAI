import { useState } from "react";
import { X, User, Lock, UserPlus, LogIn, AlertCircle } from "lucide-react";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: { username: string; display_name?: string }) => void;
}

const API = "http://localhost:8000";

export function AuthModal({ isOpen, onClose, onSuccess }: Props) {
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanUsername = username.trim();
    if (!cleanUsername) {
      setError("Username is required.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);

    try {
      if (isRegister) {
        const regRes = await fetch(`${API}/api/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: cleanUsername,
            password,
            display_name: displayName.trim() || cleanUsername,
          }),
        });

        if (!regRes.ok) {
          const data = await regRes.json();
          throw new Error(data.detail || `Registration failed (${regRes.status})`);
        }
      }

      const loginRes = await fetch(`${API}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: cleanUsername,
          password,
        }),
      });

      if (!loginRes.ok) {
        const data = await loginRes.json();
        throw new Error(data.detail || `Login failed (${loginRes.status})`);
      }

      const loginData = await loginRes.json();
      localStorage.setItem("megan_token", loginData.token);
      localStorage.setItem("megan_user", JSON.stringify(loginData.user));

      onSuccess(loginData.user);
      onClose();
    } catch (err: any) {
      setError(err.message || "An authentication error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md bg-ag-sidebar border border-ag-strong rounded-2xl shadow-ag-panel overflow-hidden animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-ag-border bg-ag-panel">
          <div className="flex items-center gap-2">
            {isRegister ? (
              <UserPlus className="w-4 h-4 text-ag-accent" />
            ) : (
              <LogIn className="w-4 h-4 text-ag-accent" />
            )}
            <h2 className="text-sm font-semibold text-ag-primary">
              {isRegister ? "Create Megan Account" : "Sign In to Megan"}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-ag-muted hover:text-ag-primary hover:bg-ag-hover transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-ag-border bg-ag-canvas">
          <button
            type="button"
            onClick={() => {
              setIsRegister(false);
              setError(null);
            }}
            className={`flex-1 py-2.5 text-xs font-medium text-center border-b-2 transition-colors ${
              !isRegister
                ? "border-ag-accent text-ag-accent bg-ag-panel"
                : "border-transparent text-ag-secondary hover:text-ag-primary"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRegister(true);
              setError(null);
            }}
            className={`flex-1 py-2.5 text-xs font-medium text-center border-b-2 transition-colors ${
              isRegister
                ? "border-ag-accent text-ag-accent bg-ag-panel"
                : "border-transparent text-ag-secondary hover:text-ag-primary"
            }`}
          >
            Create Account
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl flex items-center gap-2.5 text-xs text-red-400 animate-fade-in">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-[10px] font-mono font-semibold text-ag-muted uppercase tracking-wider mb-1.5">
              Username
            </label>
            <div className="relative flex items-center">
              <User className="absolute left-3 w-4 h-4 text-ag-muted pointer-events-none" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. dev_user"
                required
                className="w-full pl-9 pr-3 py-2.5 bg-ag-canvas border border-ag-border rounded-xl text-xs text-ag-primary placeholder-ag-muted focus:border-ag-accent focus:ring-2 focus:ring-ag-accent/15 transition-all"
              />
            </div>
          </div>

          {isRegister && (
            <div>
              <label className="block text-[10px] font-mono font-semibold text-ag-muted uppercase tracking-wider mb-1.5">
                Display Name (Optional)
              </label>
              <div className="relative flex items-center">
                <User className="absolute left-3 w-4 h-4 text-ag-muted pointer-events-none" />
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Pranit"
                  className="w-full pl-9 pr-3 py-2.5 bg-ag-canvas border border-ag-border rounded-xl text-xs text-ag-primary placeholder-ag-muted focus:border-ag-accent focus:ring-2 focus:ring-ag-accent/15 transition-all"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[10px] font-mono font-semibold text-ag-muted uppercase tracking-wider mb-1.5">
              Password
            </label>
            <div className="relative flex items-center">
              <Lock className="absolute left-3 w-4 h-4 text-ag-muted pointer-events-none" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                required
                className="w-full pl-9 pr-3 py-2.5 bg-ag-canvas border border-ag-border rounded-xl text-xs text-ag-primary placeholder-ag-muted focus:border-ag-accent focus:ring-2 focus:ring-ag-accent/15 transition-all"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-ag-accent hover:bg-ag-accent-hover text-white rounded-xl text-xs font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-ag-glow-sm active:scale-[0.99]"
            >
              {loading
                ? isRegister
                  ? "Creating Account..."
                  : "Signing In..."
                : isRegister
                ? "Register & Sign In"
                : "Sign In"}
            </button>
          </div>

          <p className="text-center text-[11px] text-ag-muted pt-1">
            Accounts and session data are stored locally on your machine.
          </p>
        </form>
      </div>
    </div>
  );
}
