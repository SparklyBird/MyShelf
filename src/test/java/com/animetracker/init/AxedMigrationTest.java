package com.animetracker.init;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** The old Axed tab becomes a mark. Not one title may get lost on the way. */
class AxedMigrationTest {

    private Connection connection;
    private Statement statement;

    @BeforeEach
    void open() throws SQLException {
        connection = DriverManager.getConnection("jdbc:h2:mem:");
        statement = connection.createStatement();
        statement.execute("CREATE TABLE tracker_tab (id BIGINT PRIMARY KEY, category VARCHAR(16), code VARCHAR(20), name VARCHAR(30), color VARCHAR(7), sort_order INT)");
    }

    @AfterEach
    void close() throws SQLException { connection.close(); }

    private void titles(String statusType, String... rows) throws SQLException {
        statement.execute("CREATE TABLE anime (id BIGINT PRIMARY KEY, category VARCHAR(16), russian_name TEXT, status " + statusType + " NOT NULL, release_year INT, axed BOOLEAN DEFAULT FALSE NOT NULL)");
        for (String row : rows) statement.execute("INSERT INTO anime (id, category, russian_name, status, release_year) VALUES (" + row + ")");
    }

    private List<String> read(String sql) throws SQLException {
        List<String> rows = new ArrayList<>();
        try (ResultSet rs = statement.executeQuery(sql)) { while (rs.next()) rows.add(rs.getString(1)); }
        return rows;
    }

    private List<String> titles() throws SQLException {
        return read("SELECT id || ' ' || category || ' ' || status || CASE WHEN axed THEN ' axed' ELSE '' END FROM anime ORDER BY id");
    }

    @Test
    void axedTitlesGoToFinishedWithTheMark() throws SQLException {
        titles("VARCHAR(20)", "1, 'READING', 'Tower', 'AXED', 2020", "2, 'READING', 'Other', 'WATCHED', 2020", "3, 'READING', 'Night', 'WILL_WATCH', NULL",
                "4, 'READING', 'TOWER', 'FAVORITE', 2020", "5, 'READING', 'Tower', 'FAVORITE', 1999", "6, 'SCREEN', 'Tower', 'FAVORITE', 2020", "7, 'READING', 'Plain', 'AXED', NULL", "8, 'READING', 'Plain', 'FAVORITE', NULL");
        statement.execute("INSERT INTO tracker_tab VALUES (1, 'READING', 'WATCHING', 'Reading', '#00B4D8', 0), (2, 'READING', 'AXED', 'Axed', '#94A3B8', 1), (3, 'READING', 'TAB_1', 'Later', '#A78BFA', 2)");

        AxedMigration.migrate(connection);
        List<String> after = List.of("1 READING WATCHED axed", "2 READING WATCHED", "3 READING WILL_WATCH", "4 READING FAVORITE axed", "5 READING FAVORITE", "6 SCREEN FAVORITE",
                "7 READING WATCHED axed", "8 READING FAVORITE axed");
        assertThat(titles()).isEqualTo(after);
        assertThat(read("SELECT code FROM tracker_tab ORDER BY id")).containsExactly("WATCHING", "TAB_1");

        statement.execute("UPDATE anime SET axed = FALSE WHERE id = 1");   // unmarked by hand
        AxedMigration.migrate(connection);                                    // happens on every start
        assertThat(titles().get(0)).isEqualTo("1 READING WATCHED");
        assertThat(connection.getAutoCommit()).isTrue();
    }

    @Test
    void aTabWithAnotherNameStaysATab() throws SQLException {
        titles("VARCHAR(20)", "1, 'READING', 'Tower', 'AXED', 2020", "2, 'READING', 'Other', 'TAB_4', 2020");
        statement.execute("INSERT INTO tracker_tab VALUES (1, 'READING', 'AXED', 'On hold', '#94A3B8', 0), (2, 'READING', 'TAB_4', 'Later', '#A78BFA', 1), (3, 'ANIME', 'TAB_9', 'Later', '#A78BFA', 0)");
        AxedMigration.migrate(connection);
        assertThat(titles()).containsExactly("1 READING TAB_5", "2 READING TAB_4");
        assertThat(read("SELECT code || ' ' || name FROM tracker_tab ORDER BY id")).containsExactly("TAB_5 On hold", "TAB_4 Later", "TAB_9 Later");
    }

    /** Databases from the first versions, before {@link StatusColumnMigration} has run. */
    @ParameterizedTest
    @ValueSource(strings = {"ENUM('WATCHING','WILL_WATCH','WATCHED','FAVORITE','DROPPED')",
            "VARCHAR(20) CHECK (status IN ('WATCHING','WILL_WATCH','WATCHED','FAVORITE','DROPPED'))"})
    void aVeryOldDatabaseIsLeftAlone(String oldType) throws SQLException {
        titles(oldType, "1, 'ANIME', 'Naruto', 'WATCHED', 2002", "2, 'ANIME', 'Naruto', 'FAVORITE', 2002");
        AxedMigration.migrate(connection);
        assertThat(titles()).containsExactly("1 ANIME WATCHED", "2 ANIME FAVORITE");
    }

    @Test
    void allOrNothing() throws SQLException {
        titles("VARCHAR(20)", "1, 'READING', 'Tower', 'AXED', 2020");
        statement.execute("INSERT INTO tracker_tab VALUES (1, 'READING', 'AXED', 'Axed', '#94A3B8', 0)");
        statement.execute("CREATE TABLE note (tab BIGINT REFERENCES tracker_tab(id))");
        statement.execute("INSERT INTO note VALUES (1)");   // the last step fails
        assertThatThrownBy(() -> AxedMigration.migrate(connection)).isInstanceOf(SQLException.class);
        assertThat(titles()).containsExactly("1 READING AXED");
    }
}
