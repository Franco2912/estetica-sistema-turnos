import { useEffect, useState } from "react";
import { Icon } from "./Icon"; // ajustá la ruta según tu carpeta

interface TenantBrandProps {
  name: string;
  logoUrl?: string;
}

export const TenantBrand = ({ name, logoUrl }: TenantBrandProps) => {
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    setLogoError(false);
  }, [logoUrl]);

  return (
    <div className="tenant-brand">
      {logoUrl && !logoError ? (
        <img src={logoUrl} alt="" aria-hidden="true" className="tenant-logo" onError={() => setLogoError(true)} />
      ) : (
        <span className="tenant-mark" aria-hidden="true">
          <Icon name="sparkle" size={16} />
        </span>
      )}
      <span className="tenant-name">{name}</span>
    </div>
  );
};