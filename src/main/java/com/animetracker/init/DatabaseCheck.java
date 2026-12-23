package com.animetracker.init;

import com.animetracker.repository.AnimeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/** Tells the {@link DatabaseGuard} how many titles the app itself sees. */
@Component
@RequiredArgsConstructor
public class DatabaseCheck implements SmartInitializingSingleton {

    private final ObjectProvider<DatabaseGuard> guard;
    private final AnimeRepository animeRepository;

    /** Hibernate is done with the tables, and the web server is not open yet. */
    @Override
    public void afterSingletonsInstantiated() { verify(); }

    /** Startup code has run as well. */
    @EventListener(ApplicationReadyEvent.class)
    public void ready() { verify(); }

    /** The last moment when the database can still be read. */
    @EventListener(ContextClosedEvent.class)
    public void closing() {
        DatabaseGuard active = guard.getIfAvailable();
        if (active != null) active.closing(animeRepository.count());
    }

    private void verify() {
        DatabaseGuard active = guard.getIfAvailable();   // only there when the app was started with SafeStart
        if (active != null) active.verify(animeRepository.count());
    }
}
