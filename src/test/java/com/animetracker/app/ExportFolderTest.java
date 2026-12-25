package com.animetracker.app;

import com.animetracker.service.ExportFolder;
import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledOnOs;
import org.junit.jupiter.api.condition.OS;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

/** Exports saved straight into a folder of this computer. */
class ExportFolderTest extends RunningApp {

    private Path folder;

    @BeforeEach
    void newFolder() throws IOException {
        folder = Files.createTempDirectory(FOLDER, "Мои exports ");
    }

    private Answer check(Object path, boolean create) {
        Map<String, Object> request = new LinkedHashMap<>();
        request.put("folder", path == null ? null : path.toString());
        request.put("create", create);
        return post("/api/exports/folder", request);
    }

    private Answer save(Path to, String tracker, String format) {
        return post("/api/exports", Map.of("folder", to.toString(), "format", format, "category", tracker, "genres", "en"));
    }

    private static List<String> filesIn(Path folder) throws IOException {
        try (Stream<Path> files = Files.list(folder)) {
            return files.map(file -> file.getFileName().toString()).sorted().toList();
        }
    }

    // ─── saving ───────────────────────────────────────────────

    @ParameterizedTest
    @CsvSource({"ANIME,anime", "READING,reading", "SCREEN,movies-series"})
    void savesTheSameFilesAsADownload(String tracker, String name) throws IOException {
        add("Наруто, часть 1", "WATCHED", "category", tracker, "genres", List.of("Драма"), "rating", 4.5);
        for (String format : List.of("json", "csv", "txt", "xlsx")) {
            Answer answer = save(folder, tracker, format);
            assertThat(answer.status()).as(answer.text()).isEqualTo(200);
            Path file = folder.resolve(name + "-tracker." + format);
            assertThat(answer.json().get("file").asText()).isEqualTo(file.toString());
            byte[] saved = Files.readAllBytes(file);
            if (!format.equals("xlsx") && !format.equals("txt")) {   // the other two know the time they were made
                assertThat(saved).isEqualTo(get("/api/anime/export/" + format + "?genres=en&category=" + tracker).bytes());
            }
            titles.deleteAll();
            assertThat(importFile(tracker, file.getFileName().toString(), saved).json().get("imported").asInt()).as(format).isEqualTo(1);
        }
    }

    @Test
    void neverReplacesAFile() throws IOException {
        add("Наруто", "WATCHING");
        Files.writeString(folder.resolve("anime-tracker.json"), "mine");
        Files.writeString(folder.resolve("anime-tracker (2).json"), "mine too");
        assertThat(save(folder, "ANIME", "json").json().get("file").asText()).endsWith("anime-tracker (1).json");
        assertThat(save(folder, "ANIME", "JSON").json().get("file").asText()).endsWith("anime-tracker (3).json");
        assertThat(filesIn(folder)).containsExactlyInAnyOrder("anime-tracker.json", "anime-tracker (1).json", "anime-tracker (2).json", "anime-tracker (3).json");
        assertThat(folder.resolve("anime-tracker.json")).hasContent("mine");
        assertThat(Files.readString(folder.resolve("anime-tracker (3).json"))).contains("Наруто");
    }

    @Test
    void saysWhyItDidNotSave() throws IOException {
        Path gone = folder.resolve("gone");
        assertThat(save(gone, "ANIME", "json").status()).isEqualTo(400);
        assertThat(save(gone, "ANIME", "json").error()).isEqualTo("There is no folder " + gone);
        assertThat(gone).doesNotExist();
        assertThat(save(folder, "ANIME", "xml").error()).contains("xml");
        assertThat(filesIn(folder)).isEmpty();
    }

    // ─── choosing a folder ────────────────────────────────────

    @Test
    void createsAFolderOnlyWhenAsked() throws IOException {
        Path wanted = folder.resolve("a").resolve("b");
        JsonNode missing = check(wanted, false).json();
        assertThat(missing.get("exists").asBoolean()).isFalse();
        assertThat(missing.get("folder").asText()).isEqualTo(wanted.toString());
        assertThat(filesIn(folder)).isEmpty();

        assertThat(check(wanted, true).json().get("exists").asBoolean()).isTrue();
        assertThat(check(wanted, false).json().get("exists").asBoolean()).isTrue();
        await().untilAsserted(() -> assertThat(filesIn(wanted)).as("nothing is left from the check").isEmpty());
    }

    @Test
    void understandsPastedPaths() {
        String slash = folder.getFileSystem().getSeparator();
        for (String typed : List.of("\"" + folder + "\"", "  " + folder + slash + " ", "\"" + folder + slash + "\"", folder + slash + "x" + slash + "..")) {
            JsonNode answer = check(typed, false).json();
            assertThat(answer.path("folder").asText()).as(typed).isEqualTo(folder.toString());
            assertThat(answer.path("exists").asBoolean()).as(typed).isTrue();
        }
        Path home = Path.of(System.getProperty("user.home"));
        assertThat(ExportFolder.parse("~")).isEqualTo(home);
        assertThat(ExportFolder.parse("~/Exports")).isEqualTo(home.resolve("Exports"));
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "  ", "\"\"", "no-such-folder", "./no-such-folder", "../no-such-folder", "~no-such-folder", "a\0b"})
    void asksForTheWholePath(String typed) {
        for (boolean create : new boolean[]{false, true}) {
            Answer answer = check(typed, create);
            assertThat(answer.status()).isEqualTo(400);
            assertThat(answer.error()).startsWith("Write the whole path, for example ");
        }
        assertThat(Path.of("no-such-folder")).doesNotExist();
    }

    @ParameterizedTest
    @ValueSource(strings = {"F:", "F:exports", "\\exports", "/exports", "F:\\a?b", "F:\\a|b"})
    @EnabledOnOs(OS.WINDOWS)
    void windowsPathsNeedADriveAndNoForbiddenCharacters(String typed) {
        assertThat(check(typed, true).error()).startsWith("Write the whole path, for example ");
    }

    @Test
    void aFileIsNotAFolder() throws IOException {
        Path file = Files.writeString(folder.resolve("list.txt"), "mine");
        assertThat(check(file, true).error()).isEqualTo(file + " is a file, not a folder");
        assertThat(check(file.resolve("inside"), true).error()).contains("cannot write to");
        assertThat(save(file, "ANIME", "json").status()).isEqualTo(400);
        assertThat(file).hasContent("mine");
    }
}
