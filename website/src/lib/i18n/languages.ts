/**
 * The languages the program can speak.
 *
 * @module
 */

/** One language to choose from. */
export type Language = {
  /** Its tag as browsers name it, e.g. "pt-BR". */
  code: string;
  /** Its name in the language itself. */
  name: string;
  /** The file its texts are in - several tags can share one. */
  file: string;
};

/** The language the texts are written in - it needs no file. */
export const SOURCE_LANGUAGE = "de";

/** The setting that follows the language of the browser. */
export const SYSTEM_LANGUAGE = "system";

/** All languages, in the order of the list in the settings. */
export const LANGUAGES: readonly Language[] = [
  { code: "af", name: "Afrikaans", file: "af" },
  { code: "ar", name: "العربية", file: "ar" },
  { code: "ar-DZ", name: "العربية (الجزائر)", file: "ar" },
  { code: "ar-EG", name: "العربية (مصر)", file: "ar" },
  { code: "ar-SD", name: "العربية (السودان)", file: "ar" },
  { code: "ast", name: "Asturianu", file: "ast" },
  { code: "be", name: "Беларуская мова", file: "be" },
  { code: "bg", name: "български", file: "bg" },
  { code: "br", name: "Brezhoneg", file: "br" },
  { code: "ca", name: "Català", file: "ca" },
  { code: "ca-valencia", name: "Català (Valencià)", file: "ca-valencia" },
  { code: "cs", name: "Čeština", file: "cs" },
  { code: "cy", name: "Cymraeg", file: "cy" },
  { code: "da", name: "Dansk", file: "da" },
  { code: "de", name: "Deutsch", file: "de" },
  { code: "el", name: "Ελληνικά", file: "el" },
  { code: "en-GB", name: "English (UK)", file: "en" },
  { code: "en-US", name: "English (US)", file: "en" },
  { code: "eo", name: "Esperanto", file: "eo" },
  { code: "es", name: "Español", file: "es" },
  { code: "et", name: "Eesti", file: "et" },
  { code: "eu", name: "Euskara", file: "eu" },
  { code: "fa", name: "فارسی", file: "fa" },
  { code: "fi", name: "Suomi", file: "fi" },
  { code: "fil", name: "Filipino", file: "fil" },
  { code: "fo", name: "Føroyskt", file: "fo" },
  { code: "fr", name: "Français", file: "fr" },
  { code: "ga", name: "Gaeilge", file: "ga" },
  { code: "gd", name: "Gàidhlig", file: "gd" },
  { code: "gl", name: "Galego", file: "gl" },
  { code: "he", name: "עברית", file: "he" },
  { code: "hi", name: "हिन्दी", file: "hi" },
  { code: "hr", name: "Hrvatski", file: "hr" },
  { code: "hu", name: "Magyar", file: "hu" },
  { code: "hy", name: "Հայերեն", file: "hy" },
  { code: "id", name: "Bahasa Indonesia", file: "id" },
  { code: "it", name: "Italiano", file: "it" },
  { code: "ja", name: "日本語", file: "ja" },
  { code: "ka", name: "ქართული", file: "ka" },
  { code: "kab", name: "Taqbaylit", file: "kab" },
  { code: "ko", name: "한국어", file: "ko" },
  { code: "lt", name: "Lietuvių", file: "lt" },
  { code: "lv", name: "Latviešu", file: "lv" },
  { code: "ml", name: "മലയാളം", file: "ml" },
  { code: "mn", name: "Монгол", file: "mn" },
  { code: "mt", name: "Malti", file: "mt" },
  { code: "nb", name: "Norsk bokmål", file: "nb" },
  { code: "nl", name: "Nederlands", file: "nl" },
  { code: "nn", name: "Norsk nynorsk", file: "nn" },
  { code: "pl", name: "Polski", file: "pl" },
  { code: "pt", name: "Português", file: "pt" },
  { code: "pt-BR", name: "Português (Brasil)", file: "pt-BR" },
  { code: "ro", name: "Română", file: "ro" },
  { code: "ru", name: "Русский", file: "ru" },
  { code: "scn", name: "Sicilianu", file: "scn" },
  { code: "sk", name: "Slovenčina", file: "sk" },
  { code: "sl", name: "Slovenščina", file: "sl" },
  { code: "sr", name: "Српски", file: "sr" },
  { code: "sr-Latn", name: "Srpski", file: "sr-Latn" },
  { code: "sv", name: "Svenska", file: "sv" },
  { code: "th", name: "ไทย", file: "th" },
  { code: "tr", name: "Türkçe", file: "tr" },
  { code: "uk", name: "Українська", file: "uk" },
  { code: "uz", name: "Oʻzbekcha", file: "uz" },
  { code: "vi", name: "Tiếng Việt", file: "vi" },
  { code: "zh-CN", name: "简体中文", file: "zh-CN" },
  { code: "zh-HK", name: "繁體中文 (香港)", file: "zh-HK" },
  { code: "zh-TW", name: "繁體中文 (台灣)", file: "zh-TW" },
];

/**
 * The language to speak, from the setting and from what the browser asks
 * for.
 *
 * @param setting - a language tag, or "system"
 * @param asked - the languages of the browser, the dearest first
 * @returns the language of the setting if there is such a one, else the
 *   first asked one the program knows (also by its main part, "pt-PT"
 *   gives "pt"), else German
 */
export function pickLanguage(
  setting: string,
  asked: readonly string[],
): Language {
  const wanted = setting === SYSTEM_LANGUAGE ? asked : [setting];
  const found = wanted
    .map((tag) => byTag(tag) ?? byTag(mainPart(tag)) ?? sharingMainPart(tag))
    .find((language) => language !== undefined);
  return found ?? (byTag(SOURCE_LANGUAGE) as Language);
}

function byTag(tag: string): Language | undefined {
  return LANGUAGES.find(
    (language) => language.code.toLowerCase() === tag.toLowerCase(),
  );
}

/** The first language with the same main part - "en" gives "en-GB". */
function sharingMainPart(tag: string): Language | undefined {
  return LANGUAGES.find(
    (language) => mainPart(language.code) === mainPart(tag).toLowerCase(),
  );
}

function mainPart(tag: string): string {
  return tag.split("-")[0];
}
