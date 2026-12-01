import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, apiRequest } from "@/services/api";
import { ThemeToggle } from "@/components/Theme";
import "./TelegramRegistrationPage.css";

export const TelegramRegistrationPage = () => {
  const initialized = useRef(false);
  const [token, setToken] = useState<string | null>(null);
  const [tokenReady, setTokenReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    const registrationToken = new URLSearchParams(window.location.hash.slice(1)).get("token");
    window.history.replaceState(
      window.history.state,
      document.title,
      `${window.location.pathname}${window.location.search}`,
    );
    setToken(registrationToken);
    setTokenReady(true);
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!token) {
      setError("El enlace de registro no es válido. Volvé al chat de Telegram y pedí uno nuevo.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setLoading(true);
    try {
      await apiRequest("/telegram/registrations/complete", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      setToken(null);
      setPassword("");
      setConfirmPassword("");
      setCompleted(true);
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "No se pudo completar el registro. Intentá nuevamente.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="telegram-registration-page">
      <section className="telegram-registration-card" aria-labelledby="telegram-registration-title">
        <header className="telegram-registration-header"><p className="telegram-registration-brand">Agendia</p><ThemeToggle /></header>
        {completed ? (
          <div className="telegram-registration-message">
            <h1 id="telegram-registration-title">¡Registro completo!</h1>
            <p>Tu cuenta está lista. Volvé al chat de Telegram para consultar servicios y turnos.</p>
          </div>
        ) : !tokenReady ? (
          <div className="telegram-registration-message" role="status">
            <h1 id="telegram-registration-title">Verificando enlace</h1>
            <p>Un momento, estamos preparando el formulario.</p>
          </div>
        ) : !token ? (
          <div className="telegram-registration-message">
            <h1 id="telegram-registration-title">Enlace no válido</h1>
            <p>Volvé al chat de Telegram y enviá /start para pedir un nuevo enlace.</p>
          </div>
        ) : (
          <>
            <div className="telegram-registration-message">
              <h1 id="telegram-registration-title">Creá tu contraseña</h1>
              <p>Los demás datos ya los compartiste con el bot. Este enlace es de un solo uso y vence en 30 minutos.</p>
            </div>
            <form className="telegram-registration-form" onSubmit={handleSubmit}>
              <label>
                Contraseña
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={6}
                  maxLength={50}
                  required
                  disabled={loading}
                />
              </label>
              <label>
                Repetí la contraseña
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={6}
                  maxLength={50}
                  required
                  disabled={loading}
                />
              </label>
              {error && <p className="telegram-registration-error" role="alert">{error}</p>}
              <button type="submit" disabled={loading}>
                {loading ? "Creando cuenta..." : "Finalizar registro"}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
};
