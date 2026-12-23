package com.animetracker;

import com.animetracker.init.SafeStart;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class AnimeTrackerApplication {

    public static void main(String[] args) {
        SafeStart.run(AnimeTrackerApplication.class, args);
    }
}
