package com.animetracker.dto;

import com.animetracker.model.Anime;
import lombok.Data;

import java.text.Collator;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

/**
 * Filters and order chosen on the page, for a tab as well as for a search. They work on the titles in memory:
 * there are a few thousand at most, and the database can neither sort Russian names properly nor look into the genres.
 */
@Data
public class ListOptions {

    private boolean hideAdult;
    private boolean noImage;
    private String kind;
    private State state;
    private List<String> genres = List.of();
    private Integer yearFrom;
    private Integer yearTo;
    private double minRating;
    private String sort = "date_desc";

    /** Only a manhwa that has ended has a known number of chapters. An axed one has neither ended nor does it go on. */
    public enum State { ENDED, ONGOING, AXED, NOT_AXED }

    public List<Anime> apply(List<Anime> titles) {
        return titles.stream().filter(this::matches).sorted(order()).collect(Collectors.toList());
    }

    private boolean matches(Anime a) {
        return !(hideAdult && a.isAdult())
                && !(noImage && a.getImagePath() != null)
                && (kind == null || kind.isBlank() || kind.equals(a.getKind()))
                && (state == null || isIn(state, a))
                && (genres.isEmpty() || a.getGenres() != null && Arrays.stream(a.getGenres().split(",")).anyMatch(genres::contains))
                && (yearFrom == null || a.getYear() != null && a.getYear() >= yearFrom)
                && (yearTo == null || a.getYear() != null && a.getYear() <= yearTo)
                && rating(a) >= minRating;
    }

    private static boolean isIn(State state, Anime a) {
        boolean hasEnd = a.getEpisodeCount() != null && a.getEpisodeCount() > 0;
        switch (state) {
            case AXED:     return a.isAxed();
            case NOT_AXED: return !a.isAxed();
            case ENDED:    return !a.isAxed() && hasEnd;
            default:       return !a.isAxed() && !hasEnd;
        }
    }

    private Comparator<Anime> order() {
        Comparator<Anime> newest = Comparator.comparing(Anime::getId).reversed();
        Collator names = Collator.getInstance(new Locale("ru"));   // knows Latin letters too
        Comparator<Anime> byName = (a, b) -> names.compare(a.getRussianName(), b.getRussianName());
        Comparator<Anime> byRating = Comparator.comparing(ListOptions::rating);
        Comparator<Anime> byEpisodes = Comparator.comparing(a -> a.getEpisodeCount() == null ? 0 : a.getEpisodeCount());
        switch (sort) {
            case "date_asc":      return newest.reversed();
            case "name_asc":      return byName.thenComparing(newest);
            case "name_desc":     return byName.reversed().thenComparing(newest);
            case "rating_asc":    return byRating.thenComparing(newest);
            case "rating_desc":   return byRating.reversed().thenComparing(newest);
            case "episodes_asc":  return byEpisodes.thenComparing(newest);
            case "episodes_desc": return byEpisodes.reversed().thenComparing(newest);
            default:              return newest;
        }
    }

    private static double rating(Anime a) { return a.getRating() == null ? 0 : a.getRating(); }
}
