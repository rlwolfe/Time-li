import { useColorScheme } from "react-native";

export const AppPalette = {
  light: {
    background: "#FFF9FC",
    surface: "#F2DDE5",
    card: "#FFFFFF",
    text: "#211D22",
    mutedText: "#51464F",
    border: "#DCC8D2",
    accent: "#963D78",
    danger: "#A42D3B",
    period: "#D85583",
    mikvah: "#397FB2",
    mikvahCard: "#E5F3FA",
    mikvahCleanCard: "#FFFFFF",
    cleanDay: "#DFDEE1",
    selectedOutline: "#211D22",
  },
  dark: {
    background: "#181419",
    surface: "#352832",
    card: "#241E25",
    text: "#FFF7FB",
    mutedText: "#D1C2CC",
    border: "#574653",
    accent: "#D78ABC",
    danger: "#F08B96",
    period: "#E879A0",
    mikvah: "#75B6E3",
    mikvahCard: "#263A48",
    mikvahCleanCard: "#352832",
    cleanDay: "#514B53",
    selectedOutline: "#FFF7FB",
  },
} as const;

export function useAppColors() {
  return useColorScheme() === "dark" ? AppPalette.dark : AppPalette.light;
}
