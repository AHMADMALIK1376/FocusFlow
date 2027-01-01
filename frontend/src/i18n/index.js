import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import storage from '../storage/storageAdapter';
import en from './locales/en.json';

// FocusFlow is in English only. This file just feeds the app its shared words (locales/en.json).
i18n.use(initReactI18next).init({
  resources: { en: { translation: en } },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

// Settings used to have a language choice. Forget the one this browser saved.
storage.remove('i18n.language');

export default i18n;
