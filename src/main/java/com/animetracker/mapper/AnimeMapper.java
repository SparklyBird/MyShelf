package com.animetracker.mapper;

import com.animetracker.dto.AnimeRequest;
import com.animetracker.dto.AnimeResponse;
import com.animetracker.model.Anime;
import com.animetracker.model.Category;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Objects;
import java.util.function.BiConsumer;
import java.util.function.Function;
import java.util.stream.Collectors;

@Component
public class AnimeMapper {

    public Anime toEntity(AnimeRequest animeRequest) {
        return Anime.builder()
                .russianName(animeRequest.getRussianName().trim())
                .japaneseName(animeRequest.getJapaneseName())
                .status(animeRequest.getStatus())
                .category(animeRequest.getCategory() == null ? Category.ANIME : animeRequest.getCategory())
                .adult(Boolean.TRUE.equals(animeRequest.getAdult()))
                .axed(Boolean.TRUE.equals(animeRequest.getAxed()))
                .kind(blankToNull(animeRequest.getKind()))
                .rating(animeRequest.getRating())
                .genres(joinGenres(animeRequest.getGenres()))
                .description(animeRequest.getDescription())
                .year(animeRequest.getYear())
                .episodeCount(animeRequest.getEpisodeCount())
                .episodesWatched(animeRequest.getEpisodesWatched())
                .imagePath(blankToNull(animeRequest.getImagePath()))
                .build();
    }

    public AnimeResponse toResponse(Anime anime) {
        AnimeResponse response = new AnimeResponse();
        response.setId(anime.getId());
        response.setRussianName(anime.getRussianName());
        response.setJapaneseName(anime.getJapaneseName());
        response.setStatus(anime.getStatus());
        response.setCategory(anime.getCategory());
        response.setAdult(anime.isAdult());
        response.setAxed(anime.isAxed());
        response.setKind(anime.getKind());
        response.setRating(anime.getRating());
        response.setGenres(splitGenres(anime.getGenres()));
        response.setImagePath(anime.getImagePath());
        response.setDescription(anime.getDescription());
        response.setYear(anime.getYear());
        response.setEpisodeCount(anime.getEpisodeCount());
        response.setEpisodesWatched(anime.getEpisodesWatched());
        response.setCreatedAt(anime.getCreatedAt());
        response.setUpdatedAt(anime.getUpdatedAt());
        return response;
    }

    public void updateEntity(Anime anime, AnimeRequest animeRequest) {
        anime.setRussianName(animeRequest.getRussianName().trim());
        anime.setJapaneseName(animeRequest.getJapaneseName());
        anime.setStatus(animeRequest.getStatus());
        if (animeRequest.getCategory() != null) anime.setCategory(animeRequest.getCategory());
        if (animeRequest.getAdult() != null) anime.setAdult(animeRequest.getAdult());
        if (animeRequest.getAxed() != null) anime.setAxed(animeRequest.getAxed());
        if (animeRequest.getKind() != null) anime.setKind(blankToNull(animeRequest.getKind()));
        anime.setRating(animeRequest.getRating());
        anime.setGenres(joinGenres(animeRequest.getGenres()));
        anime.setDescription(animeRequest.getDescription());
        anime.setYear(animeRequest.getYear());
        anime.setEpisodeCount(animeRequest.getEpisodeCount());
        anime.setEpisodesWatched(animeRequest.getEpisodesWatched());
        if (animeRequest.getImagePath() != null) anime.setImagePath(blankToNull(animeRequest.getImagePath()));
    }

    /**
     * Passes an edit on to the other entry of the same title. Only what has changed: in older libraries
     * the two can differ, and the rest of this entry may be the outdated one.
     */
    public void copyChanges(Anime before, Anime after, Anime to) {
        copy(before, after, to, Anime::getRussianName, Anime::setRussianName);
        copy(before, after, to, Anime::getJapaneseName, Anime::setJapaneseName);
        copy(before, after, to, Anime::getCategory, Anime::setCategory);
        copy(before, after, to, Anime::isAdult, Anime::setAdult);
        copy(before, after, to, Anime::isAxed, Anime::setAxed);
        copy(before, after, to, Anime::getKind, Anime::setKind);
        copy(before, after, to, Anime::getRating, Anime::setRating);
        copy(before, after, to, Anime::getGenres, Anime::setGenres);
        copy(before, after, to, Anime::getDescription, Anime::setDescription);
        copy(before, after, to, Anime::getYear, Anime::setYear);
        copy(before, after, to, Anime::getEpisodeCount, Anime::setEpisodeCount);
        copy(before, after, to, Anime::getEpisodesWatched, Anime::setEpisodesWatched);
        copy(before, after, to, Anime::getImagePath, Anime::setImagePath);
    }

    private static <T> void copy(Anime before, Anime after, Anime to, Function<Anime, T> get, BiConsumer<Anime, T> set) {
        if (!Objects.equals(get.apply(before), get.apply(after))) set.accept(to, get.apply(after));
    }

    private static String blankToNull(String value) { return value == null || value.isBlank() ? null : value; }

    private String joinGenres(List<String> genres) {
        if (genres == null || genres.isEmpty()) return null;
        return genres.stream().filter(Objects::nonNull).collect(Collectors.joining(","));
    }

    private List<String> splitGenres(String genres) {
        if (genres == null || genres.isBlank()) return Collections.emptyList();
        return Arrays.stream(genres.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .collect(Collectors.toList());
    }
}
