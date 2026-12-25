package com.animetracker.service;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.AccessDeniedException;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.FileSystemException;
import java.nio.file.Files;
import java.nio.file.InvalidPathException;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;

/** A folder on this computer that exports are saved to, when one was chosen on the page. */
public final class ExportFolder {

    private ExportFolder() {}

    /** Understands a typed or pasted path. Explorer puts copied ones in quotes. */
    public static Path parse(String typed) {
        String path = typed == null ? "" : typed.strip().replaceAll("^\"|\"$", "").strip();
        String home = System.getProperty("user.home");
        if (path.matches("~([/\\\\].*)?")) path = home + path.substring(1);
        try {
            Path folder = Path.of(path);
            if (folder.isAbsolute()) return folder.normalize();
        } catch (InvalidPathException e) { /* gets the same answer */ }
        throw new IllegalArgumentException("Write the whole path, for example " + Path.of(home, "Exports"));
    }

    /** False if there is no such folder. Writes to it for a moment, so that a problem shows up now and not at the next export. */
    public static boolean prepare(Path folder, boolean create) {
        if (Files.exists(folder) && !Files.isDirectory(folder)) throw new IllegalArgumentException(folder + " is a file, not a folder");
        try {
            if (create) Files.createDirectories(folder);
            if (!Files.isDirectory(folder)) return false;
            Files.delete(Files.createTempFile(folder, "myshelf", null));
            return true;
        } catch (IOException e) {
            throw refused(folder, e);
        }
    }

    /** Never replaces a file. Like a browser, it saves "anime-tracker (1).xlsx" next to the first one. */
    public static Path save(Path folder, String name, byte[] content) {
        if (!Files.isDirectory(folder)) throw new IllegalArgumentException("There is no folder " + folder);
        int dot = name.lastIndexOf('.');
        for (int number = 0; ; number++) {
            Path file = folder.resolve(number == 0 ? name : name.substring(0, dot) + " (" + number + ")" + name.substring(dot));
            boolean created = false;
            try (OutputStream out = Files.newOutputStream(file, StandardOpenOption.CREATE_NEW)) {
                created = true;
                out.write(content);
            } catch (FileAlreadyExistsException e) {
                continue;
            } catch (IOException e) {
                if (created) file.toFile().delete();   // half an export is worse than none
                throw refused(folder, e);
            }
            return file;
        }
    }

    private static IllegalArgumentException refused(Path folder, IOException e) {
        String reason = e instanceof AccessDeniedException ? "access denied"
                : e instanceof NoSuchFileException ? "not found, or protected"
                : e instanceof FileSystemException f && f.getReason() != null ? f.getReason() : String.valueOf(e.getMessage());
        return new IllegalArgumentException("The app cannot write to " + folder + " (" + reason.strip() + ")", e);
    }
}
