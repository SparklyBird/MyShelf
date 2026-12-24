package com.animetracker.app;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

/** The page itself, its files, and a check that the tests stay away from the real library. */
class PageFilesTest extends RunningApp {

    @Autowired DataSource database;

    @Test
    void thePageAndAllItsFilesAreServed() {
        Answer page = get("/");
        assertThat(page.status()).isEqualTo(200);
        List<String> files = Pattern.compile("(?:src|href)=\"(/[^\"]+)\"").matcher(page.text()).results().map(m -> m.group(1)).collect(Collectors.toList());
        assertThat(files).hasSizeGreaterThan(4);
        for (String file : files) assertThat(get(file).status()).as(file).isEqualTo(200);
        assertThat(get("/js/no-such-file.js").status()).isEqualTo(404);
        assertThat(get("/uploads/no-such-file.png").status()).isEqualTo(404);
    }

    /** A button that calls a function nobody wrote fails only when it is pressed. */
    @Test
    void everyFunctionThePageCallsExists() {
        String page = get("/").text();
        String scripts = List.of("lang", "tabs", "app", "posters").stream().map(name -> get("/js/" + name + ".js").text()).collect(Collectors.joining("\n"));
        Matcher calls = Pattern.compile("on(?:click|change|input)=\\\\?\"(?:event\\.stopPropagation\\(\\);)?(\\w+)\\(").matcher(page + scripts);
        int found = 0;
        while (calls.find()) {
            assertThat(scripts).as(calls.group()).containsPattern("function " + calls.group(1) + "\\b");
            found++;
        }
        assertThat(found).isGreaterThan(20);
    }

    /** The stored name is the Russian one. */
    @Test
    void everyGenreHasANameInEveryLanguage() {
        JsonNode genres = get("/genres.json").json();
        String script = get("/js/app.js").text();
        for (String list : List.of("GENRES", "SCREEN_GENRES")) {
            Matcher block = Pattern.compile("const " + list + " = \\[([^\\]]+)\\]").matcher(script);
            assertThat(block.find()).isTrue();
            Matcher genre = Pattern.compile("'([^']+)'").matcher(block.group(1));
            while (genre.find()) {
                for (String language : List.of("en", "zh", "ja", "ko")) {
                    assertThat(genres.path(genre.group(1)).path(language).asText()).as("%s in %s", genre.group(1), language).isNotBlank();
                }
            }
        }
    }

    @Test
    void openingTheExitAddressDoesNotCloseTheApp() {
        assertThat(get("/api/system/shutdown").status()).isEqualTo(405);
        assertThat(get("/api/tabs").status()).isEqualTo(200);
    }

    @Test
    void testsNeverOpenTheRealLibrary() throws SQLException {
        try (Connection connection = database.getConnection()) {
            assertThat(connection.getMetaData().getURL()).startsWith("jdbc:h2:mem:");
        }
        assertThat(UPLOADS.toString()).contains("myshelf-test-");
    }
}
