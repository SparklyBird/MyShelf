package com.animetracker.init;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.channels.FileChannel;
import java.nio.channels.FileLock;
import java.nio.channels.OverlappingFileLockException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Protects the titles from the app itself, for example from a backend change that empties the database.
 *
 * <p>Before anything opens the database, its file is copied to the backup folder and its titles are counted.
 * If they are gone compared to the newest backup, the app does not start. If they disappear while the app
 * starts, the app stops and the copy is put back. A list that lost its titles is never saved as a backup.
 *
 * <p>Works on the file directly and does not depend on Spring or Hibernate. See {@link SafeStart} for the wiring.
 */
public class DatabaseGuard {

    /** What to do when titles are already missing before the start (app.recovery). */
    public enum Recovery { STOP, RESTORE, ACCEPT }

    /** Written for the launcher when the app refuses to start. The first line says which answers make sense. */
    static final String PROBLEM_FILE = "problem.txt";
    static final int KEEP_NEWEST = 5;
    static final int KEEP_DAYS = 14;
    static final int KEEP_DAMAGED = 5;

    private static final Logger log = LoggerFactory.getLogger(DatabaseGuard.class);
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd_HH-mm-ss");
    private static final Pattern BACKUP = Pattern.compile("backup_(\\d{4}-\\d\\d-\\d\\d_\\d\\d-\\d\\d-\\d\\d)_(\\d+)-titles\\.mv\\.db");
    private static final Pattern DAMAGED = Pattern.compile("damaged_.*\\.mv\\.db");

    record Backup(Path file, LocalDateTime time, long titles) {}

    /** The reason why the app must not run. */
    static class Problem extends RuntimeException {
        final String answers;
        final boolean emptiedByStart;

        Problem(String answers, boolean emptiedByStart, String message) {
            super(message);
            this.answers = answers;
            this.emptiedByStart = emptiedByStart;
        }
    }

    private final Path database;   // null if the titles are not in an H2 file
    private final Path backups;
    private final String url, user, password;
    private final Recovery recovery;

    private Backup copyOfThisStart;   // exactly what the database was before this start
    private long atStart;
    private long atExit = -1;
    private boolean running;

    public DatabaseGuard(String url, String user, String password, Path backups, Recovery recovery) {
        this.url = url;
        this.user = user;
        this.password = password;
        this.backups = backups.toAbsolutePath().normalize();
        this.recovery = recovery;
        this.database = fileOf(url);
    }

    static Path fileOf(String url) {
        if (url == null || !url.startsWith("jdbc:h2:")) return null;
        String name = url.substring("jdbc:h2:".length()).split(";", 2)[0];
        if (name.startsWith("file:")) name = name.substring("file:".length());
        else if (name.matches("(mem|tcp|ssl|zip|nio|nioMapped|split|classpath):.*")) return null;
        if (name.startsWith("~")) name = System.getProperty("user.home") + name.substring(1);
        return Paths.get(name + ".mv.db").toAbsolutePath().normalize();
    }

    // ─── before anything opens the database ───────────────────

    public void beforeStart() {
        if (database == null) return;
        try {
            Files.createDirectories(backups);
            Files.deleteIfExists(backups.resolve(PROBLEM_FILE));
            Backup last = newest();
            if (!Files.exists(database)) {
                if (last != null && last.titles() > 0) recover(last, "the database file is missing", true);
                return;
            }
            if (last != null && sameAs(last)) {   // nothing changed since that backup
                copyOfThisStart = last;
                atStart = last.titles();
                return;
            }
            Path copy = copyDatabase();
            long now;
            try {
                now = countTitles();
            } catch (SQLException e) {
                delete(copy);
                recover(last, "the database cannot be opened (" + e.getMessage() + ")", false);
                return;
            }
            if (last != null && (mostAreGone(last.titles(), now) || now == 0 && last.titles() > 0)) {
                if (recovery != Recovery.ACCEPT) delete(copy);
                recover(last, "it has " + titles(now), true);
                if (recovery != Recovery.ACCEPT) return;
            }
            atStart = now;
            if (copy != null) copyOfThisStart = keep(copy, now);
        } catch (IOException e) {
            throw new Problem("CLOSE", false, "The database could not be copied to " + backups + ": " + e
                    + "\nWithout a copy it is not safe to go on, so the app did not start. Nothing was changed.");
        }
    }

    /** Few titles can be deleted by hand, but not half of a list. */
    private static boolean mostAreGone(long before, long now) {
        return before >= 10 && now < before / 2;
    }

    private void recover(Backup last, String now, boolean canGoOn) throws IOException {
        if (recovery == Recovery.RESTORE && last != null) {
            putBack(last, "?");
            copyOfThisStart = last;
            atStart = last.titles();
            log.warn("Restored {} from {}", titles(last.titles()), last.file().getFileName());
        } else if (recovery != Recovery.ACCEPT || !canGoOn) {
            String text = "The app stopped before it touched the database.\n\n";
            text += last == null ? "Right now " + now + ".\n\nThere is no backup yet in " + backups
                    : "Last time it had " + titles(last.titles()) + ". Now " + now + ".\n\nNewest backup: " + last.file();
            throw new Problem(last == null ? "CLOSE" : canGoOn ? "RESTORE ACCEPT CLOSE" : "RESTORE CLOSE", false, text);
        }
    }

    // ─── while the app starts ─────────────────────────────────

    /** Called when Hibernate has prepared the tables, and again when the start is complete. */
    public void verify(long now) {
        if (database != null && recovery != Recovery.ACCEPT && now < atStart) {
            running = false;
            throw new Problem("CLOSE", true, "This version of the app removed titles while it was starting: "
                    + atStart + " before, " + now + " after. It was stopped.");
        }
        running = true;
    }

    /** Explains a start that failed because of the database, after putting the titles back if needed. */
    public boolean explain(Throwable failure) {
        Throwable cause = failure;
        while (cause != null && !(cause instanceof Problem)) cause = cause.getCause();
        if (cause == null) return false;
        Problem problem = (Problem) cause;
        String text = problem.getMessage();
        if (problem.emptiedByStart) {
            if (copyOfThisStart == null) {
                Backup last = newest();
                text += "\n\nThe database was in use by another program, so there is no copy from this start. Newest backup: "
                        + (last == null ? "none" : last.file());
            } else {
                try {
                    putBack(copyOfThisStart, "emptied");
                    text += "\n\nThe database is back as it was, with " + titles(copyOfThisStart.titles()) + ".";
                } catch (IOException e) {
                    text += "\n\nThe database could not be put back: " + e + "\nCopy " + copyOfThisStart.file() + "\nover " + database;
                }
            }
            text += "\n\nCheck your last backend changes, for example spring.jpa.hibernate.ddl-auto, or a renamed @Table or @Entity.";
        }
        System.err.println("\n" + "=".repeat(70) + "\n" + text + "\n" + "=".repeat(70));
        if (problem.answers.contains("RESTORE")) {
            System.err.println("To restore the newest backup, start once with  --app.recovery=restore");
        }
        if (problem.answers.contains("ACCEPT")) {
            System.err.println("If the list is right as it is, start once with  --app.recovery=accept");
        }
        try {
            Files.createDirectories(backups);
            Files.writeString(backups.resolve(PROBLEM_FILE), problem.answers + "\n" + text + "\n");
        } catch (IOException e) {
            log.warn("Could not write {}: {}", PROBLEM_FILE, e.toString());
        }
        return true;
    }

    // ─── when the app closes ──────────────────────────────────

    public void closing(long now) { atExit = now; }

    /** Called when nothing uses the database any more. */
    public void afterExit() {
        if (database == null || !running || atExit < 0) return;
        running = false;
        if (mostAreGone(atStart, atExit)) {
            log.warn("The list went from {} to {} titles, so it is not saved as a backup. The next start will ask", atStart, atExit);
            return;
        }
        try {
            Backup last = newest();
            if (last == null ? atExit == 0 : sameAs(last)) return;
            Path copy = copyDatabase();
            if (copy != null) keep(copy, atExit);
        } catch (IOException e) {
            log.warn("No backup after exit, the next start makes one: {}", e.toString());
        }
    }

    // ─── files ────────────────────────────────────────────────

    /** Copies the file while holding H2's own lock. Null if another program has the database open. */
    private Path copyDatabase() throws IOException {
        Path copy = backups.resolve("copying.part");
        for (int attempt = 0; attempt < 10; attempt++) {
            try (FileChannel from = FileChannel.open(database, StandardOpenOption.READ, StandardOpenOption.WRITE);
                 FileLock lock = from.tryLock()) {
                if (lock != null) {
                    try (FileChannel to = FileChannel.open(copy, StandardOpenOption.CREATE, StandardOpenOption.WRITE, StandardOpenOption.TRUNCATE_EXISTING)) {
                        long size = from.size();
                        for (long done = 0; done < size; ) done += from.transferTo(done, size - done, to);
                    }
                    return copy;
                }
            } catch (OverlappingFileLockException e) {
                log.debug("The database is still closing");
            }
            pause();
        }
        log.warn("No backup this time: another program has the database open");
        return null;
    }

    private boolean sameAs(Backup backup) {
        try {
            return Files.mismatch(database, backup.file()) == -1;
        } catch (IOException e) {   // Windows does not let anyone read a database that is open
            return false;
        }
    }

    private long countTitles() throws SQLException {
        try {
            Class.forName("org.h2.Driver");   // Spring has not loaded it yet
        } catch (ClassNotFoundException e) {
            throw new SQLException("H2 is missing", e);
        }
        try (Connection connection = DriverManager.getConnection(url + ";IFEXISTS=TRUE", user, password);
             Statement statement = connection.createStatement()) {
            if (number(statement, "SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = 'PUBLIC' AND TABLE_NAME = 'ANIME'") == 0) return 0;
            return number(statement, "SELECT COUNT(*) FROM anime");
        }
    }

    private static long number(Statement statement, String query) throws SQLException {
        try (ResultSet result = statement.executeQuery(query)) {
            result.next();
            return result.getLong(1);
        }
    }

    private Backup keep(Path copy, long titles) throws IOException {
        Backup last = newest();
        LocalDateTime time = LocalDateTime.now().truncatedTo(ChronoUnit.SECONDS);
        if (last != null && !time.isAfter(last.time())) time = last.time().plusSeconds(1);   // same second, or the clock went back
        Path file = backups.resolve("backup_" + time.format(TIME) + "_" + titles + "-titles.mv.db");
        Files.move(copy, file, StandardCopyOption.REPLACE_EXISTING);
        log.info("Backup of {}: {}", titles(titles), file);
        prune();
        return read(file);
    }

    /** The replaced file is kept too, in case it was the right one. */
    private void putBack(Backup backup, String why) throws IOException {
        IOException failure = null;
        for (int attempt = 0; attempt < 20; attempt++) {   // Windows can hold the file for a moment after it is closed
            try {
                if (Files.exists(database)) {
                    String name = "damaged_" + LocalDateTime.now().format(TIME) + ("?".equals(why) ? "" : "_" + why) + ".mv.db";
                    Files.move(database, backups.resolve(name), StandardCopyOption.REPLACE_EXISTING);
                }
                Files.createDirectories(database.getParent());
                Files.copy(backup.file(), database, StandardCopyOption.REPLACE_EXISTING);
                prune();
                return;
            } catch (IOException e) {
                failure = e;
                pause();
            }
        }
        throw failure;
    }

    /** Keeps the newest backups and the last one of each day before them. */
    private void prune() {
        Set<LocalDate> days = new HashSet<>();
        int position = 0;
        for (Backup backup : backups()) {
            boolean lastOfDay = days.size() < KEEP_DAYS && days.add(backup.time().toLocalDate());
            if (position++ >= KEEP_NEWEST && !lastOfDay) delete(backup.file());
        }
        files(DAMAGED).stream().skip(KEEP_DAMAGED).forEach(DatabaseGuard::delete);
    }

    Backup newest() { return backups().stream().findFirst().orElse(null); }

    List<Backup> backups() { return files(BACKUP).stream().map(DatabaseGuard::read).collect(Collectors.toList()); }

    private List<Path> files(Pattern names) {
        if (!Files.isDirectory(backups)) return List.of();
        try (Stream<Path> files = Files.list(backups)) {
            return files.filter(f -> names.matcher(f.getFileName().toString()).matches())
                    .sorted(Comparator.comparing((Path f) -> f.getFileName().toString()).reversed()).collect(Collectors.toList());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static Backup read(Path file) {
        Matcher name = BACKUP.matcher(file.getFileName().toString());
        if (!name.matches()) throw new IllegalArgumentException("Not a backup: " + file);
        return new Backup(file, LocalDateTime.parse(name.group(1), TIME), Long.parseLong(name.group(2)));
    }

    private static void delete(Path file) {
        try {
            if (file != null) Files.deleteIfExists(file);
        } catch (IOException e) {
            log.warn("Could not delete {}: {}", file, e.toString());
        }
    }

    private static void pause() {
        try {
            Thread.sleep(300);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private static String titles(long count) { return count + (count == 1 ? " title" : " titles"); }
}
