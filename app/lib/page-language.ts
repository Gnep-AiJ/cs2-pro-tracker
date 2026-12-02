import type { Language } from "./tracker-types";

/** Language for server rendering, from ?lang (the worker adds it from Accept-Language when absent). */
export function pageLanguage(value: string | string[] | undefined): Language | undefined {
  const lang = Array.isArray(value) ? value[0] : value;
  return lang === "zh" || lang === "en" ? lang : undefined;
}
