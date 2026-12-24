package com.animetracker.service;

import com.animetracker.dto.AnimeRequest;
import com.animetracker.model.Anime;

import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/** Values that no title can have. The form gets them back with a reason, a file is read without them. */
final class TitleRules {

    private TitleRules() {}

    private static final int MAX_LENGTH = 500;   // of the texts that have a limit in the database
    private static final int MIN_YEAR = 1800, MAX_YEAR = 2100, MAX_EPISODES = 100_000;
    private static final double MAX_RATING = 5;
    private static final Set<String> KINDS = Set.of("MANGA", "MANHWA", "MANHUA", "MOVIE", "SERIES");

    /** Refuses a title with a mistake in it. Values that were already saved like that (see before) can stay. */
    static void check(AnimeRequest title, Anime before) {
        if (isBlank(title.getRussianName())) fail("A title needs a name");
        checkNumber("Rating", title.getRating(), before.getRating(), 0, (int) MAX_RATING);
        checkNumber("Year", title.getYear(), before.getYear(), MIN_YEAR, MAX_YEAR);
        checkNumber("The number of episodes or chapters", title.getEpisodeCount(), before.getEpisodeCount(), 0, MAX_EPISODES);
        checkNumber("Progress", title.getEpisodesWatched(), before.getEpisodesWatched(), 0, MAX_EPISODES);
        if (isTooLong(title.getJapaneseName())) fail("The original name can have up to " + MAX_LENGTH + " characters");
        if (title.getGenres() != null && String.join(",", title.getGenres()).length() > MAX_LENGTH) fail("Too many genres");
        if (!isBlank(title.getKind()) && !KINDS.contains(title.getKind()) && !title.getKind().equals(before.getKind())) fail("Unknown type " + title.getKind());
        if (!isBlank(title.getImagePath()) && !title.getImagePath().equals(before.getImagePath())) checkPoster(title.getImagePath());
    }

    static void checkPoster(String address) {
        if (address == null || !address.matches("(https?://|/uploads/)\\S+")) fail("The image address must start with http:// or https://");
        if (isTooLong(address)) fail("The image address is too long. Save the image and upload it instead");
    }

    /** One bad value must not cost the whole import, so it is left out. */
    static void repair(AnimeRequest title) {
        if (isOutside(title.getRating(), 0, MAX_RATING)) title.setRating(null);
        if (isOutside(title.getYear(), MIN_YEAR, MAX_YEAR)) title.setYear(null);
        if (isOutside(title.getEpisodeCount(), 0, MAX_EPISODES)) title.setEpisodeCount(null);
        if (isOutside(title.getEpisodesWatched(), 0, MAX_EPISODES)) title.setEpisodesWatched(null);
        if (isTooLong(title.getJapaneseName())) title.setJapaneseName(title.getJapaneseName().substring(0, MAX_LENGTH));
        if (isTooLong(title.getImagePath())) title.setImagePath(null);
        String kind = isBlank(title.getKind()) ? null : title.getKind().trim().toUpperCase(Locale.ROOT);
        title.setKind(kind != null && KINDS.contains(kind) ? kind : null);
        if (title.getGenres() != null) {
            List<String> genres = title.getGenres().stream().filter(genre -> !isBlank(genre)).collect(Collectors.toList());
            while (String.join(",", genres).length() > MAX_LENGTH) genres.remove(genres.size() - 1);
            title.setGenres(genres);
        }
    }

    private static void checkNumber(String name, Number value, Number before, int min, int max) {
        if (isOutside(value, min, max) && !Objects.equals(value, before)) fail(name + " must be between " + min + " and " + max);
    }

    private static boolean isOutside(Number value, double min, double max) {
        return value != null && !(value.doubleValue() >= min && value.doubleValue() <= max);
    }

    private static boolean isTooLong(String text) { return text != null && text.length() > MAX_LENGTH; }

    private static boolean isBlank(String text) { return text == null || text.isBlank(); }

    private static void fail(String reason) { throw new IllegalArgumentException(reason); }
}
