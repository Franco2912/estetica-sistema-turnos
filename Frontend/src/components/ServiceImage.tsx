import { Icon } from "./Icon";

const serviceImages = new Map([
  ["limpieza facial", "facial"],
  ["masaje", "massage"],
  ["masajes", "massage"],
  ["manicuria", "manicure"],
  ["corte & brushing", "hair"],
  ["peluqueria", "hair"],
]);

export function ServiceImage({ name }: { name?: string }) {
  const normalized = name?.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  const image = normalized ? serviceImages.get(normalized) : undefined;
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
