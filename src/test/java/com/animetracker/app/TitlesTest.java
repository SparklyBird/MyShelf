package com.animetracker.app;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import com.animetracker.model.Category;

import java.util.Arrays;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** Adding, reading, changing, deleting, listing, counting, and searching titles. */
class TitlesTest extends RunningApp {

    // ─── adding and changing ──────────────────────────────────

    @ParameterizedTest
    @EnumSource(Category.class)
    void everyFieldIsSavedInEveryTracker(Category tracker) {
        Map<String, Object> sent = title("Берсерк «1997» 😀 <b>\"&'", "WATCHED", "category", tracker.name(), "japaneseName", "ベルセルク / Berserk",
                "rating", 4.5, "genres", List.of("Экшен", "Драма"), "description", "Line 1\n\nLine 2 — 100% \\ ; , \t end", "year", 1997,
                "episodeCount", 25, "episodesWatched", 0, "imagePath", "https://example.com/a.jpg?x=1&y=ä", "adult", true, "kind", "MANGA");

        JsonNode saved = read(add(sent));

        sent.forEach((field, value) -> assertThat((Object) JSON.convertValue(saved.get(field), Object.class)).as(field).isEqualTo(value));
        assertThat(saved.get("createdAt").isNull()).isFalse();
    }

    @Test
    void onlyNameAndTabAreNeeded() {
        JsonNode saved = read(add("Наруто", "WATCHING"));
        assertThat(saved.get("category").asText()).isEqualTo("ANIME");
        assertThat(saved.get("adult").asBoolean()).isFalse();
        assertThat(saved.get("genres")).isEmpty();
        for (String field : List.of("japaneseName", "rating", "year", "episodeCount", "episodesWatched", "imagePath", "description", "kind")) {
            assertThat(saved.get(field).isNull()).as(field).isTrue();
        }
    }

    @Test
    void spacesAroundTheNameAreDropped() {
        assertThat(add("  Наруто \n", "WATCHING").get("russianName").asText()).isEqualTo("Наруто");
    }

    @Test
    void everyFieldCanBeChangedAndCleared() {
        JsonNode saved = add("Старое", "WATCHING", "category", "READING", "japaneseName", "Old", "rating", 3, "genres", List.of("Драма"), "description", "Old text",
                "year", 2001, "episodeCount", 10, "episodesWatched", 5, "imagePath", "https://example.com/old.jpg", "adult", true, "kind", "MANGA");
        String path = "/api/anime/" + saved.get("id").asLong();

        JsonNode changed = put(path, title("Новое", "DROPPED", "category", "READING", "japaneseName", "New", "rating", 5, "genres", List.of("Спорт", "Школа"),
                "description", "New text", "year", 2002, "episodeCount", 20, "episodesWatched", 20, "imagePath", "https://example.com/new.jpg",
                "adult", false, "kind", "MANHWA")).json();
        assertThat(changed.get("russianName").asText()).isEqualTo("Новое");
        assertThat(changed.get("status").asText()).isEqualTo("DROPPED");
        assertThat(changed.get("genres")).hasSize(2);
        assertThat(changed.get("kind").asText()).isEqualTo("MANHWA");
        assertThat(changed.get("adult").asBoolean()).isFalse();

        // the page sends an empty text for a poster or a type that was removed
        JsonNode cleared = put(path, title("Новое", "DROPPED", "category", "READING", "genres", List.of(), "imagePath", "", "kind", "")).json();
        for (String field : List.of("japaneseName", "rating", "description", "year", "episodeCount", "episodesWatched", "imagePath", "kind")) {
            assertThat(cleared.get(field).isNull()).as(field).isTrue();
        }
        assertThat(cleared.get("genres")).isEmpty();
        assertThat(names(get("/api/anime?category=READING&status=DROPPED").json().get("content"))).containsExactly("Новое");
    }

    @Test
    void fieldsThatAreNotSentKeepTheirValue() {
        JsonNode saved = add("Наруто", "WATCHING", "category", "READING", "imagePath", "https://example.com/a.jpg", "adult", true, "kind", "MANGA");
        JsonNode changed = put("/api/anime/" + saved.get("id"), title("Наруто", "WATCHED")).json();
        assertThat(changed.get("imagePath").asText()).isEqualTo("https://example.com/a.jpg");
        assertThat(changed.get("category").asText()).isEqualTo("READING");
        assertThat(changed.get("kind").asText()).isEqualTo("MANGA");
        assertThat(changed.get("adult").asBoolean()).isTrue();
    }

    @Test
    void wrongValuesAreRefusedWithAReason() {
        String longText = "x".repeat(501);
        List<Map<String, Object>> wrong = List.of(
                title(null, "WATCHING"), title("  ", "WATCHING"), title("A", null), title("A", "NO_SUCH_TAB"), title("A", "TAB_7"),
                title("A", "WATCHING", "rating", 5.5), title("A", "WATCHING", "rating", -1),
                title("A", "WATCHING", "year", -5), title("A", "WATCHING", "year", 99999),
                title("A", "WATCHING", "episodeCount", -1), title("A", "WATCHING", "episodesWatched", -1),
                title("A", "WATCHING", "japaneseName", longText), title("A", "WATCHING", "imagePath", "https://example.com/" + longText),
                title("A", "WATCHING", "imagePath", "javascript:alert(1)"), title("A", "WATCHING", "kind", "NOVEL"));
        long id = add("Есть", "WATCHING").get("id").asLong();

        for (Map<String, Object> title : wrong) {
            for (Answer answer : List.of(post("/api/anime", title), put("/api/anime/" + id, title))) {
                assertThat(answer.status()).as("%s → %s", title, answer.text()).isEqualTo(400);
                assertThat(answer.error()).as("reason for " + title).isNotBlank();
            }
        }
        assertThat(titles.count()).isEqualTo(1);
        assertThat(get("/api/anime/" + id).json().get("russianName").asText()).isEqualTo("Есть");
    }

    @Test
    void brokenRequestsAreRefused() {
        assertThat(post("/api/anime", "{not json").status()).isEqualTo(400);
        assertThat(post("/api/anime", "[]").status()).isEqualTo(400);
        assertThat(post("/api/anime", "{\"russianName\":\"A\",\"status\":\"WATCHING\",\"category\":\"GAMES\"}").status()).isEqualTo(400);
        assertThat(post("/api/anime", "{\"russianName\":\"A\",\"status\":\"WATCHING\",\"year\":\"soon\"}").status()).isEqualTo(400);
        assertThat(get("/api/anime?status=WATCHING&category=GAMES").status()).isEqualTo(400);
        assertThat(get("/api/anime").status()).isEqualTo(400);
        assertThat(get("/api/anime/abc").status()).isEqualTo(400);
        assertThat(titles.count()).isZero();
    }

    @Test
    void aTitleThatDoesNotExistIsNotFound() {
        long gone = add("Удалено", "WATCHING").get("id").asLong();
        assertThat(delete("/api/anime/" + gone).status()).isEqualTo(204);

        String path = "/api/anime/" + gone;
        for (Answer answer : List.of(get(path), delete(path), put(path, title("A", "WATCHING")), put(path + "/adult?value=true", null),
                put(path + "/poster", Map.of("imagePath", "https://example.com/a.jpg")), upload(path + "/image", "a.png", "image/png", new byte[]{1}))) {
            assertThat(answer.status()).as(answer.text()).isEqualTo(404);
        }
    }

    // ─── lists ────────────────────────────────────────────────

    @Test
    void aLongTabComesPageByPageNewestFirst() {
        for (int i = 1; i <= 7; i++) add("T" + i, "WATCHING");
        add("Other tab", "DROPPED");
        add("Other tracker", "WATCHING", "category", "SCREEN");

        JsonNode first = get("/api/anime?status=WATCHING&page=0&size=3").json();
        assertThat(names(first.get("content"))).containsExactly("T7", "T6", "T5");
        assertThat(first.get("totalElements").asInt()).isEqualTo(7);
        assertThat(first.get("totalPages").asInt()).isEqualTo(3);
        assertThat(first.get("last").asBoolean()).isFalse();

        JsonNode last = get("/api/anime?status=WATCHING&page=2&size=3").json();
        assertThat(names(last.get("content"))).containsExactly("T1");
        assertThat(last.get("last").asBoolean()).isTrue();

        assertThat(get("/api/anime?status=WATCHING&page=9&size=3").json().get("content")).isEmpty();
        assertThat(get("/api/anime?status=WATCHING&size=0").status()).isEqualTo(400);
        assertThat(get("/api/anime?status=WATCHING&page=-1").status()).isEqualTo(400);
    }

    @Test
    void theListAndTheCountsLeaveOutAdultTitlesAndOtherTypes() {
        add("Manga", "WATCHING", "category", "READING", "kind", "MANGA");
        add("Adult manga", "WATCHING", "category", "READING", "kind", "MANGA", "adult", true);
        add("Manhwa", "WATCHING", "category", "READING", "kind", "MANHWA");
        add("Unknown type", "WATCHING", "category", "READING");

        String list = "/api/anime?category=READING&status=WATCHING";
        assertThat(names(get(list).json().get("content"))).hasSize(4);
        assertThat(names(get(list + "&hideAdult=true").json().get("content"))).containsExactly("Unknown type", "Manhwa", "Manga");
        assertThat(names(get(list + "&kind=MANGA").json().get("content"))).containsExactly("Adult manga", "Manga");
        assertThat(names(get(list + "&kind=MANGA&hideAdult=true").json().get("content"))).containsExactly("Manga");
        assertThat(get("/api/anime/counts?category=READING").json().get("WATCHING").asInt()).isEqualTo(4);
        assertThat(get("/api/anime/counts?category=READING&hideAdult=true").json().get("WATCHING").asInt()).isEqualTo(3);
    }

    /** Sorting only what is on the screen would show the wrong titles first, so the whole tab counts. */
    @ParameterizedTest
    @CsvSource({"date_desc,Б ё Е Ж z", "date_asc,z Ж Е ё Б", "name_asc,z Б Е ё Ж", "name_desc,Ж ё Е Б z", "rating_desc,ё z Ж Б Е", "rating_asc,Б Е Ж z ё",
            "episodes_desc,z Е Б ё Ж", "episodes_asc,Б ё Ж Е z", "nonsense,Б ё Е Ж z"})
    void aTabIsSortedAsAWhole(String sort, String expected) {
        add("z", "WATCHING", "rating", 4, "episodeCount", 100);
        add("Ж", "WATCHING", "rating", 1.5);
        add("Е", "WATCHING", "episodeCount", 12);
        add("ё", "WATCHING", "rating", 5);
        add("Б", "WATCHING");
        List<String> names = new java.util.ArrayList<>();
        for (int page = 0; page < 3; page++) names.addAll(names(get("/api/anime?status=WATCHING&size=2&page=" + page + "&sort=" + sort).json().get("content")));
        assertThat(String.join(" ", names)).isEqualTo(expected);
        for (String name : List.of("z", "Ж", "Е", "ё", "Б")) assertThat(names).containsOnlyOnce(name);
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', nullValues = "-", value = {"-|New Old Plain", "genres=Экшен|New Old", "genres=Драма,Спорт|Old", "genres=Экше|-", "yearFrom=2000|New", "yearTo=2000|Old",
            "yearFrom=1942&yearTo=1942|Old", "minRating=4|New", "minRating=0|New Old Plain", "noImage=true|Old Plain", "state=ENDED|New", "state=ONGOING|Old Plain", "state=|New Old Plain", "state=AXED|-", "state=NOT_AXED|New Old Plain", "genres=Экшен&yearTo=1990&minRating=2|Old", "genres=Экшен&minRating=5|-"})
    void filtersWorkOnTheWholeTabAndOnASearch(String filter, String expected) {
        add("Plain", "WATCHING");
        add("Old", "WATCHING", "year", 1942, "rating", 3, "genres", List.of("Экшен", "Драма"));
        add("New", "WATCHING", "year", 2020, "rating", 4, "genres", List.of("Экшен"), "imagePath", "https://example.com/a.jpg", "episodeCount", 12);
        String options = filter == null ? "" : "&" + filter;
        List<String> names = expected == null ? List.of() : List.of(expected.split(" "));

        JsonNode page = get("/api/anime?status=WATCHING&size=1" + options).json();
        assertThat(page.get("totalElements").asInt()).isEqualTo(names.size());
        assertThat(names(get("/api/anime?status=WATCHING" + options).json().get("content"))).containsExactlyElementsOf(names);
        assertThat(names(get("/api/anime/search?q=l" + options).json())).as("search").containsExactlyElementsOf(names.stream().filter(n -> n.contains("l")).toList());
    }

    @Test
    void countsKnowEveryTabOfOneTracker() {
        add("A", "WATCHING");
        add("B", "WATCHING");
        add("C", "DROPPED");
        add("D", "WATCHING", "category", "READING");

        JsonNode counts = get("/api/anime/counts").json();
        assertThat(counts.get("WATCHING").asInt()).isEqualTo(2);
        assertThat(counts.get("DROPPED").asInt()).isEqualTo(1);
        assertThat(counts.get("WILL_WATCH").asInt()).isZero();
        assertThat(get("/api/anime/counts?category=READING").json().has("FAVORITE")).isFalse();
        assertThat(counts.has("FAVORITE")).isTrue();
    }

    @Test
    void axedIsAMarkOfItsOwn() {
        long ended = add("Ended", "WATCHED", "category", "READING", "episodeCount", 90).get("id").asLong();
        long axed = add("Axed", "WATCHED", "category", "READING", "episodeCount", 45, "axed", true).get("id").asLong();
        add("Going on", "WATCHED", "category", "READING");
        String list = "/api/anime?category=READING&status=WATCHED&state=";
        assertThat(names(get(list + "AXED").json().get("content"))).containsExactly("Axed");
        assertThat(names(get(list + "ENDED").json().get("content"))).containsExactly("Ended");
        assertThat(names(get(list + "ONGOING").json().get("content"))).containsExactly("Going on");
        assertThat(names(get(list + "NOT_AXED").json().get("content"))).containsExactly("Going on", "Ended");
        assertThat(get(list + "nonsense").status()).isEqualTo(400);

        // an edit that does not mention the mark leaves it alone
        assertThat(put("/api/anime/" + axed, title("Axed", "DROPPED", "category", "READING")).json().get("axed").asBoolean()).isTrue();
        assertThat(put("/api/anime/" + axed + "/axed?value=false", "").json().get("axed").asBoolean()).isFalse();
        assertThat(put("/api/anime/" + ended + "/axed?value=true", "").json().get("axed").asBoolean()).isTrue();
        assertThat(put("/api/anime/999999/axed?value=true", "").status()).isEqualTo(404);
    }

    @Test
    void aFavoriteSharesTheAxedMark() {
        JsonNode title = add("Firefly", "WATCHED", "category", "SCREEN"), favorite = add("Firefly", "FAVORITE", "category", "SCREEN");
        put("/api/anime/" + title.get("id").asLong() + "/axed?value=true", "");
        assertThat(read(favorite).get("axed").asBoolean()).isTrue();
        put("/api/anime/" + favorite.get("id").asLong() + "/axed?value=false", "");
        assertThat(read(title).get("axed").asBoolean()).isFalse();
    }

    // ─── search ───────────────────────────────────────────────

    @Test
    void searchFindsPartsOfBothNamesInAnyCase() {
        add("Атака титанов", "WATCHED", "japaneseName", "Shingeki no Kyojin");
        add("Наруто", "WATCHING", "japaneseName", "Naruto");
        add("Атака", "WATCHING", "category", "READING");

        assertThat(found("атака")).containsExactly("Атака титанов");
        assertThat(found("ТИТАН")).containsExactly("Атака титанов");
        assertThat(found("kyoJIN")).containsExactly("Атака титанов");
        assertThat(found("наруто&status=WATCHED")).isEmpty();
        assertThat(found("нет такого")).isEmpty();
        assertThat(names(get("/api/anime/search?category=READING&q=" + encoded("атака")).json())).containsExactly("Атака");
    }

    @ParameterizedTest
    @ValueSource(strings = {"100%", "_", "\\", "'", "\"", "?", "Fate/stay", "#1", "+", "&", "<b>", "😀"})
    void searchTakesEveryCharacterLiterally(String query) {
        add("Начало " + query + " конец", "WATCHED");
        add("Другое", "WATCHED");
        Answer answer = get("/api/anime/search?q=" + encoded(query));
        assertThat(answer.status()).as(answer.text()).isEqualTo(200);
        assertThat(names(answer.json())).containsExactly("Начало " + query + " конец");
    }

    /** Names from the web often have curly apostrophes, keyboards type plain ones. */
    @Test
    void anApostropheIsFoundInEitherForm() {
        add("I’m Not the Hero", "WATCHED");
        add("It's Fine", "WATCHED", "japaneseName", "Don’t Worry");
        for (String query : List.of("i'm not", "I’M NOT")) assertThat(found(query)).as(query).containsExactly("I’m Not the Hero");
        for (String query : List.of("it's", "it’s", "don't", "don’t")) assertThat(found(query)).as(query).containsExactly("It's Fine");
        assertThat(post("/api/anime/bulk", List.of(title("I'm not the hero", "WATCHED"), title("It’s Fine", "WATCHED"))).json()).as("the same titles").isEmpty();
    }

    private List<String> found(String query) {
        String[] parts = query.split("&", 2);
        return names(get("/api/anime/search?q=" + encoded(parts[0]) + (parts.length > 1 ? "&" + parts[1] : "")).json());
    }

    // ─── many at once ─────────────────────────────────────────

    @Test
    void aPastedListSkipsDuplicatesAndEmptyLines() {
        add("Наруто", "WATCHED");
        Answer answer = post("/api/anime/bulk", List.of(title("наруто", "WATCHING"), title("Блич", "WATCHING"), title(" БЛИЧ ", "WATCHING"),
                title("  ", "WATCHING"), title("Новое", "WATCHING")));
        assertThat(answer.json()).hasSize(2);
        assertThat(namesIn("ANIME", "WATCHING")).containsExactlyInAnyOrder("Блич", "Новое");
    }

    @Test
    void theYearMattersOnlyWhenOneNameHasSeveralTitles() {
        add("Дюна", "WATCHED", "year", 1984);
        assertThat(post("/api/anime/bulk", List.of(title("Дюна", "WATCHED", "year", 1985))).json()).as("a corrected year").isEmpty();
        assertThat(post("/api/anime/bulk", List.of(title("Дюна", "WATCHED", "year", 1984), title("Дюна", "WATCHED", "year", 2021))).json()).as("a remake").hasSize(1);
        assertThat(post("/api/anime/bulk", List.of(title("Дюна", "WATCHED"))).json()).as("no year").isEmpty();
    }

    @Test
    void aPastedListStaysInItsOrder() {
        post("/api/anime/bulk", List.of(title("Первое", "WATCHING"), title("Второе", "WATCHING"), title("Третье", "WATCHING")));
        assertThat(namesIn("ANIME", "WATCHING")).containsExactly("Первое", "Второе", "Третье");
    }

    @Test
    void aPastedListWithAWrongTabAddsNothing() {
        Answer answer = post("/api/anime/bulk", Arrays.asList(title("A", "WATCHING"), title("B", "NO_SUCH_TAB")));
        assertThat(answer.status()).isEqualTo(400);
        assertThat(titles.count()).isZero();
        assertThat(post("/api/anime/bulk", List.of()).json()).isEmpty();
    }

    @Test
    void duplicatesCanBeRemoved() {
        add("Наруто", "WATCHED");
        add("наруто", "WATCHING");
        add("Наруто", "WATCHING", "category", "READING");   // another tracker
        add("Дюна", "WATCHED", "category", "SCREEN", "year", 1984);
        add("Дюна", "WATCHED", "category", "SCREEN", "year", 2021);   // a remake is not a duplicate
        assertThat(delete("/api/anime/dedupe").json().get("removed").asInt()).isEqualTo(1);
        assertThat(namesIn("ANIME", "WATCHED")).containsExactly("Наруто");
        assertThat(titles.count()).isEqualTo(4);
    }
}
