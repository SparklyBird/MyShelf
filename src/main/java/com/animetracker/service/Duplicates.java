package com.animetracker.service;

import com.animetracker.dto.AnimeRequest;
import com.animetracker.model.Anime;
import com.animetracker.model.AnimeStatus;
import com.animetracker.model.Category;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Finds the titles of a list that are already in the library. The same name in the same tracker is the same title
 * (a curly apostrophe makes no difference), except that a favorite is a second entry on purpose. Remakes share a name too: once there are several titles with
 * one name, the year tells them apart.
 */
final class Duplicates {

    private final Map<String, List<Integer>> saved = new HashMap<>();    // years by name
    private final Map<String, Set<Integer>> wanted = new HashMap<>();
    private final Set<String> taken = new HashSet<>();

    Duplicates(List<Anime> library, List<AnimeRequest> list) {
        library.forEach(a -> saved.computeIfAbsent(key(a.getCategory(), a.getRussianName(), a.getStatus()), k -> new ArrayList<>()).add(a.getYear()));
        list.forEach(r -> wanted.computeIfAbsent(key(r), k -> new HashSet<>()).add(r.getYear()));
    }

    /** Asked once for every title of the list, so its second copy is not new any more. */
    boolean isNew(AnimeRequest title) {
        String key = key(title);
        List<Integer> years = saved.getOrDefault(key, List.of());
        boolean remakes = years.size() > 1 || wanted.get(key).size() > 1;
        if (!years.isEmpty() && (!remakes || title.getYear() == null || years.contains(null) || years.contains(title.getYear()))) return false;
        return taken.add(key + "|" + title.getYear());
    }

    /** Entries of the library that say the same as an earlier one. */
    static List<Anime> in(List<Anime> library) {
        Set<String> seen = new HashSet<>();
        return library.stream().filter(a -> !seen.add(key(a.getCategory(), a.getRussianName(), a.getStatus()) + "|" + a.getYear()))
                .collect(Collectors.toList());
    }

    private static String key(AnimeRequest r) {
        return key(r.getCategory() == null ? Category.ANIME : r.getCategory(), r.getRussianName(), r.getStatus());
    }

    private static String key(Category category, String name, String status) {
        return category + "|" + AnimeStatus.FAVORITE.equals(status) + "|" + String.valueOf(name).trim().toLowerCase(Locale.ROOT).replace('’', '\'');
    }
}
