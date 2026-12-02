export const serviceIconOptions = [
  { value: null, label: "Automático" },
  { value: "facial", label: "Rostro" },
  { value: "manicure", label: "Manicura" },
  { value: "massage", label: "Masaje" },
  { value: "hair", label: "Cabello" },
  { value: "services", label: "General" },
] as const;

export type ServiceIcon = Exclude<
  (typeof serviceIconOptions)[number]["value"],
  null
>;
