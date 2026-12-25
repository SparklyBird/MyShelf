package com.animetracker.app;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

/** Uploaded images: saved, shown, replaced, and cleaned up. */
class PostersTest extends RunningApp {

    private static final byte[] IMAGE = {(byte) 0x89, 'P', 'N', 'G', 1, 2, 3};

    private Answer uploadTo(JsonNode title, String filename, String type, byte[] content) {
        return upload("/api/anime/" + title.get("id") + "/image", filename, type, content);
    }

    private static List<Path> uploadedFiles() throws IOException {
        if (!Files.exists(UPLOADS)) return List.of();
        try (var files = Files.list(UPLOADS)) { return files.collect(Collectors.toList()); }
    }

    @ParameterizedTest
    @CsvSource({"poster.png,image/png", "photo.JPG,image/jpeg", "anim.gif,image/gif", "new.webp,image/webp"})
    void anUploadedImageCanBeShown(String filename, String type) {
        JsonNode title = add("Наруто", "WATCHING");
        String path = uploadTo(title, filename, type, IMAGE).json().get("imagePath").asText();

        Answer image = get(path);
        assertThat(image.status()).as("%s after the first start", path).isEqualTo(200);
        assertThat(image.bytes()).isEqualTo(IMAGE);
        assertThat(image.header("Content-Type")).isEqualTo(type);
        assertThat(read(title).get("imagePath").asText()).isEqualTo(path);
    }

    @ParameterizedTest
    @ValueSource(strings = {"my poster (1).png", "постер.png", "100% #1 & more?.png", "../../evil.png", "C:\\Users\\me\\a.png", "no-extension", "LONG"})
    void anyFileNameWorks(String filename) throws IOException {
        int before = uploadedFiles().size();
        String name = filename.equals("LONG") ? "x".repeat(300) + ".png" : filename;
        Answer answer = uploadTo(add("Наруто", "WATCHING"), name, "image/png", IMAGE);
        assertThat(answer.status()).as(answer.text()).isEqualTo(200);
        // the page puts this path into <img src> as it is, so it must work without any encoding
        String path = answer.json().get("imagePath").asText();
        assertThat(path).matches("/uploads/[\\w.-]+");
        assertThat(get(path).bytes()).isEqualTo(IMAGE);
        assertThat(uploadedFiles()).hasSize(before + 1);
    }

    @Test
    void onlyImagesAreAccepted() throws IOException {
        int before = uploadedFiles().size();
        JsonNode title = add("Наруто", "WATCHING");
        for (Answer answer : List.of(uploadTo(title, "a.txt", "text/plain", IMAGE), uploadTo(title, "a.html", "text/html", IMAGE),
                uploadTo(title, "a.png", "image/png", new byte[0]))) {
            assertThat(answer.status()).as(answer.text()).isEqualTo(400);
            assertThat(answer.error()).isNotBlank();
        }
        assertThat(uploadedFiles()).hasSize(before);
        assertThat(read(title).get("imagePath").isNull()).isTrue();
    }

    @Test
    void replacedAndDeletedImagesLeaveNoFiles() throws IOException {
        int before = uploadedFiles().size();
        JsonNode title = add("Наруто", "WATCHING");
        uploadTo(title, "a.png", "image/png", IMAGE);
        uploadTo(title, "b.png", "image/png", IMAGE);
        await().untilAsserted(() -> assertThat(uploadedFiles()).hasSize(before + 1));   // Windows lists a deleted file until nobody reads it
        delete("/api/anime/" + title.get("id"));
        await().untilAsserted(() -> assertThat(uploadedFiles()).hasSize(before));
    }

    @Test
    void aFavoriteSharesTheImage() {
        JsonNode title = add("Наруто", "WATCHING");
        JsonNode favorite = add("Наруто", "FAVORITE");
        String path = uploadTo(title, "a.png", "image/png", IMAGE).json().get("imagePath").asText();
        assertThat(read(favorite).get("imagePath").asText()).isEqualTo(path);
        delete("/api/anime/" + favorite.get("id"));
        assertThat(get(path).status()).isEqualTo(200);
    }

    @Test
    void deletingATitleNeverTouchesOtherFiles() throws IOException {
        Path precious = Files.writeString(FOLDER.resolve("precious.txt"), "keep me");
        for (String path : List.of("/uploads/../precious.txt", "/uploads/..%2Fprecious.txt", "/uploads/")) {
            Answer answer = post("/api/anime", title("Наруто", "WATCHING", "imagePath", path));
            if (answer.status() == 200) delete("/api/anime/" + answer.json().get("id"));
        }
        assertThat(precious).exists();
    }

    @Test
    void aPosterFromTheWebIsSavedAsALink() {
        JsonNode title = add("Наруто", "WATCHING");
        String path = "/api/anime/" + title.get("id") + "/poster";
        assertThat(put(path, Map.of("imagePath", "https://example.com/a.jpg")).json().get("imagePath").asText()).isEqualTo("https://example.com/a.jpg");
        for (String wrong : List.of("", "javascript:alert(1)", "data:image/png;base64,AAAA", "https://example.com/a b.jpg", "https://example.com/" + "x".repeat(500))) {
            assertThat(put(path, Map.of("imagePath", wrong)).status()).as(wrong).isEqualTo(400);
        }
        assertThat(put(path, "{}").status()).isEqualTo(400);
        assertThat(read(title).get("imagePath").asText()).isEqualTo("https://example.com/a.jpg");
    }
}
