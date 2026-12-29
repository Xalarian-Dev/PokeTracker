import { isSessionExpiredError } from './authTokenStore';
import { loadPokemonForms } from './pokemonFormsService';
import { fetchShinyCollection, type ShinyDetails } from './supabase';

/** Tout ce que l'écran affiche pour un Pokémon et qui est enregistré sur le compte du joueur */
export interface PokemonState {
    isShiny: boolean;
    details?: ShinyDetails;
    forms?: Set<string>;
    favorite?: string;
}

/** État réel d'un Pokémon, lu sur le serveur. Lève une erreur si la lecture échoue. */
export async function fetchPokemonState(pokemonId: string): Promise<PokemonState> {
    const [{ shinies, details }, { shinyForms, favoriteForms }] = await Promise.all([
        fetchShinyCollection(),
        loadPokemonForms(),
    ]);
    const forms = shinyForms[pokemonId];
    return {
        isShiny: shinies.has(pokemonId),
        details: details.get(pokemonId),
        forms: forms && new Set(forms),
        favorite: favoriteForms[pokemonId],
    };
}

interface TrackerCallbacks {
    /** Affiche cet état pour ce Pokémon (les autres Pokémon ne changent pas) */
    apply: (pokemonId: string, state: PokemonState) => void;
    /** Prévient le joueur que son changement n'a pas été enregistré */
    notifyError: () => void;
}

/**
 * Lance les enregistrements d'un Pokémon (déjà affichés à l'écran). Si l'un d'eux échoue, prévient le
 * joueur puis remet l'écran dans l'état réel du serveur, ou, si le serveur ne répond pas non plus, dans
 * l'état d'avant le clic. Avec plusieurs clics à la suite sur le même Pokémon, on attend la fin du dernier.
 */
export function createPokemonSaveTracker({ apply, notifyError }: TrackerCallbacks) {
    const running = new Map<string, { previous: PokemonState; count: number; failed: boolean }>();

    return async (pokemonId: string, previous: PokemonState, save: () => Promise<void>): Promise<void> => {
        const entry = running.get(pokemonId) ?? { previous, count: 0, failed: false };
        entry.count++;
        running.set(pokemonId, entry);

        try {
            await save();
        } catch (error) {
            entry.failed = true;
            // Session expirée : le joueur est déjà prévenu et la page se recharge.
            if (!isSessionExpiredError(error)) notifyError();
        }

        entry.count--;
        if (entry.count > 0) return;
        if (entry.failed) {
            const actual = await fetchPokemonState(pokemonId).catch(() => entry.previous);
            // Nouveau clic pendant cette lecture : c'est lui qui remettra l'écran en ordre à la fin.
            if (entry.count > 0) return;
            apply(pokemonId, actual);
        }
        running.delete(pokemonId);
    };
}
