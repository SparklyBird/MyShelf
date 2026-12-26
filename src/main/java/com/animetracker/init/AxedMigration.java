package com.animetracker.init;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Axed used to be a tab of Reading. Now it is a mark like 18+: titles from that tab go to Finished and get the mark.
 * The {@link DatabaseGuard} has copied the database by then, and either all of this happens or nothing.
 */
@Component
public class AxedMigration implements SmartInitializingSingleton {

    private static final Logger log = LoggerFactory.getLogger(AxedMigration.class);

    private final DataSource dataSource;

    public AxedMigration(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    /** Hibernate has added the new column, and the web server is not open yet. */
    @Override
    public void afterSingletonsInstantiated() {
        try (Connection connection = dataSource.getConnection()) {
            migrate(connection);
        } catch (SQLException e) {
            log.error("The Axed tab could not be turned into a mark. It stays as it is", e);   // its titles are still shown in a tab
        }
    }

    public static void migrate(Connection connection) throws SQLException {
        boolean autoCommit = connection.getAutoCommit();
        connection.setAutoCommit(false);
        try (Statement statement = connection.createStatement()) {
            keepRenamedTabs(connection);
            // CAST: in very old databases the column is an ENUM that does not know the value
            int moved = statement.executeUpdate("UPDATE anime SET axed = TRUE, status = 'WATCHED' WHERE CAST(status AS VARCHAR) = 'AXED'");
            if (moved > 0) {
                statement.executeUpdate("UPDATE anime f SET axed = TRUE WHERE CAST(f.status AS VARCHAR) = 'FAVORITE' AND EXISTS ("
                        + "SELECT 1 FROM anime t WHERE t.axed AND CAST(t.status AS VARCHAR) <> 'FAVORITE' AND t.category = f.category "
                        + "AND LOWER(t.russian_name) = LOWER(f.russian_name) AND t.release_year IS NOT DISTINCT FROM f.release_year)");
                log.info("{} titles moved from Axed to Finished and marked as axed", moved);
            }
            statement.executeUpdate("DELETE FROM tracker_tab WHERE code = 'AXED'");
            connection.commit();
        } catch (SQLException e) {
            connection.rollback();
            throw e;
        } finally {
            connection.setAutoCommit(autoCommit);
        }
    }

    /** Someone who gave the tab another name, like "On hold", uses it for something else. It becomes a tab of their own. */
    private static void keepRenamedTabs(Connection connection) throws SQLException {
        Map<Long, String> renamed = new LinkedHashMap<>();
        try (Statement statement = connection.createStatement();
             ResultSet rs = statement.executeQuery("SELECT id, category FROM tracker_tab WHERE code = 'AXED' AND LOWER(TRIM(name)) <> 'axed'")) {
            while (rs.next()) renamed.put(rs.getLong(1), rs.getString(2));
        }
        for (Map.Entry<Long, String> tab : renamed.entrySet()) {
            int number = 0;
            try (PreparedStatement codes = connection.prepareStatement("SELECT code FROM tracker_tab WHERE category = ? AND code LIKE 'TAB!_%' ESCAPE '!'")) {
                codes.setString(1, tab.getValue());
                try (ResultSet rs = codes.executeQuery()) {
                    while (rs.next()) number = Math.max(number, Integer.parseInt(rs.getString(1).substring("TAB_".length())));
                }
            }
            String code = "TAB_" + (number + 1);
            try (PreparedStatement titles = connection.prepareStatement("UPDATE anime SET status = ? WHERE category = ? AND CAST(status AS VARCHAR) = 'AXED'");
                 PreparedStatement row = connection.prepareStatement("UPDATE tracker_tab SET code = ? WHERE id = ?")) {
                titles.setString(1, code);
                titles.setString(2, tab.getValue());
                titles.executeUpdate();
                row.setString(1, code);
                row.setLong(2, tab.getKey());
                row.executeUpdate();
            }
        }
    }
}
