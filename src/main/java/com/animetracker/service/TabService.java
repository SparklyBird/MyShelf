package com.animetracker.service;

import com.animetracker.dto.TabDto;
import com.animetracker.dto.TabsRequest;
import com.animetracker.model.AnimeStatus;
import com.animetracker.model.Category;
import com.animetracker.model.TrackerTab;
import com.animetracker.repository.AnimeRepository;
import com.animetracker.repository.TrackerTabRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/** Tabs of each tracker: names, colors, order, and the ones added by the user. */
@Service
@RequiredArgsConstructor
public class TabService {

    private static final Logger log = LoggerFactory.getLogger(TabService.class);

    static final int MAX_TABS = 20;
    static final int MAX_NAME = 30;
    private static final String ADDED = "TAB_";
    private static final String[] NEW_COLORS = {
            "#A78BFA", "#F472B6", "#34D399", "#60A5FA", "#FB923C", "#FACC15", "#2DD4BF", "#E879F9"};

    /** Names from older exports and from other trackers, understood by every import. */
    private static final Map<String, String> KNOWN_NAMES = Map.ofEntries(
            Map.entry("watching", AnimeStatus.WATCHING), Map.entry("reading", AnimeStatus.WATCHING),
            Map.entry("will_watch", AnimeStatus.WILL_WATCH), Map.entry("will watch", AnimeStatus.WILL_WATCH),
            Map.entry("will read", AnimeStatus.WILL_WATCH), Map.entry("plan to watch", AnimeStatus.WILL_WATCH),
            Map.entry("watched", AnimeStatus.WATCHED), Map.entry("finished", AnimeStatus.WATCHED),
            Map.entry("favorite", AnimeStatus.FAVORITE), Map.entry("favorites", AnimeStatus.FAVORITE),
            Map.entry("dropped", AnimeStatus.DROPPED), Map.entry("axed", AnimeStatus.AXED));

    private final TrackerTabRepository tabRepository;
    private final AnimeRepository animeRepository;

    // ─── reading ──────────────────────────────────────────────

    @Transactional(readOnly = true)
    public Map<Category, List<TabDto>> allTabs() {
        Map<Category, List<TabDto>> all = new LinkedHashMap<>();
        for (Category category : Category.values()) all.put(category, tabs(category));
        return all;
    }

    @Transactional(readOnly = true)
    public List<TabDto> tabs(Category category) {
        Map<String, TabDto> builtIn = defaults(category);
        Map<String, TabDto> tabs = new LinkedHashMap<>();
        for (TrackerTab row : tabRepository.findByCategoryOrderBySortOrder(category)) {
            TabDto original = builtIn.get(row.getCode());
            tabs.put(row.getCode(), new TabDto(row.getCode(), row.getName(), row.getColor(),
                    original == null ? null : original.getName(), original == null ? null : original.getColor(), false));
        }
        builtIn.forEach(tabs::putIfAbsent);

        // titles from an old backup can sit in a tab this tracker does not have: keep them reachable
        for (String status : animeRepository.findStatuses(category)) {
            if (!tabs.containsKey(status)) tabs.put(status, leftover(status));
        }
        return new ArrayList<>(tabs.values());
    }

    /** Every request that writes a status goes through here. Built-in codes fit any tracker, see {@link #tabs}. */
    void requireTab(Category category, String status) {
        if (KNOWN_NAMES.containsValue(status)) return;
        if (tabs(category).stream().noneMatch(t -> t.getCode().equals(status))) {
            throw new IllegalArgumentException("There is no tab " + status);
        }
    }

    private static Map<String, TabDto> defaults(Category category) {
        boolean reading = category == Category.READING;
        Map<String, TabDto> tabs = new LinkedHashMap<>();
        add(tabs, AnimeStatus.WATCHING, reading ? "Reading" : "Watching", "#00B4D8");
        add(tabs, AnimeStatus.WILL_WATCH, reading ? "Will Read" : "Will Watch", "#F77F00");
        add(tabs, AnimeStatus.WATCHED, "Finished", "#4CAF50");
        if (reading) add(tabs, AnimeStatus.AXED, "Axed", "#94A3B8");
        else         add(tabs, AnimeStatus.FAVORITE, "Favorite", "#FFD60A");
        add(tabs, AnimeStatus.DROPPED, "Dropped", "#EF233C");
        return tabs;
    }

    private static void add(Map<String, TabDto> tabs, String code, String name, String color) {
        tabs.put(code, new TabDto(code, name, color, name, color, false));
    }

    private static TabDto leftover(String status) {
        String name = AnimeStatus.FAVORITE.equals(status) ? "Favorite" : AnimeStatus.AXED.equals(status) ? "Axed" : status;
        return new TabDto(status, name, "#94A3B8", null, null, true);
    }

    // ─── changing ─────────────────────────────────────────────

    @Transactional
    public List<TabDto> save(Category category, TabsRequest request) {
        Map<String, TabDto> current = tabs(category).stream().filter(t -> !t.isLeftover())
                .collect(Collectors.toMap(TabDto::getCode, t -> t, (a, b) -> a, LinkedHashMap::new));
        List<TabDto> wanted = request.getTabs() == null ? List.of() : request.getTabs();
        Map<String, String> removed = request.getRemoved() == null ? Map.of() : request.getRemoved();
        check(current, wanted, removed);

        removed.forEach((code, target) -> {
            int moved = animeRepository.moveTitles(category, code, target);
            log.info("Tab {} of {} removed, {} titles moved to {}", code, category, moved, target);
        });

        Map<String, TrackerTab> rows = new HashMap<>();
        for (TrackerTab row : tabRepository.findByCategoryOrderBySortOrder(category)) {
            if (removed.containsKey(row.getCode())) tabRepository.delete(row);
            else rows.put(row.getCode(), row);
        }
        int number = current.keySet().stream().filter(c -> c.startsWith(ADDED))
                .mapToInt(c -> Integer.parseInt(c.substring(ADDED.length()))).max().orElse(0);
        for (int i = 0; i < wanted.size(); i++) {
            TabDto tab = wanted.get(i);
            String code = tab.getCode() == null ? ADDED + ++number : tab.getCode();
            TrackerTab row = rows.computeIfAbsent(code, c -> new TrackerTab(category, c, null, null, 0));
            row.setName(tab.getName().trim());
            row.setColor(tab.getColor().toUpperCase(Locale.ROOT));
            row.setSortOrder(i);
            tabRepository.save(row);
        }
        return tabs(category);
    }

    private static void check(Map<String, TabDto> current, List<TabDto> wanted, Map<String, String> removed) {
        if (wanted.size() > MAX_TABS) fail("A tracker can have up to " + MAX_TABS + " tabs");

        Set<String> names = new HashSet<>();
        Set<String> kept = new HashSet<>();
        for (TabDto tab : wanted) {
            String name = tab.getName() == null ? "" : tab.getName().trim();
            if (name.isEmpty()) fail("Every tab needs a name");
            if (name.length() > MAX_NAME) fail("Tab names can have up to " + MAX_NAME + " characters");
            if (name.chars().anyMatch(Character::isISOControl)) fail("Tab names must fit on one line");
            if (!names.add(name.toLowerCase(Locale.ROOT))) fail("Two tabs are named \"" + name + "\"");
            if (tab.getColor() == null || !tab.getColor().matches("#[0-9a-fA-F]{6}")) fail("Unknown color for \"" + name + "\"");
            if (tab.getCode() != null && (!current.containsKey(tab.getCode()) || !kept.add(tab.getCode()))) {
                fail("Tabs were changed in another window. Reload the page");
            }
        }
        removed.forEach((code, target) -> {
            if (!current.containsKey(code) || kept.contains(code)) fail("Tabs were changed in another window. Reload the page");
            if (current.get(code).isBuiltIn()) fail("Built-in tabs can be renamed, but not removed");
            if (!kept.contains(target) || AnimeStatus.FAVORITE.equals(target)) fail("Choose another tab for the titles");
        });
        if (kept.size() + removed.size() != current.size()) fail("Tabs were changed in another window. Reload the page");
    }

    private static void fail(String message) {
        throw new IllegalArgumentException(message);
    }

    // ─── imports ──────────────────────────────────────────────

    /** True if a "# Name" line in a text file is a tab rather than a comment. */
    boolean isTabName(String name) {
        if (KNOWN_NAMES.containsKey(name.trim().toLowerCase(Locale.ROOT))) return true;
        for (Category category : Category.values()) {
            if (tabs(category).stream().anyMatch(t -> t.getName().equalsIgnoreCase(name.trim()))) return true;
        }
        return false;
    }

    /**
     * Finds the tab for a status written in a file: a code, the name of a tab, or a name from an
     * older export. A name nobody knows comes from a backup with added tabs, so that tab is added here too.
     */
    String codeFor(Category category, String written, String fallback, List<TrackerTab> added) {
        if (written == null || written.isBlank()) return fallback;
        String value = written.trim();
        List<TabDto> tabs = tabs(category);
        for (TabDto tab : tabs) if (tab.getCode().equals(value) && !value.startsWith(ADDED)) return value;
        for (TabDto tab : tabs) if (tab.getName().equalsIgnoreCase(value)) return tab.getCode();
        String known = KNOWN_NAMES.get(value.toLowerCase(Locale.ROOT));
        if (known != null) return known;

        List<TabDto> own = tabs.stream().filter(t -> !t.isLeftover()).collect(Collectors.toList());
        if (own.size() >= MAX_TABS || value.length() > MAX_NAME || value.chars().anyMatch(Character::isISOControl)) return fallback;
        Set<String> used = own.stream().map(TabDto::getColor).collect(Collectors.toSet());
        String color = NEW_COLORS[own.size() % NEW_COLORS.length];
        for (String c : NEW_COLORS) if (!used.contains(c)) { color = c; break; }
        TabsRequest request = new TabsRequest();
        own.add(new TabDto(null, value, color, null, null, false));
        request.setTabs(own);
        save(category, request);
        TrackerTab row = tabRepository.findByCategoryOrderBySortOrder(category).stream()
                .filter(t -> t.getName().equals(value)).findFirst().orElseThrow();
        added.add(row);
        return row.getCode();
    }

    /** Forgets tabs an import added if every title meant for them turned out to be a duplicate. */
    void discardEmpty(List<TrackerTab> added) {
        added.removeIf(row -> {
            if (animeRepository.countByCategoryAndStatus(row.getCategory(), row.getCode()) > 0) return false;
            tabRepository.delete(row);
            return true;
        });
    }

    /** What a file carries as the status. Codes of added tabs mean nothing elsewhere, so those go by name. */
    static String portable(TabDto tab) {
        return tab.getCode().startsWith(ADDED) ? tab.getName() : tab.getCode();
    }
}
