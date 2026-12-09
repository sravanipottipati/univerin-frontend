// English / Telugu (Phase 1, Dec 2026).
// Plain JavaScript (no native library), so new text ships as an app update.
//   const { t, lang, setLang } = useLanguage();
//   t('home.search')                      -> text in the chosen language
//   t('cart.items', { count: 3 })         -> "{count}" filled in
// Missing Telugu text falls back to English, so a screen never shows a blank.
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../context/AuthContext';
import en from './en';
import te from './te';

const STORE_KEY = 'app_language';
// Telugu is shown to admin accounts first so the founder can check the
// wording; set this to true to give every user the language switch.
export const TELUGU_FOR_EVERYONE = true; // founder approved, 8 Dec 2026
export const canChooseLanguage = (user) => TELUGU_FOR_EVERYONE || !!(user && (
  user.user_type === 'admin' || user.is_staff || user.is_admin));
export const LANGUAGES = [
  { id: 'en', label: 'English', native: 'English' },
  { id: 'te', label: 'Telugu',  native: 'తెలుగు' },
];
const DICTS = { en, te };

let currentLang = 'en';
const listeners = new Set();

const fill = (text, vars) => (vars
  ? String(text).replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m))
  : text);

// Usable outside components too (e.g. in Alert texts built in helpers).
export const translate = (key, vars, lang = currentLang) => {
  const text = (DICTS[lang] && DICTS[lang][key]) ?? en[key] ?? key;
  return fill(text, vars);
};

const LanguageContext = createContext({ lang: 'en', setLang: () => {}, t: translate });

export function LanguageProvider({ children }) {
  const { user } = useAuth();
  const allowed = canChooseLanguage(user);
  const [chosen, setLangState] = useState('en');
  const lang = allowed ? chosen : 'en';
  currentLang = lang;

  useEffect(() => {
    AsyncStorage.getItem(STORE_KEY).then(saved => {
      if (saved && DICTS[saved]) setLangState(saved);
    }).catch(() => {});
  }, []);

  const setLang = useCallback((next) => {
    if (!DICTS[next]) return;
    currentLang = next;
    setLangState(next);
    listeners.forEach(fn => fn(next));
    AsyncStorage.setItem(STORE_KEY, next).catch(() => {});
  }, []);

  const t = useCallback((key, vars) => translate(key, vars, lang), [lang]);

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, canChoose: allowed }}>
      {children}
    </LanguageContext.Provider>
  );
}

export const useLanguage = () => useContext(LanguageContext);
