import {
  SUPPORTED_LANGUAGES,
  type LanguageCode,
  type LanguagePreference,
} from "../engine/types.ts";

export function resolveLanguage(locale: string | null | undefined): LanguageCode {
  const languageCode = locale?.split(/[-_]/, 1)[0]?.toLowerCase();
  return SUPPORTED_LANGUAGES.find((supported) => languageCode === supported) ?? "en";
}

export function resolveLanguagePreference(
  preference: LanguagePreference,
  systemLocale: string | null | undefined,
): LanguageCode {
  return preference === "system" ? resolveLanguage(systemLocale) : preference;
}
