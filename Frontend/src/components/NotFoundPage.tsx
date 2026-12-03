import { Link } from "react-router-dom";
import { Brand } from "./Brand";
import { Icon } from "./Icon";
import { ThemeToggle } from "./Theme";
import "./NotFoundPage.css";

export const NotFoundPage = ({ centro = false, sinEnlace = false }: { centro?: boolean; sinEnlace?: boolean }) => (
  <div className="not-found-page">
    <header className="topbar">
      {centro || sinEnlace ? <Brand /> : <Link to="/" aria-label="Agendia, ir al inicio"><Brand /></Link>}
      <ThemeToggle />
    </header>
    <main className="not-found-content">
      <section className="not-found-card">
        <span className="not-found-icon" aria-hidden="true"><Icon name="calendar" size={28} /></span>
        {!sinEnlace && <span className="not-found-code">ERROR 404</span>}
        <h1>{sinEnlace ? "Accedé con el enlace de tu centro" : centro ? "No encontramos este centro" : "No encontramos esta página"}</h1>
        <p>
          {sinEnlace
            ? "Pedile al centro de estética su enlace para reservar un turno."
            : centro
            ? "El centro no existe o no está disponible. Verificá el enlace o solicitá uno nuevo al centro."
            : "La dirección puede haber cambiado o la página ya no estar disponible."}
        </p>
        {!centro && !sinEnlace && <Link to="/" className="primary-button not-found-home">
          <Icon name="home" size={18} /> Volver al inicio
        </Link>}
      </section>
    </main>
  </div>
);
