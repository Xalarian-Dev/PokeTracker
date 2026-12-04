// Tests des contrôles de valeurs reçues par l'API (api/_lib/validate.ts), ticket #91.
import { describe, it, expect } from 'vitest';
import {
    isValidPokemonId, isValidDisplayName, isValidOwnedGames, isValidGame, isValidEncounters,
    MAX_ID_LENGTH, MAX_DISPLAY_NAME_LENGTH, MAX_OWNED_GAMES, MAX_ENCOUNTERS,
} from '../api/_lib/validate';

describe('isValidPokemonId', () => {
    it('accepte les identifiants de Pokémon et de formes', () => {
        for (const id of ['25', '128-paldea-aqua', '111-female', 'Pikachu']) expect(isValidPokemonId(id)).toBe(true);
    });
    it('refuse les valeurs mal formées', () => {
        for (const id of ['', '-25', '25-', '25--a', '25 a', '../25', '<script>', 25, null, undefined, 'a'.repeat(MAX_ID_LENGTH + 1)]) {
            expect(isValidPokemonId(id)).toBe(false);
        }
    });
});

describe('isValidDisplayName', () => {
    it('accepte un nom vide ou absent, et un nom normal', () => {
        for (const v of [undefined, null, '', 'Sacha', 'Rouge 2', 'a'.repeat(MAX_DISPLAY_NAME_LENGTH)]) expect(isValidDisplayName(v)).toBe(true);
    });
    it('refuse les chevrons, caractères de contrôle, noms trop longs et non-textes', () => {
        for (const v of ['<b>', 'a>b', 'a\nb', 'a\u0000b', 'a'.repeat(MAX_DISPLAY_NAME_LENGTH + 1), 42, {}]) expect(isValidDisplayName(v)).toBe(false);
    });
});

describe('isValidOwnedGames / isValidGame', () => {
    it('accepte une liste de jeux valides (y compris vide)', () => {
        expect(isValidOwnedGames([])).toBe(true);
        expect(isValidOwnedGames(['sv', 'legends-za', 'lgp_e'])).toBe(true);
    });
    it('refuse ce qui n\'est pas une liste de jeux valides', () => {
        expect(isValidOwnedGames('sv')).toBe(false);
        expect(isValidOwnedGames(['sv', 3])).toBe(false);
        expect(isValidOwnedGames(['jeu invalide'])).toBe(false);
        expect(isValidOwnedGames(Array(MAX_OWNED_GAMES + 1).fill('sv'))).toBe(false);
    });
    it('isValidGame : format court, lettres, chiffres, - et _', () => {
        expect(isValidGame('sv')).toBe(true);
        expect(isValidGame('a'.repeat(20))).toBe(true);
        for (const v of ['', 'a'.repeat(21), 's v', 'sv;', 1, null]) expect(isValidGame(v)).toBe(false);
    });
});

describe('isValidEncounters', () => {
    it('accepte un entier entre 0 et le maximum', () => {
        for (const v of [0, 1, 4096, MAX_ENCOUNTERS]) expect(isValidEncounters(v)).toBe(true);
    });
    it('refuse les négatifs, décimaux, trop grands et non-nombres', () => {
        for (const v of [-1, 1.5, MAX_ENCOUNTERS + 1, NaN, Infinity, '12', null]) expect(isValidEncounters(v)).toBe(false);
    });
});
