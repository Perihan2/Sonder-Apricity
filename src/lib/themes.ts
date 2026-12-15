export interface AppTheme {
  id: string;
  name: string;
  subtitle: string;
  isDark: boolean;
  swatches: [string, string, string];
  vars: {
    bg: string;
    card: string;
    border: string;
    accent: string;
    accentHover: string;
    accentText: string;
    secondary: string;
    highlight: string;
    terracotta: string;
    textMain: string;
    textMuted: string;
  };
}

export const APP_THEMES: AppTheme[] = [
  {
    id: "sonder-ivory",
    name: "Sonder Ivory",
    subtitle: "Parchment Cream & Oxblood",
    isDark: false,
    swatches: ["#FAF5ED", "#4A0E12", "#E5B869"],
    vars: {
      bg: "#FAF5ED",
      card: "#FFFFFF",
      border: "#E8DEC8",
      accent: "#4A0E12",
      accentHover: "#370A0D",
      accentText: "#FAF5ED",
      secondary: "#9BB5C4",
      highlight: "#E5B869",
      terracotta: "#C29577",
      textMain: "#2C241E",
      textMuted: "#6B5B52",
    },
  },
  {
    id: "midnight-library",
    name: "Midnight Library",
    subtitle: "Dark Academia & Butter Gold",
    isDark: true,
    swatches: ["#161412", "#E5B869", "#C29577"],
    vars: {
      bg: "#161412",
      card: "#201D1A",
      border: "#3D352E",
      accent: "#E5B869",
      accentHover: "#F0CB7E",
      accentText: "#161412",
      secondary: "#89A4B2",
      highlight: "#D4A355",
      terracotta: "#B08265",
      textMain: "#F4EFEA",
      textMuted: "#B5A89E",
    },
  },
  {
    id: "botanical-sage",
    name: "Botanical Sage",
    subtitle: "Eucalyptus Mist & Deep Moss",
    isDark: false,
    swatches: ["#F1F5EF", "#24422E", "#A3B899"],
    vars: {
      bg: "#F1F5EF",
      card: "#FFFFFF",
      border: "#D4E0CE",
      accent: "#24422E",
      accentHover: "#1A3122",
      accentText: "#F1F5EF",
      secondary: "#9BB5C4",
      highlight: "#C7A95A",
      terracotta: "#7D9B76",
      textMain: "#1E2B22",
      textMuted: "#54695A",
    },
  },
  {
    id: "oxford-parchment",
    name: "Oxford Parchment",
    subtitle: "Antique Linen & Navy Ink",
    isDark: false,
    swatches: ["#F6F2E9", "#1E3250", "#C59B5F"],
    vars: {
      bg: "#F6F2E9",
      card: "#FFFDF9",
      border: "#DFD6C3",
      accent: "#1E3250",
      accentHover: "#14233A",
      accentText: "#F6F2E9",
      secondary: "#7F9BB3",
      highlight: "#C59B5F",
      terracotta: "#9E8266",
      textMain: "#1B2330",
      textMuted: "#5A6372",
    },
  },
  {
    id: "dusty-rose",
    name: "Dusty Rose Atelier",
    subtitle: "Blush Cream & Plum Wine",
    isDark: false,
    swatches: ["#FAF2F2", "#5D1B2A", "#D9A7A0"],
    vars: {
      bg: "#FAF2F2",
      card: "#FFFFFF",
      border: "#EAD6D6",
      accent: "#5D1B2A",
      accentHover: "#45131E",
      accentText: "#FAF2F2",
      secondary: "#B3A7C4",
      highlight: "#D9A76C",
      terracotta: "#B88484",
      textMain: "#2D1E22",
      textMuted: "#6F585E",
    },
  },
  {
    id: "nordic-mist",
    name: "Nordic Mist",
    subtitle: "Pale Frost & Slate Blue",
    isDark: false,
    swatches: ["#F1F5F8", "#2B4C65", "#8FB3C9"],
    vars: {
      bg: "#F1F5F8",
      card: "#FFFFFF",
      border: "#D5E0E8",
      accent: "#2B4C65",
      accentHover: "#1E374A",
      accentText: "#F1F5F8",
      secondary: "#8FB3C9",
      highlight: "#D6AE68",
      terracotta: "#7F97A8",
      textMain: "#1C2933",
      textMuted: "#536573",
    },
  },
  {
    id: "obsidian-velvet",
    name: "Obsidian Velvet",
    subtitle: "Velvet Night & Champagne",
    isDark: true,
    swatches: ["#12131A", "#DEC07C", "#8F9BB3"],
    vars: {
      bg: "#12131A",
      card: "#1B1D26",
      border: "#2E3242",
      accent: "#DEC07C",
      accentHover: "#EBCE8C",
      accentText: "#12131A",
      secondary: "#8F9BB3",
      highlight: "#C9A255",
      terracotta: "#9C8AA5",
      textMain: "#EEF0F6",
      textMuted: "#A2A8B8",
    },
  },
  {
    id: "forest-nocturne",
    name: "Forest Nocturne",
    subtitle: "Pine Shadow & Meadow Gold",
    isDark: true,
    swatches: ["#111915", "#C6D49E", "#7C9C82"],
    vars: {
      bg: "#111915",
      card: "#19241E",
      border: "#2D3D34",
      accent: "#C6D49E",
      accentHover: "#D6E2B3",
      accentText: "#111915",
      secondary: "#7C9C82",
      highlight: "#D4B66A",
      terracotta: "#8BA68D",
      textMain: "#ECF2ED",
      textMuted: "#9FB2A3",
    },
  },
];

export function applyThemeToDocument(theme: AppTheme) {
  const root = document.documentElement;
  if (theme.isDark) {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
  root.setAttribute("data-theme", theme.id);
  root.style.setProperty("--bg-ivory", theme.vars.bg);
  root.style.setProperty("--card-alabaster", theme.vars.card);
  root.style.setProperty("--border-warm", theme.vars.border);
  root.style.setProperty("--burgundy", theme.vars.accent);
  root.style.setProperty("--burgundy-hover", theme.vars.accentHover);
  root.style.setProperty("--accent-text", theme.vars.accentText);
  root.style.setProperty("--powder-blue", theme.vars.secondary);
  root.style.setProperty("--butter-gold", theme.vars.highlight);
  root.style.setProperty("--terracotta", theme.vars.terracotta);
  root.style.setProperty("--text-main", theme.vars.textMain);
  root.style.setProperty("--text-muted", theme.vars.textMuted);
}
