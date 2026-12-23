package com.animetracker.service;

import com.animetracker.model.Category;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Genres are stored under their Russian names. Exports can show them in another language,
 * and imports accept every language, so a file always finds its way back to the stored names.
 * The page reads the same genres.json.
 */
final class Genres {

    private Genres() {}

    /** Movies & Series has its own word for "Action", so these two share a name in every language. */
    static final String ACTION = "Экшен";
    static final String SCREEN_ACTION = "Боевик";

    /** Stored name, then language, then the name in that language. */
    static final Map<String, Map<String, String>> NAMES = load();
    private static final Map<String, String> STORED = new HashMap<>();

    static {
        NAMES.forEach((stored, names) -> {
            if (!stored.equals(SCREEN_ACTION)) names.values().forEach(name -> STORED.put(key(name), stored));
        });
    }

    private static Map<String, Map<String, String>> load() {
        try (InputStream in = Genres.class.getResourceAsStream("/static/genres.json")) {
            return new ObjectMapper().readValue(in, new TypeReference<LinkedHashMap<String, Map<String, String>>>() {});
        } catch (IOException e) {
            throw new UncheckedIOException("genres.json cannot be read", e);
        }
    }

    /** Names for an export. Genres that are not in the list stay as they are. */
    static List<String> translate(List<String> genres, String lang) {
        if (genres == null) return null;
        return genres.stream()
                .map(g -> NAMES.getOrDefault(g, Map.of()).getOrDefault(lang, g))
                .collect(Collectors.toList());
    }

    /** Names for the database. */
    static List<String> toStored(List<String> genres, Category category) {
        if (genres == null) return null;
        return genres.stream().map(g -> stored(g, category)).distinct().collect(Collectors.toList());
    }

    private static String stored(String genre, Category category) {
        String stored = STORED.getOrDefault(key(genre), genre);
        boolean translated = !stored.equals(genre);
        return translated && category == Category.SCREEN && stored.equals(ACTION) ? SCREEN_ACTION : stored;
    }

    private static String key(String name) {
        return name.trim().toLowerCase(Locale.ROOT);
    }
}
