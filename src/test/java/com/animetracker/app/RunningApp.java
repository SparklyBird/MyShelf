package com.animetracker.app;

import com.animetracker.repository.AnimeRepository;
import com.animetracker.repository.TrackerTabRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Starts the whole app once for all tests of this package and talks to it over HTTP, like the page does.
 * The database is in memory and all folders are temporary ones, so the real library is never opened.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
abstract class RunningApp {

    static final Path FOLDER = temporaryFolder();
    static final Path UPLOADS = FOLDER.resolve("uploads");
    static final OutsideServices OUTSIDE = new OutsideServices();
    static final ObjectMapper JSON = new ObjectMapper();
    private static final HttpClient HTTP = HttpClient.newHttpClient();

    @LocalServerPort int port;
    @Autowired AnimeRepository titles;
    @Autowired TrackerTabRepository tabs;

    @DynamicPropertySource
    static void useTemporaryFolders(DynamicPropertyRegistry settings) {
        settings.add("spring.datasource.url", () -> "jdbc:h2:mem:tests;DB_CLOSE_DELAY=-1");
        settings.add("app.upload-dir", UPLOADS::toString);
        settings.add("app.backup-dir", () -> FOLDER.resolve("backups").toString());
        settings.add("tmdb.api.key", () -> "test-key");
        settings.add("app.sources.shikimori", () -> OUTSIDE.address("moved") + "," + OUTSIDE.address("shikimori"));
        for (String source : List.of("tenrai", "anilist", "google-translate", "mangadex", "mangadex-covers", "tmdb")) {
            settings.add("app.sources." + source, () -> OUTSIDE.address(source));
        }
    }

    private static Path temporaryFolder() {
        try {
            Path folder = Files.createTempDirectory("myshelf-test-");
            Runtime.getRuntime().addShutdownHook(new Thread(() -> {
                try (var files = Files.walk(folder)) {
                    files.sorted(java.util.Comparator.reverseOrder()).forEach(file -> file.toFile().delete());
                } catch (IOException ignored) { /* the system cleans its temporary folder */ }
            }));
            return folder;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @BeforeEach
    void startEmpty() {
        titles.deleteAll();
        tabs.deleteAll();
        OUTSIDE.reset();
    }

    // ─── requests ─────────────────────────────────────────────

    record Answer(int status, java.net.http.HttpHeaders headers, byte[] bytes) {
        String text() { return new String(bytes, StandardCharsets.UTF_8); }
        String header(String name) { return headers.firstValue(name).orElse(""); }
        JsonNode json() {
            try { return JSON.readTree(bytes); }
            catch (IOException e) { throw new AssertionError("Not JSON: " + text(), e); }
        }
        /** The text the page shows when something was refused. */
        String error() { return json().path("error").asText(); }
    }

    Answer send(String method, String path, String contentType, byte[] body) {
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(URI.create("http://localhost:" + port + path).toASCIIString()))
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofByteArray(body));
        if (contentType != null) request.header("Content-Type", contentType);
        try {
            HttpResponse<byte[]> response = HTTP.send(request.build(), HttpResponse.BodyHandlers.ofByteArray());
            return new Answer(response.statusCode(), response.headers(), response.body());
        } catch (IOException | InterruptedException e) {
            throw new AssertionError(method + " " + path + " failed", e);
        }
    }

    Answer get(String path) { return send("GET", path, null, null); }
    Answer delete(String path) { return send("DELETE", path, null, null); }
    Answer post(String path, Object body) { return send("POST", path, "application/json", toJson(body)); }
    Answer put(String path, Object body) { return send("PUT", path, "application/json", toJson(body)); }

    private static byte[] toJson(Object body) {
        try { return body instanceof String text ? text.getBytes(StandardCharsets.UTF_8) : JSON.writeValueAsBytes(body); }
        catch (IOException e) { throw new UncheckedIOException(e); }
    }

    Answer upload(String path, String filename, String type, byte[] content) {
        String boundary = "----test-boundary";
        ByteArrayOutputStream body = new ByteArrayOutputStream();
        body.writeBytes(("--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"" + filename
                + "\"\r\nContent-Type: " + type + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        body.writeBytes(content);
        body.writeBytes(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        return send("POST", path, "multipart/form-data; boundary=" + boundary, body.toByteArray());
    }

    Answer importFile(String category, String filename, byte[] content) {
        return upload("/api/anime/import?category=" + category, filename, "application/octet-stream", content);
    }
    Answer importFile(String category, String filename, String content) {
        return importFile(category, filename, content.getBytes(StandardCharsets.UTF_8));
    }

    static String encoded(String value) { return URLEncoder.encode(value, StandardCharsets.UTF_8); }

    // ─── titles ───────────────────────────────────────────────

    /** A title as the page sends it: name, tab, and any more fields as name and value pairs. */
    static Map<String, Object> title(String name, String status, Object... more) {
        Map<String, Object> title = new LinkedHashMap<>();
        title.put("russianName", name);
        title.put("status", status);
        for (int i = 0; i < more.length; i += 2) title.put((String) more[i], more[i + 1]);
        return title;
    }

    JsonNode add(Map<String, Object> title) {
        Answer answer = post("/api/anime", title);
        assertThat(answer.status()).as(answer.text()).isEqualTo(200);
        return answer.json();
    }
    JsonNode add(String name, String status, Object... more) { return add(title(name, status, more)); }

    JsonNode read(JsonNode title) { return get("/api/anime/" + title.get("id").asLong()).json(); }

    /** Names in one tab, in the order the page shows them. */
    List<String> namesIn(String category, String status) {
        return names(get("/api/anime?size=1000&category=" + category + "&status=" + encoded(status)).json().get("content"));
    }

    static List<String> names(JsonNode list) {
        List<String> names = new ArrayList<>();
        list.forEach(title -> names.add(title.get("russianName").asText()));
        return names;
    }
}
