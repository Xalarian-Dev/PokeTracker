// Service pour gérer les formes de Pokémon (shiny + favorite)

import { apiRequest } from './authTokenStore';

export interface PokemonFormsData {
    shinyForms: Record<string, string[]>;
    favoriteForms: Record<string, string>;
}

/**
 * Charger toutes les formes de Pokémon de l'utilisateur.
 * Lève une erreur en cas d'échec, à ne pas confondre avec « aucune forme ».
 */
export async function loadPokemonForms(): Promise<PokemonFormsData> {
    return apiRequest<PokemonFormsData>('pokemon-forms');
}

/**
 * Toggle le statut shiny d'une forme de Pokémon (lève une erreur en cas d'échec)
 */
export async function toggleFormShiny(
    pokemonId: string,
    formId: string,
    isShiny: boolean
): Promise<void> {
    await apiRequest('pokemon-forms', {
        method: 'POST',
        body: JSON.stringify({
            action: 'toggle-shiny',
            pokemonId,
            formId,
            isShiny,
        }),
    });
}

/**
 * Définir la forme favorite d'un Pokémon (lève une erreur en cas d'échec)
 */
export async function setFavoriteForm(
    pokemonId: string,
    formId: string
): Promise<void> {
    await apiRequest('pokemon-forms', {
        method: 'POST',
        body: JSON.stringify({
            action: 'set-favorite',
            pokemonId,
            formId,
        }),
    });
}
