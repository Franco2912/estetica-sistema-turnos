import { Link } from "react-router-dom";
import { Brand } from "./Brand";
import { Icon } from "./Icon";
import { ThemeToggle } from "./Theme";
import "./NotFoundPage.css";

export const NotFoundPage = ({ centro = false }: { centro?: boolean }) => (
  <div className="not-found-page">
    <header className="topbar">
      <Link to={centro ? "/buscar/centros" : "/"} aria-label="Agendia, ir al inicio"><Brand /></Link>
      <ThemeToggle />
    </header>
    <main className="not-found-content">
      <section className="not-found-card">
        <span className="not-found-icon" aria-hidden="true"><Icon name="calendar" size={28} /></span>
        <span className="not-found-code">ERROR 404</span>
        <h1>{centro ? "No encontramos este centro" : "No encontramos esta página"}</h1>
        <p>
          {centro
            ? "El centro que buscás no existe o no está disponible. Podés buscar otro desde el inicio."
            : "La dirección puede haber cambiado o la página ya no estar disponible."}
        </p>
        <Link to={centro ? "/buscar/centros" : "/"} className="primary-button not-found-home">
          <Icon name="home" size={18} /> Volver al inicio
        </Link>
      </section>
    </main>
  </div>
);
