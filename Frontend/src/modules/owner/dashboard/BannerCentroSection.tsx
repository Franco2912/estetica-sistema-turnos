import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Icon } from "../../../components/Icon";
import "./BannerCentroSection.css";

type Centro = {
  banner_url?: string | null;
  icono_url?: string | null;
  banner_position_x?: number | null;
  banner_position_y?: number | null;
  nombre?: string;
  titulo_pagina?: string | null;
  descripcion_pagina?: string | null;
};
type Respuesta = { status?: string; data?: Centro; message?: string };
const API = import.meta.env.VITE_API_URL || "/api";
const origen = new URL(API, window.location.origin).origin;
const urlBanner = (ruta?: string | null) => ruta ? new URL(ruta, origen).href : "";
const normalizarPosicion = (valor?: number | null) =>
  Number.isFinite(valor) ? Math.min(100, Math.max(0, Number(valor))) : 50;

export const BannerCentroSection = ({
  token,
  onIconoCentroActualizado,
}: {
  token: string;
  onIconoCentroActualizado?: (url: string) => void;
}) => {
  const [actual, setActual] = useState("");
  const [iconoActual, setIconoActual] = useState("");
  const [titulo, setTitulo] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [archivoIcono, setArchivoIcono] = useState<File | null>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const iconoInputRef = useRef<HTMLInputElement>(null);
  const [vista, setVista] = useState("");
  const [vistaIcono, setVistaIcono] = useState("");
  const [errorImagen, setErrorImagen] = useState(false);
  const [errorIcono, setErrorIcono] = useState(false);
  const [posicionX, setPosicionX] = useState(50);
  const [posicionY, setPosicionY] = useState(50);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [errorArchivo, setErrorArchivo] = useState("");
  const [errorArchivoIcono, setErrorArchivoIcono] = useState("");
  const [eliminarBanner, setEliminarBanner] = useState(false);
  const [eliminarIcono, setEliminarIcono] = useState(false);
  const [mensaje, setMensaje] = useState("");

  useEffect(() => {
    let vigente = true;
    fetch(`${API}/centros/mi-centro`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async r => { const d = await r.json() as Respuesta; if (!r.ok) throw new Error(d.message || "No se pudo cargar el centro"); return d; })
      .then(d => {
        if (vigente) {
          setActual(urlBanner(d.data?.banner_url));
          setIconoActual(urlBanner(d.data?.icono_url));
          setTitulo(d.data?.titulo_pagina ?? "");
          setDescripcion(d.data?.descripcion_pagina ?? "");
          setPosicionX(normalizarPosicion(d.data?.banner_position_x));
          setPosicionY(normalizarPosicion(d.data?.banner_position_y));
        }
      })
      .catch(e => { if (vigente) setError(e instanceof Error ? e.message : "Error al cargar el banner"); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [token]);

  useEffect(() => {
    if (!archivo) { setVista(""); return; }
    const url = URL.createObjectURL(archivo);
    setVista(url);
    return () => URL.revokeObjectURL(url);
  }, [archivo]);

  useEffect(() => {
    if (!archivoIcono) { setVistaIcono(""); return; }
    const url = URL.createObjectURL(archivoIcono);
    setVistaIcono(url);
    return () => URL.revokeObjectURL(url);
  }, [archivoIcono]);

  const validarImagen = (file: File) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      return "Elegí una imagen JPG, PNG o WebP.";
    }
    if (file.size > 5 * 1024 * 1024) {
      return "La imagen supera el límite de 5 MB. Seleccioná una imagen más liviana.";
    }
    return "";
  };

  const elegir = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setError(""); setMensaje("");
    setErrorArchivo("");
    if (!file) return;
    const mensajeError = validarImagen(file);
    if (mensajeError) { setErrorArchivo(mensajeError); e.target.value = ""; return; }
    setErrorImagen(false);
    setEliminarBanner(false);
    setArchivo(file);
  };

  const elegirIcono = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setError(""); setMensaje("");
    setErrorArchivoIcono("");
    if (!file) return;
    const mensajeError = validarImagen(file);
    if (mensajeError) { setErrorArchivoIcono(mensajeError); e.target.value = ""; return; }
    setErrorIcono(false);
    setEliminarIcono(false);
    setArchivoIcono(file);
  };

  const guardar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (guardando) return;
    setGuardando(true); setError(""); setMensaje("");
    try {
      const datos = new FormData();
      if (archivo) datos.append("banner", archivo);
      if (archivoIcono) datos.append("icono", archivoIcono);
      if (eliminarBanner) datos.append("eliminar_banner", "true");
      if (eliminarIcono) datos.append("eliminar_icono", "true");
      datos.append("titulo_pagina", titulo.trim());
      datos.append("descripcion_pagina", descripcion.trim());
      datos.append("banner_position_x", String(posicionX));
      datos.append("banner_position_y", String(posicionY));
      const respuesta = await fetch(`${API}/centros/mi-centro/configuracion`, {
        method: "PATCH", headers: { Authorization: `Bearer ${token}` }, body: datos,
      });
      const resultado = await respuesta.json() as Respuesta;
      if (!respuesta.ok) throw new Error(resultado.message || "No se pudo guardar el banner.");
      // Recuperar la ruta persistida del centro para evitar mostrar solo la vista previa.
      const centroRespuesta = await fetch(`${API}/centros/mi-centro`, { headers: { Authorization: `Bearer ${token}` } });
      const centro = await centroRespuesta.json() as Respuesta;
      if (!centroRespuesta.ok) throw new Error(centro.message || "Se guardó, pero no se pudo actualizar la vista previa.");
      setActual(centro.data?.banner_url ? urlBanner(centro.data.banner_url) + `?v=${Date.now()}` : "");
      const iconoPersistido = centro.data?.icono_url
        ? urlBanner(centro.data.icono_url) + `?v=${Date.now()}`
        : "";
      setIconoActual(iconoPersistido);
      onIconoCentroActualizado?.(iconoPersistido);
      setTitulo(centro.data?.titulo_pagina ?? "");
      setDescripcion(centro.data?.descripcion_pagina ?? "");
      setPosicionX(normalizarPosicion(centro.data?.banner_position_x));
      setPosicionY(normalizarPosicion(centro.data?.banner_position_y));
      setErrorImagen(false);
      setErrorIcono(false);
      setErrorArchivo("");
      setErrorArchivoIcono("");
      setEliminarBanner(false);
      setEliminarIcono(false);
      setArchivo(null);
      setArchivoIcono(null);
      if (bannerInputRef.current) bannerInputRef.current.value = "";
      if (iconoInputRef.current) iconoInputRef.current.value = "";
      setMensaje("Personalización guardada correctamente. Ya está disponible en la página pública.");
    } catch (e) { setError(e instanceof Error ? e.message : "Error al guardar el banner."); }
    finally { setGuardando(false); }
  };

  return (
    <section className="panel admin-form-panel banner-customization-panel">
      <form className="admin-form" onSubmit={guardar}>
        <h3>Identidad visual del centro</h3>
        <p>Personalizá el icono del centro y el banner que ven tus clientes. Formatos JPG, PNG o WebP; máximo 5 MB por imagen.</p>
        <div className="center-icon-editor">
          <div>
            <strong>Icono del centro</strong>
            <small>Se muestra junto al nombre de tu centro en la página pública.</small>
          </div>
          <div className="center-icon-preview">
            {(vistaIcono || (!eliminarIcono && iconoActual)) && !errorIcono
              ? <img
                  src={vistaIcono || iconoActual}
                  alt="Vista previa del icono del centro"
                  onError={() => setErrorIcono(true)}
                />
              : <Icon name="sparkle" size={30} />}
          </div>
          {errorIcono && (
            <p role="alert" className="banner-preview-placeholder">
              No se pudo cargar el icono guardado. Seleccioná una imagen nueva para reemplazarlo.
            </p>
          )}
          <label>
            <span>Seleccionar icono</span>
            <input ref={iconoInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={elegirIcono} />
          </label>
          {errorArchivoIcono && <p role="alert" className="banner-upload-warning">{errorArchivoIcono}</p>}
          {!eliminarIcono && (archivoIcono || iconoActual) && (
            <button type="button" className="table-btn" onClick={() => {
              setArchivoIcono(null);
              setEliminarIcono(true);
              setErrorIcono(false);
              setErrorArchivoIcono("");
              setMensaje("");
              if (iconoInputRef.current) iconoInputRef.current.value = "";
            }} disabled={guardando}>
              Eliminar imagen y usar la predeterminada
            </button>
          )}
          {eliminarIcono && <small className="banner-default-note">Se usará el icono predeterminado al guardar.</small>}
        </div>
        <h4>Banner de la página pública</h4>
        <p>La vista previa se actualiza al mover los rangos horizontal y vertical.</p>
        {cargando ? <p>Cargando banner...</p> : (
          <div className="banner-preview-frame">
            {eliminarBanner
              ? <p className="banner-preview-placeholder">Se usará la imagen predeterminada en tu página pública.</p>
              : (vista || actual) && !errorImagen
              ? <img
                  src={vista || actual}
                  alt="Vista previa del banner del centro"
                  style={{ objectPosition: `${posicionX}% ${posicionY}%` }}
                  onError={() => setErrorImagen(true)}
                />
              : (
                <p role={errorImagen ? "alert" : undefined} className="banner-preview-placeholder">
                  {errorImagen
                    ? "No se pudo cargar el banner guardado. Seleccioná una imagen nueva para reemplazarlo."
                    : "Todavía no hay un banner cargado."}
                </p>
              )}
          </div>
        )}
        {!cargando && !eliminarBanner && (vista || actual) && !errorImagen && (
          <div className="banner-position-controls">
            <div className="banner-position-heading">
              <span>
                <strong>Encuadre de la imagen</strong>
                <small>Ajustá el foco manualmente; la vista previa cambia en el momento.</small>
              </span>
              <button
                type="button"
                className="table-btn"
                onClick={() => {
                  setPosicionX(50);
                  setPosicionY(50);
                }}
              >
                Centrar automáticamente
              </button>
            </div>
            <div className="banner-position-sliders">
              <label>
                <span>Horizontal <output>{posicionX}%</output></span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={posicionX}
                  onChange={(e) => setPosicionX(Number(e.target.value))}
                  aria-label="Encuadre horizontal del banner"
                />
              </label>
              <label>
                <span>Vertical <output>{posicionY}%</output></span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={posicionY}
                  onChange={(e) => setPosicionY(Number(e.target.value))}
                  aria-label="Encuadre vertical del banner"
                />
              </label>
            </div>
          </div>
        )}
        <label style={{ display: "block", marginTop: 16 }}>
          <span>Seleccionar imagen</span>
          <input ref={bannerInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={elegir} />
        </label>
        {errorArchivo && <p role="alert" className="banner-upload-warning">{errorArchivo}</p>}
        <label style={{ display: "block", marginTop: 16 }}>
          <span>Título principal de tu página</span>
          <input type="text" maxLength={150} value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Ej.: Tu próximo gran corte empieza acá" />
        </label>
        <label style={{ display: "block", marginTop: 16 }}>
          <span>Descripción / presentación del negocio</span>
          <textarea rows={4} maxLength={2000} value={descripcion} onChange={e => setDescripcion(e.target.value)} placeholder="Contales a tus clientes qué hace especial a tu negocio..." />
          <small>{descripcion.length}/2000 caracteres</small>
        </label>
        {error && <p role="alert" style={{ color: "#b94f3e" }}>{error}</p>}
        {mensaje && <p role="status" style={{ color: "#26794d" }}>{mensaje}</p>}
        <div className="form-footer" style={{ display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 20 }}>
          {!eliminarBanner && (archivo || actual) && <button type="button" className="table-btn" onClick={() => {
            setArchivo(null);
            setEliminarBanner(true);
            setErrorImagen(false);
            setErrorArchivo("");
            setMensaje("");
            if (bannerInputRef.current) bannerInputRef.current.value = "";
          }} disabled={guardando}>Eliminar imagen y usar la predeterminada</button>}
          {eliminarBanner && <small className="banner-default-note">Se usará la imagen predeterminada al guardar.</small>}
          <button type="submit" className="primary-button" disabled={guardando}>{guardando ? "Guardando..." : "Guardar personalización"}</button>
        </div>
      </form>
    </section>
  );
};
