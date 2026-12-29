import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearGetTokenFn, setGetTokenFn } from '../services/authTokenStore';
import { loadPokemonForms, setFavoriteForm, toggleFormShiny } from '../services/pokemonFormsService';
import { createPokemonSaveTracker, type PokemonState } from '../services/pokemonSaveTracker';

// Faux serveur : chaque test choisit s'il répond, et avec quelles données.
let server: (url: string) => Promise<Response>;
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));
const offline = () => Promise.reject(new TypeError('Failed to fetch'));
const withData = (url: string) => url === '/api/shinies'
    ? json({ shinies: ['0019'], details: {} })
    : json({ shinyForms: { '0019': ['alola'] }, favoriteForms: { '0019': 'alola' } });

const before: PokemonState = { isShiny: false };
const apply = vi.fn();
const notifyError = vi.fn();
const fail = () => Promise.reject(new Error('Request failed'));

beforeEach(() => {
    setGetTokenFn(async () => 'jeton-de-test');
    vi.stubGlobal('fetch', (url: string) => server(url));
    vi.stubGlobal('window', new EventTarget());
    apply.mockClear();
    notifyError.mockClear();
});
afterEach(() => {
    clearGetTokenFn();
    vi.unstubAllGlobals();
});

describe('service des formes', () => {
    it("signale un échec au lieu de le cacher (réseau coupé ou erreur du serveur)", async () => {
        for (const response of [offline, () => json({ error: 'Internal server error' }, 500)]) {
            server = response;
            await expect(toggleFormShiny('0019', 'alola', true)).rejects.toThrow();
            await expect(setFavoriteForm('0019', 'alola')).rejects.toThrow();
            await expect(loadPokemonForms()).rejects.toThrow();
        }
    });
});

describe('enregistrement échoué', () => {
    it("enregistrement réussi : l'écran n'est pas touché, aucun message", async () => {
        const track = createPokemonSaveTracker({ apply, notifyError });
        await track('0019', before, async () => {});
        expect(apply).not.toHaveBeenCalled();
        expect(notifyError).not.toHaveBeenCalled();
    });

    it("échec, serveur joignable : message, puis l'état réel du serveur (et non l'état d'avant)", async () => {
        server = withData;
        const track = createPokemonSaveTracker({ apply, notifyError });
        await track('0019', before, fail);
        expect(notifyError).toHaveBeenCalledTimes(1);
        expect(apply).toHaveBeenCalledExactlyOnceWith('0019', {
            isShiny: true, details: undefined, forms: new Set(['alola']), favorite: 'alola',
        });
    });

    it("réseau coupé : message, et retour à l'état d'avant le clic", async () => {
        server = offline;
        const track = createPokemonSaveTracker({ apply, notifyError });
        const previous: PokemonState = { isShiny: true, forms: new Set(['alola']), favorite: 'alola' };
        await track('0019', previous, fail);
        expect(notifyError).toHaveBeenCalledTimes(1);
        expect(apply).toHaveBeenCalledExactlyOnceWith('0019', previous);
    });

    it("deux clics rapides hors ligne : retour à l'état d'avant le premier", async () => {
        server = offline;
        const track = createPokemonSaveTracker({ apply, notifyError });
        const optimistic: PokemonState = { isShiny: true, forms: new Set(['alola']) };
        await Promise.all([track('0019', before, fail), track('0019', optimistic, fail)]);
        expect(apply).toHaveBeenCalledExactlyOnceWith('0019', before);
    });

    it("après un échec, le clic suivant repart d'un état neuf", async () => {
        server = offline;
        const track = createPokemonSaveTracker({ apply, notifyError });
        await track('0019', before, fail);
        apply.mockClear();
        await track('0019', before, async () => {});
        expect(apply).not.toHaveBeenCalled();
    });

    it("session expirée : pas de second message", async () => {
        server = () => json({ error: 'Unauthorized' }, 401);
        const track = createPokemonSaveTracker({ apply, notifyError });
        await track('0019', before, () => toggleFormShiny('0019', 'alola', true));
        expect(notifyError).not.toHaveBeenCalled();
    });
});
