import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "../hooks/useAuth";
import { formatTranslation, TRANSLATIONS } from "../i18n/translations";

export const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const { profile, updateProfilePreferences } = useAuth();
  const [language, setLanguage] = useState("en");
  const [savingLanguage, setSavingLanguage] = useState(false);
  const [languageError, setLanguageError] = useState(null);
  const lockRef = useRef(false);

  useEffect(() => {
    const dbLang = profile?.preferred_language;
    if (dbLang === "hi" || dbLang === "en") {
      setLanguage(dbLang);
    } else if (!profile) {
      setLanguage("en");
    }
  }, [profile]);

  const setLanguagePreference = useCallback(
    async (nextLang) => {
      if (nextLang !== "en" && nextLang !== "hi") {
        return { error: "Unsupported language." };
      }
      if (lockRef.current) {
        return { error: null };
      }
      if (nextLang === language && profile?.preferred_language === nextLang) {
        return { error: null };
      }

      lockRef.current = true;
      setSavingLanguage(true);
      setLanguageError(null);

      try {
        const { error } = await updateProfilePreferences({
          preferred_language: nextLang,
        });

        if (error) {
          setLanguageError(error);
          return { error };
        }

        setLanguage(nextLang);
        return { error: null };
      } finally {
        lockRef.current = false;
        setSavingLanguage(false);
      }
    },
    [language, profile?.preferred_language, updateProfilePreferences]
  );

  const t = useCallback(
    (key, vars) => {
      const dict = TRANSLATIONS[language] || TRANSLATIONS.en;
      const raw = dict[key] ?? TRANSLATIONS.en[key] ?? key;
      return formatTranslation(raw, vars);
    },
    [language]
  );

  const value = useMemo(
    () => ({
      language,
      isHindi: language === "hi",
      savingLanguage,
      languageError,
      clearLanguageError: () => setLanguageError(null),
      setLanguagePreference,
      t,
    }),
    [language, languageError, savingLanguage, setLanguagePreference, t]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}
