import { Icon } from "./Icon";

export const TelegramAssistantLink = () => (
  <a
    className="telegram-assistant-link"
    href="https://t.me/asistente_estetica_bot"
    target="_blank"
    rel="noopener noreferrer"
    aria-label="Abrir asistente en Telegram (se abre en una pestaña nueva)"
  >
    <Icon name="sparkle" size={20} />
    <span>Asistente en Telegram</span>
  </a>
);
