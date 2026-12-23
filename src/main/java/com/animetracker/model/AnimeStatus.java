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
    /** Reading only: cancelled by the author or publisher, no continuation. */
    public static final String AXED = "AXED";

    private AnimeStatus() {}
}
