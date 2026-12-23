package com.animetracker.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** One tab as the page sees it. When saving, a tab without a code is a new one. */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class TabDto {

    private String code;
    private String name;
    private String color;
    /** Set for built-in tabs, so that the page can restore them. */
    private String defaultName;
    private String defaultColor;
    /** A tab this tracker does not have, shown only because titles are still in it. */
    private boolean leftover;

    public boolean isBuiltIn() {
        return defaultName != null;
    }
}
