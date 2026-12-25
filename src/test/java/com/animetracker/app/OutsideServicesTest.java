package com.animetracker.app;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;

/** What the app asks other services, and what the page gets when they fail. */
class OutsideServicesTest extends RunningApp {

    private static final String ID = "0ae5f0b1-c7a5-4e3c-9f0d-1234567890ab";
    /** Characters that mean something in an address. */
    private static final String QUERY = "Spice & Wolf + 100% #1? «Волчица»=;/";

    @ParameterizedTest
    @CsvSource({"/api/tenrai/search,/tenrai/anime,q", "/api/tenrai/shikimori,/shikimori/animes,search", "/api/reading/mangadex,/mangadex/manga,title",
            "/api/reading/mangabaka,/mangabaka/series/search,q",
            "/api/screen/search,/tmdb/search/multi,query"})
    void theWholeSearchTextArrives(String path, String outside, String parameter) {
        OUTSIDE.answers(200, "application/json", "{\"data\":\"Наруто\"}");
        Answer answer = get(path + "?q=" + encoded(QUERY));
        assertThat(answer.status()).as(answer.text()).isEqualTo(200);
        assertThat(answer.json().get("data").asText()).isEqualTo("Наруто");
        assertThat(OUTSIDE.last().path()).isEqualTo(outside);
        assertThat(OUTSIDE.last().parameter(parameter)).containsExactly(QUERY);
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api/tenrai/anilist/search", "/api/reading/anilist"})
    void aniListGetsTheWholeSearchTextToo(String path) throws Exception {
        assertThat(get(path + "?q=" + encoded(QUERY)).status()).isEqualTo(200);
        assertThat(OUTSIDE.last().method()).isEqualTo("POST");
        assertThat(JSON.readTree(OUTSIDE.last().body()).at("/variables/search").asText()).isEqualTo(QUERY);
    }

    @Test
    void translationsKeepTheWholeText() {
        OUTSIDE.answers(200, "application/json", "[[[\"Рок и \",\"Rock & \"],[\"ролл\",\"roll\"],[null,null]],null,\"en\"]");
        String text = "Rock & roll; 50% + more #1";
        Answer answer = get("/api/tenrai/translate?sl=en&tl=ru&q=" + encoded(text));
        assertThat(OUTSIDE.last().parameter("q")).containsExactly(text);
        assertThat(OUTSIDE.last().parameter("sl")).containsExactly("en");
        assertThat(OUTSIDE.last().parameter("tl")).containsExactly("ru");
        assertThat(answer.json().at("/responseData/translatedText").asText()).isEqualTo("Рок и ролл");

        OUTSIDE.answers(200, "application/json", "[]");
        assertThat(get("/api/tenrai/translate?q=text").json().at("/responseData/translatedText").asText()).as("nothing translated").isEqualTo("text");
        OUTSIDE.answers(500, "text/plain", "down");
        assertThat(get("/api/tenrai/translate?q=text").json().at("/responseData/translatedText").asText()).as("translator is down").isEqualTo("text");
    }

    @ParameterizedTest
    @CsvSource({"/api/tenrai/details/7,/tenrai/anime/7", "/api/tenrai/pictures/anime/7,/tenrai/anime/7/pictures", "/api/tenrai/pictures/manga/7,/tenrai/manga/7/pictures",
            "/api/tenrai/anilist/details/7,/anilist", "/api/reading/covers/" + ID + ",/mangadex/cover", "/api/screen/details/tv/7,/tmdb/tv/7",
            "/api/screen/details/movie/7,/tmdb/movie/7", "/api/screen/images/tv/7,/tmdb/tv/7/images", "/api/reading/mangabaka/anilist/7,/mangabaka/source/anilist/7",
            "/api/reading/mangabaka/my-anime-list/7,/mangabaka/source/my-anime-list/7", "/api/reading/mangabaka/7/season,/mangabaka/series/7/images"})
    void detailsComeFromTheRightPlace(String path, String outside) {
        assertThat(get(path).status()).isEqualTo(200);
        assertThat(OUTSIDE.last().path()).isEqualTo(outside);
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api/tenrai/search?q=a", "/api/tenrai/shikimori?q=a", "/api/tenrai/details/7", "/api/tenrai/pictures/anime/7", "/api/tenrai/anilist/search?q=a",
            "/api/tenrai/anilist/details/7", "/api/reading/anilist?q=a", "/api/reading/mangadex?q=a", "/api/reading/covers/" + ID, "/api/screen/search?q=a",
            "/api/screen/details/tv/7", "/api/screen/images/tv/7", "/api/reading/mangabaka?q=a", "/api/reading/mangabaka/anilist/7", "/api/reading/mangabaka/7/volume"})
    void aServiceThatFailsIsReportedAsUnavailable(String path) {
        for (int status : new int[]{404, 429, 500}) {
            OUTSIDE.answers(status, "text/html", "<h1>error</h1>");
            Answer answer = get(path);
            assertThat(answer.status()).isEqualTo(503);
            assertThat(answer.error()).isNotBlank().doesNotContain("test-key");
        }
    }

    @Test
    void theNextAddressIsAskedWhenShikimoriHasMoved() {
        OUTSIDE.answers(200, "application/json", "[{\"id\":20}]");
        assertThat(get("/api/tenrai/shikimori?q=a").json().at("/0/id").asInt()).isEqualTo(20);
        assertThat(OUTSIDE.requests).extracting(OutsideServices.Request::path).containsExactly("/moved/animes", "/shikimori/animes");
    }

    @Test
    void servicesThatAskForItGetAUserAgent() {
        for (String path : new String[]{"/api/tenrai/shikimori?q=a", "/api/reading/mangadex?q=a", "/api/reading/mangabaka?q=a", "/api/reading/cover/" + ID + "/a.jpg"}) {
            get(path);
            assertThat(OUTSIDE.last().userAgent()).as(path).startsWith("AnimeTracker/");
        }
    }

    @Test
    void theKeyGoesToTmdbOnlyAndTheLanguageWithIt() {
        get("/api/screen/search?q=a&lang=ja");
        assertThat(OUTSIDE.last().parameter("api_key")).containsExactly("test-key");
        assertThat(OUTSIDE.last().parameter("language")).containsExactly("ja-JP");
        get("/api/screen/images/movie/7?langs=ru,en");
        assertThat(OUTSIDE.last().parameter("include_image_language")).containsExactly("ru,en,null");
        assertThat(OUTSIDE.last().parameter("language")).as("it would filter the posters").isEmpty();
        get("/api/screen/images/movie/7?langs=" + encoded("ru&api_key=x"));
        assertThat(OUTSIDE.last().parameter("api_key")).containsExactly("test-key");
    }

    @Test
    void mangaDexCoversPassThroughTheApp() {
        byte[] image = {1, 2, 3};
        OUTSIDE.answers(200, "image/jpeg", image);
        Answer cover = get("/api/reading/cover/" + ID + "/file-1.jpg.512.jpg");
        assertThat(cover.bytes()).isEqualTo(image);
        assertThat(cover.header("Content-Type")).isEqualTo("image/jpeg");
        assertThat(cover.header("Cache-Control")).contains("max-age");
        assertThat(OUTSIDE.last().path()).isEqualTo("/mangadex-covers/" + ID + "/file-1.jpg.512.jpg");

        OUTSIDE.answers(200, "text/html", "<h1>not an image</h1>");
        assertThat(get("/api/reading/cover/" + ID + "/a.jpg").status()).isEqualTo(502);
        OUTSIDE.answers(404, "image/jpeg", "");
        assertThat(get("/api/reading/cover/" + ID + "/a.jpg").status()).isEqualTo(502);
    }

    @Test
    void nothingElseCanBeFetchedThroughTheApp() {
        for (String path : new String[]{"/api/reading/cover/not-an-id/a.jpg", "/api/reading/cover/" + ID + "/a.html", "/api/reading/cover/" + ID + "/..%2Fa.jpg",
                "/api/reading/covers/not-an-id", "/api/tenrai/details/abc", "/api/screen/details/tv/abc",
                "/api/reading/mangabaka/anilist/abc", "/api/reading/mangabaka/kitsu/7", "/api/reading/mangabaka/7/banner"}) {
            assertThat(get(path).status()).as(path).isIn(400, 404);
        }
        assertThat(OUTSIDE.requests).isEmpty();
    }
}
