import "../i18n";

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "react-native";

import { AppPalette } from "../ui/theme.ts";

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const dark = colorScheme === "dark";
  const palette = dark ? AppPalette.dark : AppPalette.light;

  return (
    <ThemeProvider value={dark ? DarkTheme : DefaultTheme}>
      <StatusBar style={dark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.background },
        }}
      >
        <Stack.Screen name="period/add" options={{ presentation: "modal" }} />
        <Stack.Screen name="period/[id]" options={{ presentation: "modal" }} />
      </Stack>
    </ThemeProvider>
  );
}
