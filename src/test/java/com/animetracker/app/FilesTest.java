package com.animetracker.app;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import static org.assertj.core.api.Assertions.assertThat;

/** Export and import: nothing may get lost on the way out and back in, and bad files must do no harm. */
class FilesTest extends RunningApp {

    // ─── there and back ───────────────────────────────────────

    /** Names and texts that look like parts of a file format. */
    private static final List<String> TRICKY = List.of("Блич, часть 1; \"TV\"", "#Compass 2.0", "# Watching", "# Not a tab", "---", "***", "=1+1", "86", "\\ backslash",
            "Year : 2020", "Description", "a\tb", "Très «bien» — 日本語 한국어 😀", "'quoted'", "x".repeat(400), "(untitled)", "Steins;Gate", "null");
    private static final String TEXT = "First line, with; \"signs\"\n\n    indented\n# Watching\n---\nYear : 1\nLast\u2028line\u0085end";

    @ParameterizedTest
    @CsvSource({"ANIME,json", "ANIME,csv", "ANIME,txt", "ANIME,xlsx", "READING,json", "READING,csv", "READING,txt", "READING,xlsx",
            "SCREEN,json", "SCREEN,csv", "SCREEN,txt", "SCREEN,xlsx"})
    void aBackupBringsEverythingBack(String tracker, String format) {
        List<Map<String, Object>> added = put("/api/tabs?category=" + tracker, Map.of("tabs", withTab(tracker, "On hold"))).status() == 200 ? new ArrayList<>() : null;
        String hold = get("/api/tabs").json().get(tracker).get(tracker.equals("READING") ? 4 : 5).get("code").asText();
        String kind = tracker.equals("READING") ? "MANHUA" : tracker.equals("SCREEN") ? "SERIES" : null;
        for (String name : TRICKY) added.add(title(name, "WATCHING", "category", tracker));
        added.add(title("Всё сразу", "DROPPED", "category", tracker, "japaneseName", "All, \"at\" once", "rating", 0.5, "genres", List.of("Драма", "Моя метка"),
                "description", TEXT, "year", 1942, "episodeCount", 1200, "episodesWatched", 0, "imagePath", "https://example.com/a,b;c.jpg?d=1&e=2", "adult", true, "axed", true, "kind", kind));
        added.add(title("Только просмотрено", hold, "category", tracker, "episodesWatched", 7, "rating", 5));
        added.add(title("Дюна", "WATCHED", "category", tracker, "year", 1984));
        added.add(title("Дюна", "WATCHED", "category", tracker, "year", 2021));
        added.forEach(this::add);
        if (!tracker.equals("READING")) add(title("Всё сразу", "FAVORITE", "category", tracker, "rating", 0.5));
        Map<String, List<JsonNode>> before = library(tracker);

        Answer file = get("/api/anime/export/" + format + "?category=" + tracker);
        assertThat(file.header("Content-Disposition")).contains("attachment").contains("-tracker." + format);
        titles.deleteAll();
        tabs.deleteAll();
        Answer answer = importFile("ANIME", "backup." + format, file.bytes());

        assertThat(answer.status()).as(answer.text()).isEqualTo(200);
        assertThat(answer.json().get("skipped").asInt()).as("skipped").isZero();
        Map<String, List<JsonNode>> after = library(tracker);
        assertThat(after.keySet()).isEqualTo(before.keySet());
        before.forEach((tab, list) -> assertThat(after.get(tab)).as(tab).containsExactlyElementsOf(list));
        assertThat(importFile("ANIME", "backup." + format, file.bytes()).json().get("imported").asInt()).as("added by a second import").isZero();
    }

    /** Files written when Axed was a tab of Reading. */
    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "a.json|[{\"russianName\":\"Tower\",\"status\":\"AXED\",\"episodeCount\":45},{\"russianName\":\"Other\",\"status\":\"WATCHED\"}]",
            "a.csv|russianName,status,episodeCount\\nTower,AXED,45\\nOther,WATCHED,",
            "a.txt|# Axed (1)\\nTower\\n  Episodes : — / 45\\n# Finished (1)\\nOther"})
    void oldBackupsPutAxedTitlesIntoFinished(String name, String content) {
        assertThat(importFile("READING", name, content.replace("\\n", "\n")).json().get("imported").asInt()).isEqualTo(2);
        assertThat(namesIn("READING", "WATCHED")).containsExactly("Tower", "Other");
        assertThat(names(get("/api/anime?category=READING&status=WATCHED&state=AXED").json().get("content"))).containsExactly("Tower");
        assertThat(get("/api/tabs").json().get("READING")).hasSize(4);
    }

    @Test
    void anOwnTabNamedAxedIsStillATab() {
        put("/api/tabs?category=READING", Map.of("tabs", withTab("READING", "Axed")));
        importFile("READING", "a.csv", "russianName,status\nTower,Axed");
        String code = get("/api/tabs").json().get("READING").get(4).get("code").asText();
        assertThat(namesIn("READING", code)).containsExactly("Tower");
    }

    private List<Object> withTab(String tracker, String name) {
        List<Object> list = new ArrayList<>();
        get("/api/tabs").json().get(tracker).forEach(list::add);
        list.add(Map.of("name", name, "color", "#A78BFA"));
        return list;
    }

    /** Tab name, then its titles in order, without what belongs to one database only. */
    private Map<String, List<JsonNode>> library(String tracker) {
        Map<String, List<JsonNode>> library = new LinkedHashMap<>();
        for (JsonNode tab : get("/api/tabs").json().get(tracker)) {
            List<JsonNode> list = new ArrayList<>();
            for (JsonNode title : get("/api/anime?size=1000&category=" + tracker + "&status=" + tab.get("code").asText()).json().get("content")) {
                ((ObjectNode) title).remove(List.of("id", "createdAt", "updatedAt", "status"));
                if (title.get("description").isTextual()) {   // every format may write line breaks in its own way
                    ((ObjectNode) title).put("description", title.get("description").asText().replaceAll("\\R", "\n"));
                }
                list.add(title);
            }
            if (!list.isEmpty()) library.put(tab.get("name").asText(), list);
        }
        return library;
    }

    @ParameterizedTest
    @ValueSource(strings = {"json", "csv", "txt", "xlsx", "JSON"})
    void anEmptyLibraryCanBeExported(String format) {
        Answer file = get("/api/anime/export/" + format + "?category=READING");
        assertThat(file.status()).isEqualTo(200);
        assertThat(file.bytes()).isNotEmpty();
        assertThat(importFile("READING", "empty." + format, file.bytes()).json().get("imported").asInt()).isZero();
    }

    @Test
    void unknownExportFormatsAreRefused() {
        assertThat(get("/api/anime/export/xml").status()).isEqualTo(400);
        assertThat(get("/api/anime/export/xls").status()).isEqualTo(400);
    }

    @ParameterizedTest
    @CsvSource({"ru,Экшен", "en,Action", "zh,动作", "ja,アクション", "ko,액션"})
    void genresAreExportedInTheChosenLanguageAndUnderstoodAgain(String language, String action) {
        add("Наруто", "WATCHING", "genres", List.of("Экшен"));
        for (String format : List.of("json", "csv", "txt", "xlsx")) {
            Answer file = get("/api/anime/export/" + format + "?genres=" + language);
            if (!format.equals("xlsx")) assertThat(file.text()).as(format).contains(action);
            titles.deleteAll();
            importFile("ANIME", "a." + format, file.bytes());
            assertThat(get("/api/anime?status=WATCHING").json().at("/content/0/genres/0").asText()).as(format).isEqualTo("Экшен");
        }
    }

    // ─── files from other programs ────────────────────────────

    private static final String[] HEADER = {"russianName", "status", "rating", "genres", "year"};
    private static final String[] ROW = {"Наруто", "WATCHED", "4,5", "Экшен", "2002"};

    @ParameterizedTest
    @ValueSource(strings = {";", "\t", ","})
    void tablesCanUseAnySeparator(String separator) {
        String row = String.join(separator, ROW).replace("4,5", separator.equals(",") ? "\"4,5\"" : "4,5");
        for (String lineEnd : List.of("\r\n", "\n", "\r")) {
            startEmpty();
            importFile("ANIME", "a.csv", String.join(separator, HEADER) + lineEnd + row + lineEnd + "Steins;Gate".replace(separator, " ") + lineEnd);
            assertThat(namesIn("ANIME", "WATCHED")).containsExactly("Наруто");
            JsonNode title = get("/api/anime?status=WATCHED").json().at("/content/0");
            assertThat(title.get("rating").asDouble()).isEqualTo(4.5);
            assertThat(title.get("year").asInt()).isEqualTo(2002);
            assertThat(titles.count()).isEqualTo(2);
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"UTF-8", "UTF-16LE", "UTF-16BE", "windows-1251"})
    void otherEncodingsAreRecognized(String encoding) throws IOException {
        for (String format : List.of("csv", "txt")) {
            startEmpty();
            String text = (encoding.startsWith("UTF") ? "\uFEFF" : "") + (format.equals("csv") ? "russianName,status\r\nНаруто,WATCHED\r\n" : "# Finished\r\nНаруто\r\n");
            importFile("ANIME", "a." + format, text.getBytes(Charset.forName(encoding)));
            assertThat(namesIn("ANIME", "WATCHED")).as(format).containsExactly("Наруто");
        }
    }

    @Test
    void aPlainListOfNamesIsEnough() {
        assertThat(importFile("READING", "list.txt", "Berserk\n\n  Vagabond  \n#Compass 2.0\nSteins;Gate, the manga\n").json().get("imported").asInt()).isEqualTo(4);
        assertThat(namesIn("READING", "WILL_WATCH")).containsExactly("Berserk", "Vagabond", "#Compass 2.0", "Steins;Gate, the manga");
        assertThat(importFile("ANIME", "list", "Наруто").json().get("imported").asInt()).isEqualTo(1);
        assertThat(importFile("ANIME", "list.csv", "Steins;Gate\nБлич\n").json().get("imported").asInt()).isEqualTo(2);
        assertThat(namesIn("ANIME", "WILL_WATCH")).contains("Steins;Gate", "Блич");
    }

    @Test
    void excelFilesSavedAgainCanBeRead() throws IOException {
        // Excel moves texts to a shared list and writes numbers without quotes
        byte[] file = xlsx("<si><t>Title</t></si><si><t>Status</t></si><si><t>Rating</t></si><si><r><t>На</t></r><r><t>руто</t></r></si><si><t>Finished</t></si>",
                "<row r=\"1\"><c r=\"A1\" t=\"s\"><v>0</v></c><c r=\"C1\" t=\"s\"><v>1</v></c><c r=\"D1\" t=\"s\"><v>2</v></c></row>"
                + "<row r=\"2\"><c r=\"A2\" t=\"s\"><v>3</v></c><c r=\"C2\" t=\"s\"><v>4</v></c><c r=\"D2\"><v>4.5</v></c></row>"
                + "<row r=\"3\"><c r=\"A3\"><v>86</v></c></row><row r=\"4\"/>");
        assertThat(importFile("ANIME", "a.xlsx", file).json().get("imported").asInt()).isEqualTo(2);
        assertThat(get("/api/anime?status=WATCHED").json().at("/content/0/rating").asDouble()).isEqualTo(4.5);
        assertThat(namesIn("ANIME", "WILL_WATCH")).containsExactly("86");
    }

    private static byte[] xlsx(String strings, String rows) throws IOException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(bytes)) {
            String ns = " xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"";
            for (Map.Entry<String, String> part : Map.of("xl/sharedStrings.xml", "<sst" + ns + ">" + strings + "</sst>",
                    "xl/worksheets/sheet1.xml", "<worksheet" + ns + "><sheetData>" + rows + "</sheetData></worksheet>").entrySet()) {
                zip.putNextEntry(new ZipEntry(part.getKey()));
                zip.write(part.getValue().getBytes(StandardCharsets.UTF_8));
            }
        }
        return bytes.toByteArray();
    }

    // ─── files with mistakes ──────────────────────────────────

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {"a.json|{not json", "a.json|{\"russianName\":\"A\"}", "a.json|\"text\"", "a.json|[{\"russianName\":\"A\",\"category\":\"GAMES\"}]",
            "a.xlsx|not a zip file", "a.csv|''", "a.txt|''"})
    void brokenFilesAreRefusedWithAReason(String filename, String content) {
        add("Наруто", "WATCHING");
        Answer answer = importFile("ANIME", filename, content);
        assertThat(answer.status()).as(answer.text()).isEqualTo(400);
        assertThat(answer.error()).isNotBlank();
        assertThat(titles.count()).isEqualTo(1);
    }

    @Test
    void oneBadValueDoesNotStopTheImport() {
        String longText = "x".repeat(600);
        String json = "[null, {\"russianName\":\"Плохое\",\"status\":\"WATCHED\",\"rating\":9,\"year\":99999,\"episodeCount\":-3,\"episodesWatched\":-1,\"kind\":\"" + longText
                + "\",\"imagePath\":\"https://example.com/" + longText + "\",\"japaneseName\":\"" + longText + "\",\"genres\":[null,\"\",\"" + longText + "\"]},"
                + "{\"russianName\":\"\"},{\"status\":\"WATCHED\"},{\"russianName\":\"Хорошее\",\"status\":\"WATCHED\",\"rating\":4}]";
        Answer answer = importFile("ANIME", "a.json", json);
        assertThat(answer.status()).as(answer.text()).isEqualTo(200);
        assertThat(namesIn("ANIME", "WATCHED")).containsExactlyInAnyOrder("Плохое", "Хорошее");
        for (JsonNode title : get("/api/anime?status=WATCHED").json().get("content")) {
            if (!title.get("russianName").asText().equals("Плохое")) continue;
            for (String field : List.of("rating", "year", "episodeCount", "episodesWatched", "kind", "imagePath")) assertThat(title.get(field).isNull()).as(field).isTrue();
        }
        startEmpty();
        importFile("ANIME", "a.csv", "russianName,status,rating,year\nНаруто,WATCHED,nine,soon\nБлич,WATCHED,11,-5\n");
        assertThat(namesIn("ANIME", "WATCHED")).containsExactlyInAnyOrder("Наруто", "Блич");
    }

    @Test
    void duplicatesAreSkippedAndCounted() {
        add("Наруто", "WATCHING");
        JsonNode answer = importFile("ANIME", "a.txt", "наруто\nБлич\nБЛИЧ\n").json();
        assertThat(answer.get("parsed").asInt()).isEqualTo(3);
        assertThat(answer.get("imported").asInt()).isEqualTo(1);
        assertThat(answer.get("skipped").asInt()).isEqualTo(2);
    }

    // ─── tabs in files ────────────────────────────────────────

    @Test
    void aTabOnlyTheFileKnowsIsAddedOnceItHasTitles() {
        JsonNode answer = importFile("ANIME", "a.csv", "russianName,status\nНаруто,On hold\nБлич,on HOLD\n").json();
        assertThat(answer.get("newTabs")).hasSize(1);
        assertThat(get("/api/tabs").json().at("/ANIME/5/name").asText()).isEqualTo("On hold");

        assertThat(importFile("ANIME", "a.csv", "russianName,status\nНаруто,Another\n").json().get("newTabs")).isEmpty();
        assertThat(get("/api/tabs").json().get("ANIME")).hasSize(6);
    }

    @Test
    void aBigLibraryIsImportedInReasonableTime() {
        StringBuilder list = new StringBuilder();
        for (int i = 0; i < 3000; i++) list.append("Тайтл ").append(i).append('\n');
        long start = System.nanoTime();
        assertThat(importFile("ANIME", "a.txt", list.toString()).json().get("imported").asInt()).isEqualTo(3000);
        assertThat(importFile("ANIME", "a.txt", list.toString()).json().get("skipped").asInt()).isEqualTo(3000);
        assertThat((System.nanoTime() - start) / 1_000_000_000).as("seconds for two imports of 3000 titles").isLessThan(30);
    }
}
