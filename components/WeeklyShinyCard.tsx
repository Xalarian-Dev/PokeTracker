import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Sparkles, Target } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useCollection } from '../contexts/CollectionContext';
import { getWeeklyShiny } from '../utils/weeklyShiny';
import { STORAGE_KEY as HUNT_STORAGE_KEY } from '../pages/RandomHuntPage';
import ConfirmationModal from './ConfirmationModal';
import { Button } from './ui';

/** Chasse en cours enregistrée par la page Chasse (lecture prudente : le stockage peut être absent) */
function readCurrentHunt(): { pokemonId: string | null; encounters: number } {
    try {
        const data = JSON.parse(localStorage.getItem(HUNT_STORAGE_KEY) || 'null');
        return {
            pokemonId: typeof data?.pokemonId === 'string' ? data.pokemonId : null,
            encounters: Number.isInteger(data?.encounters) ? data.encounters : 0,
        };
    } catch {
        return { pokemonId: null, encounters: 0 };
    }
}

/** « Shiny de la semaine » : le même Pokémon pour tout le monde, il change chaque lundi (ticket #82) */
export const WeeklyShinyCard: React.FC = () => {
    const { t, language, getPokemonName, getGameList, lp } = useLanguage();
    const { shinyPokemons } = useCollection();
    const navigate = useNavigate();
    const [replacing, setReplacing] = useState<{ name: string; encounters: number } | null>(null);

    const weekly = useMemo(() => getWeeklyShiny(new Date()), []);
    if (!weekly) return null;

    const { pokemon, games } = weekly;
    const name = getPokemonName(pokemon.id);
    const alreadyCaught = shinyPokemons.has(pokemon.id);

    /** Ouvre la page Chasse avec ce Pokémon en cible (même mécanisme que la chasse conservée au rechargement) */
    const startHunt = () => {
        try {
            localStorage.setItem(HUNT_STORAGE_KEY, JSON.stringify({ pokemonId: pokemon.id, game: null, encounters: 0 }));
        } catch {
            // stockage local indisponible : la page Chasse s'ouvre sans cible
        }
        navigate(lp('chasse'));
    };

    const handleHunt = () => {
        const current = readCurrentHunt();
        if (current.pokemonId === pokemon.id) {
            navigate(lp('chasse')); // déjà la cible : on garde le compteur
        } else if (current.pokemonId && current.encounters > 0) {
            setReplacing({ name: getPokemonName(current.pokemonId), encounters: current.encounters });
        } else {
            startHunt();
        }
    };

    return (
        <section
            aria-labelledby="weekly-shiny-title"
            className="mb-6 flex flex-col sm:flex-row items-center gap-4 rounded-2xl border border-yellow-400/40 bg-gradient-to-r from-yellow-400/10 to-transparent p-4"
        >
            <div className="w-24 h-24 shrink-0 flex items-center justify-center">
                <img
                    src={pokemon.shinySprite}
                    alt={name}
                    className="max-w-full max-h-full object-contain drop-shadow-lg"
                    decoding="async"
                />
            </div>
            <div className="min-w-0 flex-1 text-center sm:text-left">
                <h2 id="weekly-shiny-title" className="flex items-center justify-center sm:justify-start gap-1.5 text-xs font-semibold uppercase tracking-wide text-yellow-400">
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    {t('weekly_shiny_title')}
                </h2>
                <p className="mt-1 text-2xl font-bold text-white">{name}</p>
                <p className="mt-0.5 text-xs text-gray-400">{t('weekly_shiny_note')}</p>
                <div className="mt-2 flex flex-wrap justify-center sm:justify-start gap-2">
                    <span className="sr-only">{t('weekly_shiny_games')}</span>
                    {games.map(group => (
                        <span key={group} className="rounded-full bg-indigo-900/60 border border-indigo-400/40 px-2 py-0.5 text-xs text-indigo-100">
                            {getGameList()[group] || group}
                        </span>
                    ))}
                </div>
            </div>
            {alreadyCaught ? (
                <p className="flex items-center gap-1.5 text-sm font-medium text-green-400">
                    <Check className="w-4 h-4" aria-hidden="true" />
                    {t('weekly_shiny_caught')}
                </p>
            ) : (
                <Button
                    type="button"
                    size="lg"
                    className="w-full sm:w-auto gap-2 bg-poke-yellow hover:bg-yellow-500 text-gray-900 font-bold"
                    onClick={handleHunt}
                >
                    <Target className="w-4 h-4" aria-hidden="true" />
                    {t('weekly_shiny_hunt')}
                </Button>
            )}
            <ConfirmationModal
                isOpen={replacing !== null}
                onClose={() => setReplacing(null)}
                onConfirm={startHunt}
                title={t('weekly_shiny_replace_title')}
                message={replacing ? t('weekly_shiny_replace_message', {
                    pokemon: replacing.name,
                    n: replacing.encounters.toLocaleString(language === 'jp' ? 'ja-JP' : language),
                    target: name,
                }) : ''}
                confirmLabel={t('weekly_shiny_hunt')}
            />
        </section>
    );
};
