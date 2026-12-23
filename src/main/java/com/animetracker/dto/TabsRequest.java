package com.animetracker.dto;

import lombok.Data;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** All tabs of one tracker in their new order, plus the removed ones. */
@Data
public class TabsRequest {

    private List<TabDto> tabs;

    /** Code of a removed tab, then code of the tab its titles move to. */
    private Map<String, String> removed = new HashMap<>();
}
