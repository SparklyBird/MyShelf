package com.animetracker.app;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** A favorite is a second entry of the same title. The two must never drift apart. */
class FavoritesTest extends RunningApp {

    private JsonNode addWithFavorite(Object... more) {
        JsonNode title = add("Наруто", "WATCHED", more);
        add("Наруто", "FAVORITE", more);
        return title;
    }

    private JsonNode favorite() { return get("/api/anime?status=FAVORITE").json().get("content").get(0); }

    @Test
    void theTwoEntriesKnowEachOther() {
        JsonNode title = read(addWithFavorite());
        JsonNode favorite = read(favorite());
        assertThat(title.get("pairId")).isEqualTo(favorite.get("id"));
        assertThat(title.get("pairStatus").asText()).isEqualTo("FAVORITE");
        assertThat(favorite.get("pairId")).isEqualTo(title.get("id"));
        assertThat(favorite.get("pairStatus").asText()).isEqualTo("WATCHED");
        assertThat(read(add("Блич", "WATCHED")).has("pairId")).isFalse();
    }

    @Test
    void changesReachTheOtherEntry() {
        JsonNode title = addWithFavorite("year", 2002);
        put("/api/anime/" + title.get("id"), title("Naruto", "DROPPED", "rating", 4.5, "year", 2003, "description", "Ninja",
                "genres", List.of("Экшен"), "episodeCount", 220, "episodesWatched", 7, "japaneseName", "ナルト"));

        JsonNode favorite = favorite();
        assertThat(favorite.get("status").asText()).isEqualTo("FAVORITE");
        for (String field : List.of("russianName", "rating", "year", "description", "genres", "episodeCount", "episodesWatched", "japaneseName")) {
            assertThat(favorite.get(field)).as(field).isEqualTo(read(title).get(field));
        }

        put("/api/anime/" + favorite.get("id"), title("Наруто", "FAVORITE", "rating", 5));
        assertThat(read(title).get("rating").asDouble()).isEqualTo(5);
        assertThat(read(title).get("russianName").asText()).isEqualTo("Наруто");
        assertThat(read(title).get("status").asText()).isEqualTo("DROPPED");
    }

    /** Before the entries were kept alike, a favorite could stay behind. Rating it must not bring its old values back. */
    @Test
    void onlyWhatWasChangedReachesTheOtherEntry() {
        JsonNode title = add("Наруто", "WATCHED", "episodesWatched", 220, "description", "New", "year", 2002);
        JsonNode favorite = add("Наруто", "FAVORITE", "episodesWatched", 3, "description", "Old");
        put("/api/anime/" + favorite.get("id"), title("Наруто", "FAVORITE", "episodesWatched", 3, "description", "Old", "rating", 5));
        JsonNode after = read(title);
        assertThat(after.get("rating").asDouble()).isEqualTo(5);
        assertThat(after.get("episodesWatched").asInt()).isEqualTo(220);
        assertThat(after.get("description").asText()).isEqualTo("New");
        assertThat(after.get("year").asInt()).isEqualTo(2002);
    }

    @Test
    void posterAndAdultMarkAreShared() {
        JsonNode title = addWithFavorite();
        put("/api/anime/" + title.get("id") + "/poster", Map.of("imagePath", "https://example.com/new.jpg"));
        put("/api/anime/" + favorite().get("id") + "/adult?value=true", null);
        for (JsonNode entry : List.of(read(title), favorite())) {
            assertThat(entry.get("imagePath").asText()).isEqualTo("https://example.com/new.jpg");
            assertThat(entry.get("adult").asBoolean()).isTrue();
        }
    }

    @Test
    void deletingATitleDeletesItsFavoriteButNotTheOtherWayRound() {
        JsonNode title = addWithFavorite();
        delete("/api/anime/" + favorite().get("id"));
        assertThat(namesIn("ANIME", "WATCHED")).containsExactly("Наруто");

        add("Наруто", "FAVORITE");
        delete("/api/anime/" + title.get("id"));
        assertThat(titles.count()).isZero();
    }

    @Test
    void addingAFavoriteTwiceKeepsOne() {
        addWithFavorite();
        add("наруто", "FAVORITE");
        assertThat(namesIn("ANIME", "FAVORITE")).hasSize(1);
    }

    @Test
    void remakesWithTheSameNameAreNotMixedUp() {
        JsonNode old = add("Дюна", "WATCHED", "category", "SCREEN", "year", 1984);
        JsonNode remake = add("Дюна", "WATCHING", "category", "SCREEN", "year", 2021);
        add("Дюна", "FAVORITE", "category", "SCREEN", "year", 2021);

        assertThat(read(old).has("pairId")).isFalse();
        put("/api/anime/" + old.get("id") + "/poster", Map.of("imagePath", "https://example.com/1984.jpg"));
        put("/api/anime/" + old.get("id"), title("Дюна", "WATCHED", "category", "SCREEN", "year", 1984, "rating", 2));
        delete("/api/anime/" + old.get("id"));

        assertThat(read(remake).get("imagePath").isNull()).isTrue();
        JsonNode favorite = get("/api/anime?category=SCREEN&status=FAVORITE").json().get("content").get(0);
        assertThat(favorite.get("rating").isNull()).isTrue();
        assertThat(read(remake).get("pairId")).isEqualTo(favorite.get("id"));
    }

    @Test
    void aListCanAddATitleThatIsOnlyAFavorite() {
        add("Наруто", "FAVORITE");
        assertThat(post("/api/anime/bulk", List.of(title("Наруто", "WATCHING"))).json()).hasSize(1);
        assertThat(post("/api/anime/bulk", List.of(title("Наруто", "FAVORITE"))).json()).isEmpty();
    }
}
