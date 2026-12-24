package com.animetracker.init;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;

import static org.assertj.core.api.Assertions.assertThat;

/** Databases from the first versions only knew five sections. They must accept new tabs without losing a title. */
class StatusColumnMigrationTest {

    @ParameterizedTest
    @ValueSource(strings = {"ENUM('WATCHING','WILL_WATCH','WATCHED','FAVORITE','DROPPED')",
            "VARCHAR(20) CHECK (status IN ('WATCHING','WILL_WATCH','WATCHED','FAVORITE','DROPPED'))", "VARCHAR(20)"})
    void anOldColumnAcceptsNewTabs(String oldType) throws SQLException {
        try (Connection connection = DriverManager.getConnection("jdbc:h2:mem:"); Statement statement = connection.createStatement()) {
            statement.execute("CREATE TABLE anime (id INT PRIMARY KEY, status " + oldType + " NOT NULL)");
            statement.execute("INSERT INTO anime VALUES (1, 'WATCHED')");

            StatusColumnMigration.migrate(connection);
            StatusColumnMigration.migrate(connection);   // happens on every start
            statement.execute("INSERT INTO anime VALUES (2, 'TAB_1')");

            try (ResultSet rows = statement.executeQuery("SELECT LISTAGG(status, ' ') WITHIN GROUP (ORDER BY id) FROM anime")) {
                rows.next();
                assertThat(rows.getString(1)).isEqualTo("WATCHED TAB_1");
            }
        }
    }
}
