package com.animetracker.model;

/**
 * Codes of the built-in tabs, as stored in the status column. Tabs added by the user get
 * codes like TAB_1. Names, colors and order live in {@link TrackerTab}.
 */
public final class AnimeStatus {

    public static final String WATCHING = "WATCHING";
    public static final String WILL_WATCH = "WILL_WATCH";
    public static final String WATCHED = "WATCHED";
    /** Holds copies: a favorite also stays in its own tab. */
    public static final String FAVORITE = "FAVORITE";
    public static final String DROPPED = "DROPPED";
    /** Not a tab any more: such titles are in Finished and have {@link Anime#isAxed()}. Old files and databases still have it. */
    public static final String AXED = "AXED";

    private AnimeStatus() {}
}
