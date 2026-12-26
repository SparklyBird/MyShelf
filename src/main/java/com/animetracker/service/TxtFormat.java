package com.animetracker.service;

import com.animetracker.dto.AnimeRequest;
import com.animetracker.dto.AnimeResponse;
import com.animetracker.model.Category;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Predicate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Human-readable TXT export and import.
 *
 * <pre>
 * ================================================================
 * # Watching (2)
 * ================================================================
 *
 * Sword Art Online
 *   Japanese    : Sword Art Online
 *   Rating      : 4.5 / 5  (stars)
 *   Year        : 2012
 *   Episodes    : 3 / 25
 *   Genres      : Action, Fantasy
 *   Image       : https://...
 *   Description :
 *     First paragraph.
 *
 *     Second paragraph.
 *
 * ----------------------------------------------------------------
 * Next title
 *   ...
 * </pre>
 *
 * Parsing rules, all designed so that old exports and hand-written lists keep working:
 * <ul>
 *   <li>A line at column 0 is a title (trimmed). A title may itself start with '#'
 *       (e.g. "#Compass 2.0"), because only "# " followed by whitespace is a header.</li>
 *   <li>"# Section" or "# Section (12)" switches the section for the titles below it.
 *       Any other "# ..." line is a comment and is ignored.</li>
 *   <li>Indented "Label : value" lines belong to the title above them. Description
 *       text is indented by four spaces and may contain blank lines.</li>
 *   <li>Rule lines made of box-drawing characters or dashes are decoration.</li>
 *   <li>A backslash in front of a title that looks like a header or a rule makes it a title again.</li>
 *   <li>An indented line that is not a known field is treated as a title, so a plain
 *       indented list of names still imports.</li>
 * </ul>
 */
final class TxtFormat {

    private TxtFormat() {}

    private static final String NL = "\r\n";
    private static final int WIDTH = 64;
    private static final String HEAVY = "═".repeat(WIDTH);   // ═
    private static final String LIGHT = "─".repeat(WIDTH);   // ─
    private static final String EMPTY = "—";                 // —
    private static final char STAR = '★';                    // ★
    private static final char HALF = '½';                    // ½
    private static final int LABEL_WIDTH = 11;                    // "Description"
    private static final String ESCAPE = "\\";   // the line after it is a title, whatever it looks like
    private static final String FIELD_INDENT = "  ";
    private static final String TEXT_INDENT = "    ";
    private static final int TEXT_INDENT_WIDTH = 4;

    private static final DateTimeFormatter STAMP = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

    private static final Set<String> LABELS = Set.of(
            "japanese", "original", "rating", "year", "episodes", "genres", "image", "description", "status",
            "category", "type", "adult", "axed");

    private static final Pattern FIELD_LINE = Pattern.compile("^\\s+([A-Za-z]+)\\s*:[ \\t]?(.*)$");
    private static final Pattern COUNT_SUFFIX = Pattern.compile("\\s*\\(\\d+\\)\\s*$");
    private static final Pattern NUMBER = Pattern.compile("\\d+(?:[.,]\\d+)?");
    private static final Pattern EPISODES = Pattern.compile("^\\s*(\\d+|[—\\-\\u2013?])\\s*/\\s*(\\d+|[—\\-\\u2013?])\\s*$");

    // ─── write ────────────────────────────────────────────────

    /** Titles come sorted by tab; each tab becomes a section. */
    static String write(List<AnimeResponse> all, LocalDateTime exportedAt, Category category) {
        StringBuilder sb = new StringBuilder();
        line(sb, HEAVY);
        line(sb, category == Category.READING ? "# Reading Tracker export"
                : category == Category.SCREEN ? "# Movies & Series Tracker export" : "# Anime Tracker export");
        line(sb, "# Exported: " + exportedAt.format(STAMP));
        line(sb, "# Total: " + all.size() + " titles");
        line(sb, HEAVY);

        Map<String, List<AnimeResponse>> sections = all.stream()
                .collect(Collectors.groupingBy(AnimeResponse::getStatusDisplayName, LinkedHashMap::new, Collectors.toList()));
        sections.forEach((name, section) -> {
            line(sb, "");
            line(sb, HEAVY);
            line(sb, "# " + name + " (" + section.size() + ")");
            line(sb, HEAVY);
            line(sb, "");

            for (int i = 0; i < section.size(); i++) {
                if (i > 0) line(sb, LIGHT);
                entry(sb, section.get(i));
                line(sb, "");
            }
        });
        return sb.toString();
    }

    private static void entry(StringBuilder sb, AnimeResponse a) {
        String title = oneLine(a.getRussianName());
        line(sb, title.isEmpty() ? "(untitled)" : looksLikeMarkup(title) ? ESCAPE + title : title);

        field(sb, a.getCategory() == null || a.getCategory() == Category.ANIME ? "Japanese" : "Original", orDash(oneLine(a.getJapaneseName())));
        field(sb, "Rating", ratingText(a.getRating()));
        field(sb, "Year", a.getYear() == null ? EMPTY : String.valueOf(a.getYear()));
        field(sb, "Episodes", episodesText(a.getEpisodesWatched(), a.getEpisodeCount()));
        field(sb, "Genres", a.getGenres() == null || a.getGenres().isEmpty()
                ? EMPTY : String.join(", ", a.getGenres()));
        field(sb, "Image", orDash(oneLine(a.getImagePath())));
        if (a.getCategory() != null && a.getCategory() != Category.ANIME) field(sb, "Category", a.getCategory().name());
        if (a.getKind() != null) field(sb, "Type", a.getKind());
        if (Boolean.TRUE.equals(a.getAdult())) field(sb, "Adult", "yes");
        if (Boolean.TRUE.equals(a.getAxed())) field(sb, "Axed", "yes");

        String description = a.getDescription() == null ? ""
                : a.getDescription().replace("\r\n", "\n").replace('\r', '\n').strip();
        if (!description.isEmpty()) {
            line(sb, FIELD_INDENT + pad("Description") + " :");
            for (String textLine : description.split("\n", -1)) {
                line(sb, textLine.isBlank() ? "" : TEXT_INDENT + textLine);
            }
        }
    }

    /** Titles like "# 1" or "***" would be read as a header or a rule. */
    private static boolean looksLikeMarkup(String title) {
        return title.startsWith(ESCAPE) || isRule(title) || title.matches("#(\\s.*)?");
    }

    private static void field(StringBuilder sb, String label, String value) {
        line(sb, FIELD_INDENT + pad(label) + " : " + value);
    }

    private static String pad(String label) {
        StringBuilder p = new StringBuilder(label);
        while (p.length() < LABEL_WIDTH) p.append(' ');
        return p.toString();
    }

    private static void line(StringBuilder sb, String text) {
        sb.append(text).append(NL);
    }

    private static String ratingText(Double rating) {
        if (rating == null || rating <= 0) return EMPTY;
        int full = (int) Math.floor(rating);
        StringBuilder stars = new StringBuilder();
        for (int i = 0; i < full; i++) stars.append(STAR);
        if (rating - full >= 0.5) stars.append(HALF);
        String number = rating == Math.rint(rating) ? String.valueOf(rating.longValue()) : rating.toString();
        return number + " / 5" + (stars.length() > 0 ? "  " + stars : "");
    }

    private static String episodesText(Integer watched, Integer total) {
        if (watched == null && total == null) return EMPTY;
        return (watched == null ? EMPTY : String.valueOf(watched))
                + " / " + (total == null ? EMPTY : String.valueOf(total));
    }

    private static String oneLine(String value) {
        return value == null ? "" : value.replaceAll("\\s*\\R\\s*", " ").trim();
    }

    private static String orDash(String value) {
        return value.isEmpty() ? EMPTY : value;
    }

    // ─── parse ────────────────────────────────────────────────

    /** The status of the result is what the file says: a tab name, or null. */
    static List<AnimeRequest> parse(String content, Predicate<String> isTabName) {
        Parser parser = new Parser(isTabName);
        for (String raw : content.split("\r\n|\r|\n", -1)) {   // other breaks can be part of a description
            parser.accept(raw);
        }
        parser.flush();
        return parser.out;
    }

    private static final class Parser {
        final List<AnimeRequest> out = new ArrayList<>();
        private final Predicate<String> isTabName;

        private String section;             // set by "# Section" headers
        private boolean afterRule;          // the previous line was a rule
        private AnimeRequest current;       // entry being built
        private String currentStatus;       // optional per-entry "Status :" override
        private List<String> description;   // non-null while inside a Description block

        Parser(Predicate<String> isTabName) {
            this.isTabName = isTabName;
        }

        void accept(String raw) {
            String trimmed = raw.trim();
            int indent = indentOf(raw);

            if (description != null) {
                if (trimmed.isEmpty()) { description.add(""); return; }
                if (indent >= TEXT_INDENT_WIDTH) { description.add(stripTextIndent(raw)); return; }
                endDescription();   // less indented: next field or next entry
            }

            if (trimmed.isEmpty()) return;
            if (indent == 0) topLevel(trimmed);
            else indented(raw, trimmed);
        }

        private void topLevel(String trimmed) {
            flush();
            if (trimmed.startsWith(ESCAPE) && trimmed.length() > 1) { startEntry(trimmed.substring(1)); return; }
            boolean underRule = afterRule;
            afterRule = isRule(trimmed);
            if (afterRule) return;

            if (trimmed.charAt(0) == '#') {
                if (trimmed.length() == 1) return;
                if (Character.isWhitespace(trimmed.charAt(1))) {
                    String header = trimmed.substring(1).trim();
                    String name = COUNT_SUFFIX.matcher(header).replaceFirst("");
                    // "# Name (12)" under a rule is written only for tabs, so an unknown name is a tab too
                    if (isTabName.test(name) || (underRule && !name.isEmpty() && !name.equals(header))) section = name;
                    return;   // "# something else" is a comment
                }
                // "#Compass 2.0" has no space after '#': that is a title, not a header
            }
            startEntry(trimmed);
        }

        private void indented(String raw, String trimmed) {
            Matcher m = FIELD_LINE.matcher(raw);
            if (m.matches() && LABELS.contains(m.group(1).toLowerCase())) {
                if (current != null) applyField(m.group(1).toLowerCase(), m.group(2).trim());
                return;
            }
            // Not a field: an indented plain list of names. Keep it working.
            flush();
            startEntry(trimmed);
        }

        private void startEntry(String title) {
            current = new AnimeRequest();
            current.setRussianName(title);
            currentStatus = null;
        }

        private void applyField(String label, String value) {
            switch (label) {
                case "original":
                case "japanese":    current.setJapaneseName(dashToNull(value)); break;
                case "rating":      current.setRating(parseRating(value)); break;
                case "year":        current.setYear(parseWholeNumber(value)); break;
                case "episodes":    applyEpisodes(value); break;
                case "genres":      current.setGenres(parseGenres(value)); break;
                case "image":       current.setImagePath(dashToNull(value)); break;
                case "type":        current.setKind(dashToNull(value)); break;
                case "adult":       current.setAdult(value.equalsIgnoreCase("yes")); break;
                case "axed":        current.setAxed(value.equalsIgnoreCase("yes")); break;
                case "category":
                    for (Category c : Category.values()) {
                        if (c.name().equalsIgnoreCase(value)) current.setCategory(c);
                    }
                    break;
                case "status": {
                    if (isTabName.test(value)) currentStatus = value;
                    break;
                }
                case "description": {
                    description = new ArrayList<>();
                    if (!value.isEmpty()) description.add(value);
                    break;
                }
                default: break;
            }
        }

        private void applyEpisodes(String value) {
            Matcher m = EPISODES.matcher(value);
            if (m.matches()) {
                current.setEpisodesWatched(parseWholeNumber(m.group(1)));
                current.setEpisodeCount(parseWholeNumber(m.group(2)));
            } else {
                current.setEpisodeCount(parseWholeNumber(value));   // a lone number is the total
            }
        }

        private void endDescription() {
            int start = 0;
            int end = description.size();
            while (start < end && description.get(start).isBlank()) start++;
            while (end > start && description.get(end - 1).isBlank()) end--;
            String text = String.join("\n", description.subList(start, end));
            current.setDescription(text.isEmpty() ? null : text);
            description = null;
        }

        void flush() {
            if (current == null) return;
            if (description != null) endDescription();
            current.setStatus(currentStatus != null ? currentStatus : section);
            out.add(current);
            current = null;
            currentStatus = null;
        }
    }

    // ─── parse helpers ────────────────────────────────────────

    private static int indentOf(String raw) {
        int width = 0;
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            if (c == ' ') width++;
            else if (c == '\t') width += TEXT_INDENT_WIDTH;
            else break;
        }
        return width;
    }

    /** Removes the four-column description indent and nothing more, so inner indentation survives. */
    private static String stripTextIndent(String raw) {
        int removed = 0;
        int i = 0;
        while (i < raw.length() && removed < TEXT_INDENT_WIDTH) {
            char c = raw.charAt(i);
            if (c == ' ') removed++;
            else if (c == '\t') removed = TEXT_INDENT_WIDTH;
            else break;
            i++;
        }
        return raw.substring(i);
    }

    private static boolean isRule(String trimmed) {
        if (trimmed.length() < 3) return false;
        for (int i = 0; i < trimmed.length(); i++) {
            if ("═─━=-_*~ ".indexOf(trimmed.charAt(i)) < 0) return false;
        }
        return true;
    }

    private static boolean isBlankValue(String value) {
        return value == null || value.isBlank()
                || value.equals("—") || value.equals("-") || value.equals("–") || value.equals("?");
    }

    private static String dashToNull(String value) {
        return isBlankValue(value) ? null : value.trim();
    }

    private static Integer parseWholeNumber(String value) {
        if (isBlankValue(value)) return null;
        Matcher m = Pattern.compile("\\d+").matcher(value);
        try { return m.find() ? Integer.valueOf(m.group()) : null; }
        catch (NumberFormatException e) { return null; }
    }

    /** "4.5 / 5  ★★★★½" gives 4.5; bare stars ("★★★★½") work too; 0 means unrated. */
    private static Double parseRating(String value) {
        if (isBlankValue(value)) return null;
        Double rating = null;
        Matcher m = NUMBER.matcher(value);
        if (m.find()) {
            try { rating = Double.valueOf(m.group().replace(',', '.')); }
            catch (NumberFormatException ignored) { /* fall through to stars */ }
        }
        if (rating == null) {
            long stars = value.chars().filter(c -> c == STAR).count();
            if (stars > 0 || value.indexOf(HALF) >= 0) {
                rating = stars + (value.indexOf(HALF) >= 0 ? 0.5 : 0.0);
            }
        }
        return rating == null || rating <= 0 ? null : rating;
    }

    private static List<String> parseGenres(String value) {
        if (isBlankValue(value)) return null;
        List<String> genres = Arrays.stream(value.split("[;,|·]"))
                .map(String::trim).filter(s -> !s.isEmpty()).collect(Collectors.toList());
        return genres.isEmpty() ? null : genres;
    }
}
