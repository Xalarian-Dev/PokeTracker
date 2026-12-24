// « Shiny de la semaine » de la page Communauté (ticket #82).
// Tirage déterministe : le même Pokémon pour tout le monde pendant une semaine (du lundi 00:00 UTC
// au dimanche suivant), choisi parmi les Pokémon trouvables en shiny dans les jeux récents et
// jamais shiny-lock dans les jeux affichés. Aucune donnée en base.
import { POKEMON_LIST } from '../data/pokemon';
import { POKEMON_AVAILABILITY, SHINY_LOCKED_POKEMON, EVENT_ITEM_POKEMON, GAME_GROUP_MAP } from '../data/games';
import type { Pokemon } from '../types';

/** Jeux récents proposés pour la chasse commune : Écarlate/Violet et Légendes Z-A */
export const WEEKLY_SHINY_GAME_GROUPS = ['sv', 'lza'] as const;

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
/** Lundi 5 janvier 1970, 00:00 UTC : premier lundi après l'origine des dates */
const FIRST_MONDAY_MS = 4 * DAY_MS;

/** Numéro de la semaine (du lundi 00:00 UTC au dimanche 23:59 UTC), identique pour tous les visiteurs */
export function weekIndex(date: Date): number {
    return Math.floor((date.getTime() - FIRST_MONDAY_MS) / WEEK_MS);
}

/** Groupes de jeux récents où ce Pokémon est disponible, ni shiny-lock ni réservé à un objet d'événement */
export function weeklyShinyGames(pokemonId: string): string[] {
    const available = POKEMON_AVAILABILITY[pokemonId] || [];
    return WEEKLY_SHINY_GAME_GROUPS.filter(group =>
        GAME_GROUP_MAP[group].some(code => available.includes(code))
        && !(SHINY_LOCKED_POKEMON[group] || []).includes(pokemonId)
        && !(EVENT_ITEM_POKEMON[group] || []).includes(pokemonId)
    );
}

/** Pokémon qui peuvent être tirés : au moins un jeu récent où ils sont trouvables en shiny */
export const WEEKLY_SHINY_CANDIDATES: Pokemon[] = POKEMON_LIST.filter(p => weeklyShinyGames(p.id).length > 0);

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/**
 * Shiny de la semaine contenant `date`.
 * Les semaines parcourent la liste dans un ordre mélangé (pas multiplicatif premier avec la taille
 * de la liste) : deux semaines qui se suivent n'ont jamais le même Pokémon, et aucun ne revient
 * avant que tous soient passés.
 */
export function getWeeklyShiny(date: Date = new Date()): { pokemon: Pokemon; games: string[] } | null {
    const n = WEEKLY_SHINY_CANDIDATES.length;
    if (n === 0) return null;
    let step = 7919 % n || 1;
    while (n > 1 && gcd(step, n) !== 1) step++;
    const week = weekIndex(date);
    const index = (((week * step + 104729) % n) + n) % n;
    const pokemon = WEEKLY_SHINY_CANDIDATES[index];
    return { pokemon, games: weeklyShinyGames(pokemon.id) };
}
