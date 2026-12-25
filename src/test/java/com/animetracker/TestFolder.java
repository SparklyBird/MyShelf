package com.animetracker;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.stream.Stream;

/**
 * A temporary folder that is deleted when all tests are done. JUnit's @TempDir deletes it right after the test,
 * and calls that test failed if another program, like a virus scanner, is still reading a new file.
 */
public final class TestFolder {

    private TestFolder() {}

    public static Path create() {
        try {
            Path folder = Files.createTempDirectory("myshelf-test-");
            Runtime.getRuntime().addShutdownHook(new Thread(() -> {
                try (Stream<Path> files = Files.walk(folder)) {
                    files.sorted(Comparator.reverseOrder()).forEach(file -> file.toFile().delete());
                } catch (IOException | UncheckedIOException ignored) { /* the system cleans its temporary folder */ }
            }));
            return folder;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
