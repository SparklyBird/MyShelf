package com.animetracker;

import com.animetracker.init.SafeStart;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class AnimeTrackerApplication {

    public static void main(String[] args) {
        System.setProperty("h2.bindAddress", "127.0.0.1");   // the database opens a port of its own, also for this computer only
        SafeStart.run(AnimeTrackerApplication.class, args);
    }
}
