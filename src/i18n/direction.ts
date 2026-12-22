// Layout direction per language (spec 3). Hebrew is fully right-to-left.
import type { LanguageCode } from "../engine/types.ts";

export function isRtl(language: LanguageCode): boolean {
  return language === "he";
}
