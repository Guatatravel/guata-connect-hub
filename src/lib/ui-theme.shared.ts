/** Presets de cor do menu lateral — personalização por agência + padrão Guatá. */

export const SIDEBAR_PRESETS = {
  black: { label: "Preto", swatch: "#18181B" },
  blue: { label: "Azul", swatch: "#1E3A8A" },
  teal: { label: "Teal", swatch: "#134E4A" },
  green: { label: "Verde", swatch: "#14532D" },
  indigo: { label: "Índigo", swatch: "#312E81" },
} as const;

export type SidebarPreset = keyof typeof SIDEBAR_PRESETS;

export const SIDEBAR_PRESET_KEYS = Object.keys(SIDEBAR_PRESETS) as SidebarPreset[];

export function isSidebarPreset(v: unknown): v is SidebarPreset {
  return typeof v === "string" && v in SIDEBAR_PRESETS;
}

export const DEFAULT_SIDEBAR_PRESET: SidebarPreset = "black";
