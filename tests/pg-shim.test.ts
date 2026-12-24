// Tests du « traducteur » server/pg-shim.ts (ticket #91), SANS base réelle :
// on vérifie seulement la commande SQL produite et ses paramètres.
import { describe, it, expect, vi, afterEach } from 'vitest';

// pg-shim lit DATABASE_URL au chargement : valeur factice (aucune connexion n'est ouverte).
vi.hoisted(() => {
    process.env.DATABASE_URL ??= 'postgres://test:test@127.0.0.1:1/test';
});

import { supabaseAdmin, pool } from '../server/pg-shim';

const from = (table: string) => supabaseAdmin.from(table);

afterEach(() => {
    vi.restoreAllMocks();
});

describe('pg-shim : commandes produites', () => {
    it('lecture : colonnes, filtres, tri et limite', () => {
        const q = from('shiny_pokemon')
            .select('pokemon_id, caught_at')
            .eq('user_id', 'u1')
            .order('caught_at', { ascending: false })
            .limit(20)
            .build();
        expect(q.text).toBe(
            'SELECT "pokemon_id", "caught_at" FROM "shiny_pokemon" WHERE "user_id" = $1 ORDER BY "caught_at" DESC LIMIT 20'
        );
        expect(q.params).toEqual(['u1']);
        expect(q.returnsRows).toBe(true);
    });

    it('lecture sans filtre : toutes les colonnes, pas de WHERE', () => {
        const q = from('community_feed').select().build();
        expect(q.text).toBe('SELECT * FROM "community_feed"');
        expect(q.params).toEqual([]);
    });

    it('ajout, avec et sans RETURNING', () => {
        const q = from('shiny_pokemon').insert({ user_id: 'u1', pokemon_id: '25' }).build();
        expect(q.text).toBe('INSERT INTO "shiny_pokemon" ("user_id", "pokemon_id") VALUES ($1, $2)');
        expect(q.params).toEqual(['u1', '25']);
        expect(q.returnsRows).toBe(false);

        const r = from('shiny_pokemon').insert({ user_id: 'u1' }).select('id').build();
        expect(r.text).toBe('INSERT INTO "shiny_pokemon" ("user_id") VALUES ($1) RETURNING "id"');
        expect(r.returnsRows).toBe(true);
    });

    it('mise à jour : SET puis WHERE, paramètres dans le bon ordre', () => {
        const q = from('shiny_pokemon')
            .update({ game: 'sv', encounters: 12 })
            .eq('user_id', 'u1')
            .eq('pokemon_id', '25')
            .build();
        expect(q.text).toBe(
            'UPDATE "shiny_pokemon" SET "game" = $1, "encounters" = $2 WHERE "user_id" = $3 AND "pokemon_id" = $4'
        );
        expect(q.params).toEqual(['sv', 12, 'u1', '25']);
    });

    it('ajout-ou-remplacement (upsert) : ON CONFLICT sur les colonnes données', () => {
        const q = from('user_preferences')
            .upsert({ user_id: 'u1', display_name: 'Ash' }, { onConflict: 'user_id' })
            .build();
        expect(q.text).toBe(
            'INSERT INTO "user_preferences" ("user_id", "display_name") VALUES ($1, $2) ON CONFLICT ("user_id") DO UPDATE SET "display_name" = EXCLUDED."display_name"'
        );
        expect(q.params).toEqual(['u1', 'Ash']);
    });

    it('upsert dont toutes les colonnes sont la clé : DO NOTHING', () => {
        const q = from('pokemon_forms')
            .upsert({ user_id: 'u1', form_id: 'f' }, { onConflict: 'user_id, form_id' })
            .build();
        expect(q.text).toBe(
            'INSERT INTO "pokemon_forms" ("user_id", "form_id") VALUES ($1, $2) ON CONFLICT ("user_id", "form_id") DO NOTHING'
        );
    });

    it('suppression avec filtre', () => {
        const q = from('shiny_pokemon').delete().eq('user_id', 'u1').eq('pokemon_id', '25').build();
        expect(q.text).toBe('DELETE FROM "shiny_pokemon" WHERE "user_id" = $1 AND "pokemon_id" = $2');
        expect(q.params).toEqual(['u1', '25']);
    });

    it('refuse un nom de table ou de colonne suspect', () => {
        expect(() => from('shiny; DROP TABLE x').select().build()).toThrow(/Invalid identifier/);
        expect(() => from('t').select().eq('a" OR 1=1 --', 'x').build()).toThrow(/Invalid identifier/);
    });
});

describe('pg-shim : protection contre une modification de toute la table', () => {
    it('une suppression sans filtre est refusée', () => {
        expect(() => from('shiny_pokemon').delete().build()).toThrow(/without any filter/);
    });

    it('une mise à jour sans filtre est refusée', () => {
        expect(() => from('shiny_pokemon').update({ game: 'sv' }).build()).toThrow(/without any filter/);
    });

    it('la commande refusée n\'est jamais envoyée à la base, et renvoie une erreur', async () => {
        const query = vi.spyOn(pool, 'query');
        const { data, error } = await from('shiny_pokemon').delete();
        expect(query).not.toHaveBeenCalled();
        expect(data).toBeNull();
        expect(error?.message).toMatch(/without any filter/);

        const res = await from('shiny_pokemon').update({ game: 'sv' });
        expect(query).not.toHaveBeenCalled();
        expect(res.error?.message).toMatch(/without any filter/);
    });
});
