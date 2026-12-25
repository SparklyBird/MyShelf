package com.animetracker.service;

import com.animetracker.TestFolder;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.condition.EnabledOnOs;
import org.junit.jupiter.api.condition.OS;

import java.io.IOException;
import java.net.URISyntaxException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

/** Nobody can click in a test, so another program answers instead of Explorer. */
@Timeout(60)
class FolderDialogTest {

    /** That program. */
    static class Explorer {
        public static void main(String[] what) throws Exception {
            String start = String.valueOf(System.getenv("MYSHELF_FOLDER"));
            switch (what[0]) {
                case "choose" -> System.out.write(("Some notice\r\n" + start + "/Мои exports é").getBytes(StandardCharsets.UTF_8));
                case "cancel" -> { }
                case "fail" -> { System.out.print("no window today"); System.out.flush(); System.exit(1); }
                case "wait" -> { Files.createTempFile(Path.of(what[1]), "opened", null); Thread.sleep(60_000); }
                default -> throw new IllegalArgumentException(what[0]);
            }
            System.out.flush();
        }
    }

    private static FolderDialog answering(String... what) throws URISyntaxException {
        String classes = Path.of(FolderDialogTest.class.getProtectionDomain().getCodeSource().getLocation().toURI()).toString();
        List<String> command = new ArrayList<>(List.of(Path.of(System.getProperty("java.home"), "bin", "java").toString(), "-cp", classes, Explorer.class.getName()));
        command.addAll(List.of(what));
        return new FolderDialog(command);
    }

    @Test
    void answersWithTheChosenPathAndStartsAtTheTypedOne() throws Exception {
        Path folder = TestFolder.create();
        FolderDialog dialog = answering("choose");
        assertThat(dialog.choose(folder.toString())).isEqualTo(folder + "/Мои exports é");
        assertThat(dialog.choose('"' + folder.resolve("not").resolve("there").toString() + '"')).as("the part that exists").isEqualTo(folder + "/Мои exports é");
        assertThat(dialog.choose("")).as("wherever Explorer was last time").endsWith("/Мои exports é").doesNotContain("Some notice");
    }

    @Test
    void cancelChoosesNothing() throws Exception {
        assertThat(answering("cancel").choose("")).isEmpty();
    }

    @Test
    void aProblemIsNotAnAnswer() throws Exception {
        for (FolderDialog dialog : List.of(answering("fail"), new FolderDialog(List.of("no-such-program-" + System.nanoTime())))) {
            assertThatThrownBy(() -> dialog.choose("")).isInstanceOf(IllegalArgumentException.class).hasMessage("Explorer did not open. Paste the path instead");
        }
    }

    @Test
    void anotherClickAndExitCloseTheOpenWindow() throws Exception {
        Path opened = TestFolder.create();   // every window puts a file there
        FolderDialog dialog = answering("wait", opened.toString());
        CompletableFuture<String> first = CompletableFuture.supplyAsync(() -> dialog.choose(""));
        await().atMost(20, TimeUnit.SECONDS).until(() -> opened.toFile().list().length == 1);
        CompletableFuture<String> second = CompletableFuture.supplyAsync(() -> dialog.choose(""));
        assertThat(first.get(20, TimeUnit.SECONDS)).isEmpty();
        await().atMost(20, TimeUnit.SECONDS).until(() -> opened.toFile().list().length == 2);
        assertThat(second).isNotDone();
        dialog.close();
        assertThat(second.get(20, TimeUnit.SECONDS)).isEmpty();
    }

    /** The real thing, except that the window stays invisible. Runs on GitHub, where every Windows is the same. */
    @Test
    @EnabledOnOs(OS.WINDOWS)
    @EnabledIfEnvironmentVariable(named = "CI", matches = "true")
    void windowsUnderstandsTheScript() throws IOException {
        Path folder = Files.createDirectory(TestFolder.create().resolve("Мои exports é"));
        assertThat(Path.of(new FolderDialog(FolderDialog.explorer(false)).choose(folder.toString())).toRealPath()).isEqualTo(folder.toRealPath());
    }

    @Test
    void theScriptCanBePassedAsOneArgument() {
        assertThat(FolderDialog.explorer(true)).last().asString().doesNotContain("\"").contains("$true)").hasSizeLessThan(8_000);
    }
}
