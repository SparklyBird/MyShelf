package com.animetracker.init;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;

/**
 * Older databases only accept the original five sections in the status column (an H2 ENUM
 * or a CHECK constraint), and ddl-auto=update never widens that. This does, once.
 */
@Component
public class StatusColumnMigration implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(StatusColumnMigration.class);

    private final DataSource dataSource;

    public StatusColumnMigration(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @Override
    public void run(String... args) throws SQLException {
        try (Connection connection = dataSource.getConnection()) {
            migrate(connection);
        }
    }

    public static void migrate(Connection connection) throws SQLException {
        try (Statement statement = connection.createStatement()) {
            List<String> constraints = new ArrayList<>();
            try (ResultSet rs = statement.executeQuery(
                    "SELECT tc.CONSTRAINT_NAME FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc "
                    + "JOIN INFORMATION_SCHEMA.CONSTRAINT_COLUMN_USAGE cu "
                    + "ON cu.CONSTRAINT_SCHEMA = tc.CONSTRAINT_SCHEMA AND cu.CONSTRAINT_NAME = tc.CONSTRAINT_NAME "
                    + "WHERE tc.CONSTRAINT_TYPE = 'CHECK' AND cu.TABLE_NAME = 'ANIME' AND cu.COLUMN_NAME = 'STATUS'")) {
                while (rs.next()) constraints.add(rs.getString(1));
            }
            for (String constraint : constraints) {
                statement.execute("ALTER TABLE anime DROP CONSTRAINT \"" + constraint + "\"");
                log.info("Dropped old status check {}", constraint);
            }

            boolean isEnum;
            try (ResultSet rs = statement.executeQuery("SELECT DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS "
                    + "WHERE TABLE_NAME = 'ANIME' AND COLUMN_NAME = 'STATUS'")) {
                isEnum = rs.next() && "ENUM".equalsIgnoreCase(rs.getString(1));
            }
            if (isEnum) {
                statement.execute("ALTER TABLE anime ALTER COLUMN status SET DATA TYPE VARCHAR(20)");
                log.info("Status column converted to VARCHAR");
            }
        }
    }
}
