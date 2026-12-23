package com.animetracker.service;

import com.animetracker.model.Category;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class GenresTest {

    private static final List<String> LANGUAGES = List.of("en", "zh", "ja", "ko");

    @Test
    void exportFindsItsWayBackInEveryLanguage() {
        List<String> anime = new ArrayList<>(Genres.NAMES.keySet());
        anime.remove(Genres.SCREEN_ACTION);
        List<String> screen = new ArrayList<>(Genres.NAMES.keySet());
        screen.remove(Genres.ACTION);

        for (String lang : LANGUAGES) {
            assertThat(Genres.toStored(Genres.translate(anime, lang), Category.ANIME)).as(lang).isEqualTo(anime);
            assertThat(Genres.toStored(Genres.translate(anime, lang), Category.READING)).as(lang).isEqualTo(anime);
            assertThat(Genres.toStored(Genres.translate(screen, lang), Category.SCREEN)).as(lang).isEqualTo(screen);
        }
    }

    @Test
    void everyGenreHasANameInEveryLanguage() {
        Genres.NAMES.forEach((stored, names) -> {
            assertThat(names.keySet()).as(stored).containsExactlyInAnyOrderElementsOf(LANGUAGES);
            // these characters separate genres in exports
            names.values().forEach(name -> assertThat(name).doesNotContain(",", ";", "|"));
        });
    }

    @Test
    void storedAndUnknownNamesStayAsTheyAre() {
        List<String> genres = List.of("Экшен", "Что-то своё");

        assertThat(Genres.translate(genres, "ru")).isEqualTo(genres);
        assertThat(Genres.toStored(genres, Category.ANIME)).isEqualTo(genres);
        assertThat(Genres.toStored(genres, Category.SCREEN)).isEqualTo(genres);
        assertThat(Genres.translate(genres, "en")).containsExactly("Action", "Что-то своё");
        assertThat(Genres.toStored(null, Category.ANIME)).isNull();
    }
}
