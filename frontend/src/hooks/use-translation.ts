import { useEffect, useState, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLang, setLang, onLangChange, t, Lang } from "@/src/i18n";

const KEY = "divine_lang";

let bootstrapped = false;

export async function bootstrapLang() {
  if (bootstrapped) return;
  bootstrapped = true;
  try {
    const v = await AsyncStorage.getItem(KEY);
    if (v && ["en", "hi", "te", "ta"].includes(v)) setLang(v as Lang);
  } catch {}
}

export async function persistLang(l: Lang) {
  setLang(l);
  try { await AsyncStorage.setItem(KEY, l); } catch {}
}

export function useTranslation() {
  const [, force] = useState(0);
  useEffect(() => onLangChange(() => force((n) => n + 1)), []);
  const tr = useCallback((key: string) => t(key), []);
  return { t: tr, lang: getLang(), setLang: persistLang };
}
