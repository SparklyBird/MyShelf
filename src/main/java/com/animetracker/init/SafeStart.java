package com.animetracker.init;

import org.springframework.boot.SpringApplication;
import org.springframework.context.ApplicationContextInitializer;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.Environment;

import java.nio.file.Paths;
import java.util.Locale;

/** Starts the app with a {@link DatabaseGuard} around it: it acts before the database is opened and after it is closed. */
public class SafeStart implements ApplicationContextInitializer<ConfigurableApplicationContext> {

    private DatabaseGuard guard;

    public static void run(Class<?> application, String[] args) {
        SafeStart start = new SafeStart();
        SpringApplication app = new SpringApplication(application);
        app.addInitializers(start);
        SpringApplication.getShutdownHandlers().add(start::afterExit);
        try {
            app.run(args);
        } catch (RuntimeException e) {
            if (start.guard == null || !start.guard.explain(e)) throw e;
            System.exit(1);
        }
    }

    /** The settings are known here, but nothing has been created yet. */
    @Override
    public void initialize(ConfigurableApplicationContext context) {
        Environment settings = context.getEnvironment();
        guard = new DatabaseGuard(
                settings.getProperty("spring.datasource.url"),
                settings.getProperty("spring.datasource.username", ""),
                settings.getProperty("spring.datasource.password", ""),
                Paths.get(settings.getProperty("app.backup-dir", "./backups")),
                DatabaseGuard.Recovery.valueOf(settings.getProperty("app.recovery", "stop").trim().toUpperCase(Locale.ROOT)));
        context.getBeanFactory().registerSingleton("databaseGuard", guard);
        guard.beforeStart();
    }

    private void afterExit() {
        if (guard != null) guard.afterExit();
    }
}
