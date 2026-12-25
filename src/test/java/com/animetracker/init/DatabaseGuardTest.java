package com.animetracker.init;

import com.animetracker.TestFolder;
import com.animetracker.init.DatabaseGuard.Recovery;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

/** Works with real H2 files in a temporary folder. */
class DatabaseGuardTest {

    private final Path folder = TestFolder.create();
    private Path database, backups;
    private String url;

    @BeforeEach
    void setUp() {
        database = folder.resolve("data").resolve("animedb.mv.db");
        backups = folder.resolve("backups");
        url = "jdbc:h2:file:" + folder.resolve("data").resolve("animedb").toString().replace('\\', '/') + ";AUTO_SERVER=TRUE";
    }

    // ─── what the app does between start and exit ─────────────

    private void sql(String... commands) throws SQLException {
        try (Connection connection = DriverManager.getConnection(url, "sa", ""); Statement statement = connection.createStatement()) {
            for (String command : commands) statement.execute(command);
        }
    }

    private void createList(int titles) throws SQLException {
        sql("CREATE TABLE IF NOT EXISTS anime (id INT PRIMARY KEY, name VARCHAR(50))", "DELETE FROM anime",
                "INSERT INTO anime SELECT x, 'Title ' || x FROM SYSTEM_RANGE(1, " + titles + ")");
    }

    private long count() throws SQLException {
        try (Connection connection = DriverManager.getConnection(url, "sa", ""); Statement statement = connection.createStatement();
             ResultSet result = statement.executeQuery("SELECT COUNT(*) FROM anime")) {
            result.next();
            return result.getLong(1);
        }
    }

    private DatabaseGuard guard(Recovery recovery) { return new DatabaseGuard(url, "sa", "", backups, recovery); }

    /** A whole session: start, change the list, exit. */
    private void session(int titlesAtExit) throws SQLException {
        DatabaseGuard guard = guard(Recovery.STOP);
        guard.beforeStart();
        if (!Files.exists(database)) createList(0);
        guard.verify(count());
        createList(titlesAtExit);
        guard.closing(count());
        guard.afterExit();
    }

    private List<Long> saved() { return guard(Recovery.STOP).backups().stream().map(DatabaseGuard.Backup::titles).collect(Collectors.toList()); }

    private List<String> files(String prefix) throws IOException {
        try (Stream<Path> files = Files.list(backups)) {
            return files.map(f -> f.getFileName().toString()).filter(f -> f.startsWith(prefix)).collect(Collectors.toList());
        }
    }

    private String problem() throws IOException { return Files.readString(backups.resolve(DatabaseGuard.PROBLEM_FILE)); }

    private void startAndExplain(DatabaseGuard guard) {
        assertThatThrownBy(guard::beforeStart).isInstanceOf(DatabaseGuard.Problem.class)
                .satisfies(e -> assertThat(guard.explain(new IllegalStateException(e))).isTrue());
    }

    // ─── tests ────────────────────────────────────────────────

    @Test
    void firstStart_withoutDatabase_isFine() throws Exception {
        guard(Recovery.STOP).beforeStart();
        assertThat(database).doesNotExist();

        session(3);
        assertThat(saved()).containsExactly(3L);
    }

    @Test
    void existingDatabase_isCopiedBeforeItIsOpened() throws Exception {
        createList(40);
        byte[] original = Files.readAllBytes(database);

        guard(Recovery.STOP).beforeStart();

        assertThat(saved()).containsExactly(40L);
        assertThat(guard(Recovery.STOP).newest().file()).hasBinaryContent(original);
    }

    @Test
    void unchangedDatabase_isNotCopiedAgain() throws Exception {
        session(40);
        guard(Recovery.STOP).beforeStart();
        guard(Recovery.STOP).beforeStart();
        assertThat(saved()).containsExactly(40L);
    }

    @Test
    void emptyList_stopsAndLeavesTheFileAlone() throws Exception {
        session(40);
        sql("DELETE FROM anime");
        byte[] emptied = Files.readAllBytes(database);

        startAndExplain(guard(Recovery.STOP));

        assertThat(problem()).startsWith("RESTORE ACCEPT CLOSE\n").contains("Last time it had 40 titles. Now it has 0 titles");
        assertThat(saved()).containsExactly(40L);
        await().untilAsserted(() -> assertThat(files("copying")).isEmpty());   // Windows lists a deleted file until nobody reads it
        assertThat(database).exists();
        assertThat(count()).isZero();
        assertThat(emptied).isNotEmpty();
    }

    @Test
    void missingTableOrFile_stops() throws Exception {
        session(40);
        sql("DROP TABLE anime");
        startAndExplain(guard(Recovery.STOP));

        Files.delete(database);
        startAndExplain(guard(Recovery.STOP));
        assertThat(problem()).contains("the database file is missing");
        assertThat(database).doesNotExist();
    }

    @Test
    void mostTitlesGone_stops_butAFewDeletedAreFine() throws Exception {
        session(40);
        createList(35);
        guard(Recovery.STOP).beforeStart();
        assertThat(saved()).contains(35L);

        createList(10);
        startAndExplain(guard(Recovery.STOP));
        assertThat(problem()).contains("Last time it had 35 titles. Now it has 10 titles");
    }

    @Test
    void restore_putsTheNewestBackupBack_andKeepsTheOtherFile() throws Exception {
        session(40);
        sql("DROP TABLE anime");

        DatabaseGuard guard = guard(Recovery.RESTORE);
        guard.beforeStart();
        assertThat(count()).isEqualTo(40);
        guard.verify(40);
        assertThat(files("damaged_")).hasSize(1);
        assertThat(backups.resolve(DatabaseGuard.PROBLEM_FILE)).doesNotExist();
    }

    @Test
    void restore_doesNothing_whenNothingIsMissing() throws Exception {
        session(40);
        createList(41);
        guard(Recovery.RESTORE).beforeStart();
        assertThat(count()).isEqualTo(41);
        assertThat(files("damaged_")).isEmpty();
    }

    @Test
    void accept_goesOn_andTheNextStartDoesNotAskAgain() throws Exception {
        session(40);
        createList(2);
        guard(Recovery.ACCEPT).beforeStart();
        guard(Recovery.STOP).beforeStart();
        assertThat(count()).isEqualTo(2);
        assertThat(saved()).contains(2L, 40L);
    }

    @Test
    void unreadableDatabase_canBeRestored() throws Exception {
        session(40);
        Files.write(database, new byte[20_000]);
        startAndExplain(guard(Recovery.STOP));
        assertThat(problem()).startsWith("RESTORE CLOSE\n").contains("cannot be opened");

        guard(Recovery.RESTORE).beforeStart();
        assertThat(count()).isEqualTo(40);
    }

    @Test
    void startThatEmptiesTheList_isUndone() throws Exception {
        session(40);
        DatabaseGuard guard = guard(Recovery.STOP);
        guard.beforeStart();
        sql("DROP TABLE anime", "CREATE TABLE anime (id INT PRIMARY KEY)");   // what ddl-auto=create does

        assertThatThrownBy(() -> guard.verify(count())).isInstanceOf(DatabaseGuard.Problem.class)
                .satisfies(e -> assertThat(guard.explain(e)).isTrue());
        guard.afterExit();

        assertThat(count()).isEqualTo(40);
        assertThat(problem()).startsWith("CLOSE\n").contains("40 before, 0 after").contains("back as it was, with 40 titles");
        assertThat(saved()).containsExactly(40L);
        assertThat(files("damaged_")).hasSize(1);
    }

    @Test
    void listEmptiedWhileRunning_isNotSaved_andTheNextStartAsks() throws Exception {
        session(40);
        session(0);
        assertThat(saved()).containsExactly(40L);
        startAndExplain(guard(Recovery.STOP));
    }

    @Test
    void databaseOpenInAnotherProgram_doesNotBlockTheStart() throws Exception {
        createList(40);
        try (Connection other = DriverManager.getConnection(url, "sa", "")) {
            DatabaseGuard guard = guard(Recovery.STOP);
            guard.beforeStart();
            guard.verify(40);
            assertThat(saved()).isEmpty();
            assertThat(other.isValid(1)).isTrue();
        }
    }

    @Test
    void oldBackups_areThinnedOutByDay() throws Exception {
        createList(40);
        Files.createDirectories(backups);
        for (int day = 1; day <= 20; day++) {
            for (int hour = 10; hour < 13; hour++) {
                Files.createFile(backups.resolve(String.format("backup_2020-01-%02d_%d-00-00_40-titles.mv.db", day, hour)));
            }
        }
        Files.createFile(backups.resolve("my own notes.txt"));

        guard(Recovery.STOP).beforeStart();

        await().until(() -> files("backup_").size() <= 16);
        List<String> kept = files("backup_");
        // today's, then 5 newest in all, then the last one of each day for 14 days
        assertThat(kept).hasSize(16).contains("backup_2020-01-20_10-00-00_40-titles.mv.db", "backup_2020-01-08_12-00-00_40-titles.mv.db")
                .doesNotContain("backup_2020-01-07_12-00-00_40-titles.mv.db", "backup_2020-01-18_10-00-00_40-titles.mv.db");
        assertThat(files("my own")).hasSize(1);
    }

    @Test
    void otherDatabases_areLeftAlone() {
        assertThat(DatabaseGuard.fileOf("jdbc:h2:mem:test")).isNull();
        assertThat(DatabaseGuard.fileOf("jdbc:postgresql://localhost/x")).isNull();
        assertThat(DatabaseGuard.fileOf(null)).isNull();
        assertThat(DatabaseGuard.fileOf("jdbc:h2:./data/animedb;MODE=MySQL")).isEqualTo(Path.of("data", "animedb.mv.db").toAbsolutePath());
        new DatabaseGuard("jdbc:h2:mem:test", "sa", "", backups, Recovery.STOP).beforeStart();
        assertThat(backups).doesNotExist();
    }
}
