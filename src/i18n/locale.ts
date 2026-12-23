import { SUPPORTED_LANGUAGES, type LanguageCode } from "../engine/types.ts";

export function resolveLanguage(locale: string | null | undefined): LanguageCode {
  const languageCode = locale?.split(/[-_]/, 1)[0]?.toLowerCase();
  return SUPPORTED_LANGUAGES.find((supported) => languageCode === supported) ?? "en";
}
