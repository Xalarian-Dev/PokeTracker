// Tests du choix de langue et des adresses par langue (utils/langRoutes.ts), ticket #91.
import { describe, it, expect } from 'vitest';
import {
    DEFAULT_LANG, LANG_COOKIE, isLanguage, splitLangPath, localePath, isKnownPage,
    languageFromAcceptHeader, languageFromCookie, trimSlashes,
} from '../utils/langRoutes';

describe('languageFromAcceptHeader', () => {
    it('suit l\'en-tête du navigateur', () => {
        expect(languageFromAcceptHeader('fr-FR,fr;q=0.9,en;q=0.8')).toBe('fr');
        expect(languageFromAcceptHeader('es-ES')).toBe('es');
        expect(languageFromAcceptHeader('ja-JP,ja;q=0.9')).toBe('jp');
        expect(languageFromAcceptHeader('en-US')).toBe('en');
    });
    it('respecte les priorités q=', () => {
        expect(languageFromAcceptHeader('en;q=0.5,fr;q=0.8')).toBe('fr');
        expect(languageFromAcceptHeader('de-DE,es;q=0.7,fr;q=0.6')).toBe('es');
        expect(languageFromAcceptHeader('fr;q=0,en')).toBe('en');
    });
    it('langue par défaut si rien d\'utilisable', () => {
        expect(languageFromAcceptHeader(undefined)).toBe(DEFAULT_LANG);
        expect(languageFromAcceptHeader('')).toBe(DEFAULT_LANG);
        expect(languageFromAcceptHeader('de-DE,it')).toBe(DEFAULT_LANG);
    });
});

describe('languageFromCookie', () => {
    it('lit la langue mémorisée', () => {
        expect(languageFromCookie(`a=1; ${LANG_COOKIE}=es; b=2`)).toBe('es');
    });
    it('ignore un cookie absent ou une langue inconnue', () => {
        expect(languageFromCookie(null)).toBeNull();
        expect(languageFromCookie('a=1')).toBeNull();
        expect(languageFromCookie(`${LANG_COOKIE}=de`)).toBeNull();
    });
});

describe('adresses par langue', () => {
    it('isLanguage', () => {
        expect(isLanguage('jp')).toBe(true);
        expect(isLanguage('ja')).toBe(false);
        expect(isLanguage(undefined)).toBe(false);
    });
    it('splitLangPath sépare la langue du reste', () => {
        expect(splitLangPath('/fr/collection')).toEqual({ lang: 'fr', rest: 'collection' });
        expect(splitLangPath('/en/')).toEqual({ lang: 'en', rest: '' });
        expect(splitLangPath('/jp/u/abc/')).toEqual({ lang: 'jp', rest: 'u/abc' });
        expect(splitLangPath('/collection')).toEqual({ lang: null, rest: 'collection' });
        expect(splitLangPath('/')).toEqual({ lang: null, rest: '' });
    });
    it('localePath construit l\'adresse', () => {
        expect(localePath('fr')).toBe('/fr/');
        expect(localePath('fr', 'collection')).toBe('/fr/collection');
        expect(localePath('es', '/chasse/')).toBe('/es/chasse');
    });
    it('trimSlashes garde la racine', () => {
        expect(trimSlashes('/')).toBe('/');
        expect(trimSlashes('/fr//')).toBe('/fr');
    });
    it('isKnownPage', () => {
        for (const p of ['', 'collection', 'chasse', 'communaute', 'profile', 'u/ABC123']) expect(isKnownPage(p)).toBe(true);
        for (const p of ['inconnue', 'u/', 'u/a/b', 'fr']) expect(isKnownPage(p)).toBe(false);
    });
});
