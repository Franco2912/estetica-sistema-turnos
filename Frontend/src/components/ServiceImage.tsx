import { Icon } from "./Icon";
import type { ServiceIcon } from "../constants/serviceIcons";

const serviceImageRules = [
  { keywords: ["masaje"], image: "massage" },
  { keywords: ["manicura", "manicuria", "manicure", "unas"], image: "manicure" },
  { keywords: ["peluqueria", "corte", "brushing", "cabello", "pelo"], image: "hair" },
  { keywords: ["facial", "limpieza facial", "peeling", "hidratacion"], image: "facial" },
];

export function ServiceImage({
  name,
  icono,
}: {
  name?: string;
  icono?: ServiceIcon | null;
}) {
  const normalized = name?.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  const image = icono === "services"
    ? undefined
    : icono ?? (normalized
      ? serviceImageRules.find(({ keywords }) => keywords.some((keyword) => normalized.includes(keyword)))?.image
      : undefined);
  return (
    <span className={`service-icon${image ? " service-icon-image" : ""}`} aria-hidden="true">
      {image ? (
        <>
          <img className="service-image-light" src={`/service-icons/${image}-light.jpg`} alt="" width="104" height="104" />
          <img className="service-image-dark" src={`/service-icons/${image}-dark.jpg`} alt="" width="104" height="104" />
        </>
      ) : <Icon name="services" />}
    </span>
  );
}
