import i18n from "i18next";
import { getLocales } from "expo-localization";
import { initReactI18next } from "react-i18next";

import { SUPPORTED_LANGUAGES, type LanguageCode } from "../engine/types.ts";
import en from "./locales/en.json";
import fr from "./locales/fr.json";
import he from "./locales/he.json";
import ru from "./locales/ru.json";
import { resolveLanguage } from "./locale.ts";

export function getSystemLanguage(): LanguageCode {
  const firstLocale = getLocales()[0];
  return resolveLanguage(firstLocale?.languageCode ?? firstLocale?.languageTag);
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    fr: { translation: fr },
    he: { translation: he },
    ru: { translation: ru },
  },
  lng: getSystemLanguage(),
  fallbackLng: "en",
  supportedLngs: [...SUPPORTED_LANGUAGES],
  initAsync: false,
  interpolation: { escapeValue: false },
});

export default i18n;
