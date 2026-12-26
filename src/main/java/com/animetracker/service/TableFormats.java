package com.animetracker.service;

import com.animetracker.dto.AnimeResponse;
import com.animetracker.dto.TabDto;
import com.animetracker.model.Category;

import javax.xml.stream.XMLInputFactory;
import javax.xml.stream.XMLStreamConstants;
import javax.xml.stream.XMLStreamException;
import javax.xml.stream.XMLStreamReader;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeSet;
import java.util.stream.Collectors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/**
 * Spreadsheet helpers with no external dependencies.
 *
 * <ul>
 *   <li>XLSX export: one styled sheet (header row, column widths, frozen header, filter,
 *       status colours, real numbers) built straight from the OOXML zip layout.</li>
 *   <li>XLSX import: reads the first sheet, including files re-saved by Excel
 *       (shared strings) and by LibreOffice.</li>
 *   <li>CSV description helpers: newlines become a visible marker so every CSV row stays one
 *       line tall in Excel, and the marker turns back into a newline on import.</li>
 * </ul>
 */
final class TableFormats {

    private TableFormats() {}

    // ─── CSV description helpers ──────────────────────────────

    private static final String BREAK = "⏎";   // ⏎

    /** Newlines become " ⏎ " so a CSV row never grows taller than one line in Excel. */
    static String flatten(String text) {
        if (text == null) return null;
        String normalised = text.replace("\r\n", "\n").replace('\r', '\n').strip();
        return normalised.replace("\n", " " + BREAK + " ");
    }

    /** Inverse of {@link #flatten}. Real newlines in old files pass through untouched. */
    static String unflatten(String text) {
        if (text == null) return null;
        return text.replaceAll(" ?" + BREAK + " ?", "\n");
    }

    // ─── XLSX layout ──────────────────────────────────────────

    private static final String[] HEADERS = {
            "Title", "Japanese title", "Status", "Rating", "Year",
            "Watched", "Episodes", "Genres", "Image", "Description", "Category", "Type", "18+", "Axed"};
    private static final int[] WIDTHS = {44, 36, 14, 8, 8, 9, 9, 32, 30, 80, 12, 10, 6, 7};

    /** Canonical column names understood by the CSV row mapper in AnimeService. */
    private static final String[] CANONICAL = {
            "russianName", "japaneseName", "status", "rating", "year",
            "episodesWatched", "episodeCount", "genres", "imagePath", "description", "category", "kind", "adult", "axed"};

    // cellXfs indexes in STYLES
    private static final int S_DEFAULT = 0, S_HEADER = 1, S_CENTER = 2, S_RATING = 3, S_STATUS_BASE = 4;   // one style per tab, then plain text

    private static final String XML_DECL = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n";
    private static final String NS_MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    private static final String NS_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    private static final int MAX_CELL_CHARS = 32000;   // Excel's hard limit is 32767

    private static final String CONTENT_TYPES = XML_DECL
            + "<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">"
            + "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>"
            + "<Default Extension=\"xml\" ContentType=\"application/xml\"/>"
            + "<Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/>"
            + "<Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>"
            + "<Override PartName=\"/xl/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\"/>"
            + "</Types>";

    private static final String ROOT_RELS = XML_DECL
            + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">"
            + "<Relationship Id=\"rId1\" Type=\"" + NS_REL + "/officeDocument\" Target=\"xl/workbook.xml\"/>"
            + "</Relationships>";

    private static String workbook(Category category) {
        String name = category == Category.READING ? "Reading" : category == Category.SCREEN ? "Movies &amp; Series" : "Anime";
        return XML_DECL + "<workbook xmlns=\"" + NS_MAIN + "\" xmlns:r=\"" + NS_REL + "\">"
                + "<sheets><sheet name=\"" + name + "\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>";
    }

    private static final String WORKBOOK_RELS = XML_DECL
            + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">"
            + "<Relationship Id=\"rId1\" Type=\"" + NS_REL + "/worksheet\" Target=\"worksheets/sheet1.xml\"/>"
            + "<Relationship Id=\"rId2\" Type=\"" + NS_REL + "/styles\" Target=\"styles.xml\"/>"
            + "</Relationships>";

    // fills: 0 none, 1 gray125 (both required by Excel), 2 header, 3.. one per tab
    private static String styles(List<TabDto> tabs) {
        StringBuilder s = new StringBuilder(XML_DECL);
        s.append("<styleSheet xmlns=\"").append(NS_MAIN).append("\">");
        s.append("<numFmts count=\"1\"><numFmt numFmtId=\"164\" formatCode=\"0.0\"/></numFmts>");
        s.append("<fonts count=\"2\">")
         .append("<font><sz val=\"11\"/><name val=\"Calibri\"/></font>")
         .append("<font><b/><sz val=\"11\"/><color rgb=\"FFFFFFFF\"/><name val=\"Calibri\"/></font>")
         .append("</fonts>");
        s.append("<fills count=\"").append(3 + tabs.size()).append("\">")
         .append("<fill><patternFill patternType=\"none\"/></fill>")
         .append("<fill><patternFill patternType=\"gray125\"/></fill>")
         .append(solidFill("FF2F3B52"));
        for (TabDto tab : tabs) s.append(solidFill(pale(tab.getColor())));
        s.append("</fills>");
        s.append("<borders count=\"1\"><border><left/><right/><top/><bottom/><diagonal/></border></borders>");
        s.append("<cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs>");
        s.append("<cellXfs count=\"").append(S_STATUS_BASE + tabs.size() + 1).append("\">");
        s.append("<xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\"/>");                       // 0 default
        s.append("<xf numFmtId=\"0\" fontId=\"1\" fillId=\"2\" borderId=\"0\" xfId=\"0\" applyFont=\"1\" applyFill=\"1\" applyAlignment=\"1\">")
         .append("<alignment horizontal=\"center\" vertical=\"center\"/></xf>");                                     // 1 header
        s.append("<xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyAlignment=\"1\">")
         .append("<alignment horizontal=\"center\"/></xf>");                                                         // 2 centred
        s.append("<xf numFmtId=\"164\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyNumberFormat=\"1\" applyAlignment=\"1\">")
         .append("<alignment horizontal=\"center\"/></xf>");                                                         // 3 rating
        for (int i = 0; i < tabs.size(); i++) {                                                              // 4.. statuses
            s.append("<xf numFmtId=\"0\" fontId=\"0\" fillId=\"").append(3 + i)
             .append("\" borderId=\"0\" xfId=\"0\" applyFill=\"1\" applyAlignment=\"1\">")
             .append("<alignment horizontal=\"center\"/></xf>");
        }
        s.append("<xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyAlignment=\"1\">")
         .append("<alignment vertical=\"top\"/></xf>");                                                            // text, top aligned
        s.append("</cellXfs>");
        s.append("<cellStyles count=\"1\"><cellStyle name=\"Normal\" xfId=\"0\" builtinId=\"0\"/></cellStyles>");
        s.append("</styleSheet>");
        return s.toString();
    }

    /** The color of a tab, light enough to read black text on. */
    private static String pale(String color) {
        int rgb = Integer.parseInt(color.substring(1), 16);
        StringBuilder argb = new StringBuilder("FF");
        for (int shift = 16; shift >= 0; shift -= 8) {
            int channel = (rgb >> shift) & 0xFF;
            argb.append(String.format("%02X", 255 - (255 - channel) / 5));
        }
        return argb.toString();
    }

    private static String solidFill(String argb) {
        return "<fill><patternFill patternType=\"solid\"><fgColor rgb=\"" + argb
                + "\"/><bgColor indexed=\"64\"/></patternFill></fill>";
    }

    // ─── XLSX write ───────────────────────────────────────────

    static byte[] writeXlsx(List<AnimeResponse> all, List<TabDto> tabs, Category category) {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(bytes, StandardCharsets.UTF_8)) {
            put(zip, "[Content_Types].xml", CONTENT_TYPES);
            put(zip, "_rels/.rels", ROOT_RELS);
            put(zip, "xl/workbook.xml", workbook(category));
            put(zip, "xl/_rels/workbook.xml.rels", WORKBOOK_RELS);
            put(zip, "xl/styles.xml", styles(tabs));
            put(zip, "xl/worksheets/sheet1.xml", sheet(all, tabs));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return bytes.toByteArray();
    }

    private static void put(ZipOutputStream zip, String name, String content) throws IOException {
        zip.putNextEntry(new ZipEntry(name));
        zip.write(content.getBytes(StandardCharsets.UTF_8));
        zip.closeEntry();
    }

    private static String sheet(List<AnimeResponse> all, List<TabDto> tabs) {
        List<String> codes = tabs.stream().map(TabDto::getCode).collect(Collectors.toList());
        int plainText = S_STATUS_BASE + tabs.size();
        int lastRow = all.size() + 1;
        StringBuilder s = new StringBuilder(all.size() * 900 + 2048);
        s.append(XML_DECL).append("<worksheet xmlns=\"").append(NS_MAIN).append("\">");
        s.append("<dimension ref=\"A1:").append(column(HEADERS.length - 1)).append(lastRow).append("\"/>");
        s.append("<sheetViews><sheetView workbookViewId=\"0\">")
         .append("<pane ySplit=\"1\" topLeftCell=\"A2\" activePane=\"bottomLeft\" state=\"frozen\"/>")
         .append("<selection pane=\"bottomLeft\" activeCell=\"A2\" sqref=\"A2\"/>")
         .append("</sheetView></sheetViews>");
        s.append("<sheetFormatPr defaultRowHeight=\"15\"/>");
        s.append("<cols>");
        for (int i = 0; i < WIDTHS.length; i++) {
            s.append("<col min=\"").append(i + 1).append("\" max=\"").append(i + 1)
             .append("\" width=\"").append(WIDTHS[i]).append("\" customWidth=\"1\"/>");
        }
        s.append("</cols><sheetData>");

        s.append("<row r=\"1\" ht=\"24\" customHeight=\"1\">");
        boolean anime = all.stream().allMatch(a -> a.getCategory() == null || a.getCategory() == Category.ANIME);
        for (int i = 0; i < HEADERS.length; i++) text(s, i, 1, i == 1 && !anime ? "Original title" : HEADERS[i], S_HEADER);
        s.append("</row>");

        int row = 2;
        for (AnimeResponse a : all) {
            // fixed height keeps every row one line tall, even when a description holds line breaks
            s.append("<row r=\"").append(row).append("\" ht=\"15\" customHeight=\"1\">");
            text(s, 0, row, a.getRussianName(), plainText);
            text(s, 1, row, a.getJapaneseName(), plainText);
            text(s, 2, row, a.getStatusDisplayName(), S_STATUS_BASE + codes.indexOf(a.getStatus()));
            if (a.getRating() != null && a.getRating() > 0) number(s, 3, row, plain(a.getRating()), S_RATING);
            if (a.getYear() != null) number(s, 4, row, String.valueOf(a.getYear()), S_CENTER);
            if (a.getEpisodesWatched() != null) number(s, 5, row, String.valueOf(a.getEpisodesWatched()), S_CENTER);
            if (a.getEpisodeCount() != null) number(s, 6, row, String.valueOf(a.getEpisodeCount()), S_CENTER);
            if (a.getGenres() != null && !a.getGenres().isEmpty()) text(s, 7, row, String.join(", ", a.getGenres()), plainText);
            text(s, 8, row, a.getImagePath(), plainText);
            text(s, 9, row, a.getDescription() == null ? null : a.getDescription().replace("\r\n", "\n").replace('\r', '\n').strip(), plainText);
            if (a.getCategory() != null) text(s, 10, row, a.getCategory().name(), S_CENTER);
            text(s, 11, row, a.getKind(), S_CENTER);
            if (Boolean.TRUE.equals(a.getAdult())) text(s, 12, row, "yes", S_CENTER);
            if (Boolean.TRUE.equals(a.getAxed())) text(s, 13, row, "yes", S_CENTER);
            s.append("</row>");
            row++;
        }
        s.append("</sheetData>");
        s.append("<autoFilter ref=\"A1:").append(column(HEADERS.length - 1)).append(lastRow).append("\"/>");
        s.append("</worksheet>");
        return s.toString();
    }

    private static void text(StringBuilder s, int col, int row, String value, int style) {
        if (value == null || value.isEmpty()) return;
        if (value.length() > MAX_CELL_CHARS) value = value.substring(0, MAX_CELL_CHARS);
        s.append("<c r=\"").append(column(col)).append(row).append("\" s=\"").append(style)
         .append("\" t=\"inlineStr\"><is><t xml:space=\"preserve\">");
        escape(s, value);
        s.append("</t></is></c>");
    }

    private static void number(StringBuilder s, int col, int row, String value, int style) {
        s.append("<c r=\"").append(column(col)).append(row).append("\" s=\"").append(style)
         .append("\"><v>").append(value).append("</v></c>");
    }

    private static String plain(double value) {
        return BigDecimal.valueOf(value).stripTrailingZeros().toPlainString();
    }

    private static String column(int index) {
        StringBuilder name = new StringBuilder();
        for (int i = index; i >= 0; i = i / 26 - 1) name.insert(0, (char) ('A' + i % 26));
        return name.toString();
    }

    /** XML-escapes and drops characters that are illegal in XML 1.0 (stray control codes). */
    private static void escape(StringBuilder out, String value) {
        for (int i = 0; i < value.length(); ) {
            int cp = value.codePointAt(i);
            i += Character.charCount(cp);
            if (cp == '&') out.append("&amp;");
            else if (cp == '<') out.append("&lt;");
            else if (cp == '>') out.append("&gt;");
            else if (cp == 0x9 || cp == 0xA || cp == 0xD
                    || (cp >= 0x20 && cp <= 0xD7FF)
                    || (cp >= 0xE000 && cp <= 0xFFFD)
                    || (cp >= 0x10000 && cp <= 0x10FFFF)) out.appendCodePoint(cp);
        }
    }

    // ─── XLSX read ────────────────────────────────────────────

    private static final long MAX_UNCOMPRESSED_BYTES = 200L * 1024 * 1024;
    private static final int MAX_COLUMNS = 200;

    /**
     * Rows of the first worksheet as text, ready for the CSV row mapper. A header row written
     * by {@link #writeXlsx} ("Title", "Watched", ...) is translated back to canonical names.
     */
    static List<List<String>> readXlsx(byte[] data) throws IOException {
        Map<String, byte[]> parts = new HashMap<>();
        long total = 0;
        try (ZipInputStream zip = new ZipInputStream(new ByteArrayInputStream(data), StandardCharsets.UTF_8)) {
            ZipEntry entry;
            while ((entry = zip.getNextEntry()) != null) {
                String name = entry.getName();
                if (entry.isDirectory() || !name.startsWith("xl/")) continue;
                ByteArrayOutputStream buffer = new ByteArrayOutputStream();
                byte[] chunk = new byte[16384];
                int n;
                while ((n = zip.read(chunk)) > 0) {
                    total += n;
                    if (total > MAX_UNCOMPRESSED_BYTES) throw new IOException("Spreadsheet is too large");
                    buffer.write(chunk, 0, n);
                }
                parts.put(name, buffer.toByteArray());
            }
        }
        if (parts.isEmpty()) throw new IOException("Not a valid .xlsx file");

        try {
            byte[] sheet = parts.get(firstSheetPath(parts));
            if (sheet == null) throw new IOException("No worksheet found in .xlsx file");
            List<String> shared = parts.containsKey("xl/sharedStrings.xml")
                    ? readSharedStrings(parts.get("xl/sharedStrings.xml")) : List.of();
            List<List<String>> rows = readSheet(sheet, shared);
            canoniseHeader(rows);
            return rows;
        } catch (XMLStreamException e) {
            throw new IOException("Could not read .xlsx file: " + e.getMessage(), e);
        }
    }

    private static XMLInputFactory factory() {
        XMLInputFactory f = XMLInputFactory.newFactory();
        f.setProperty(XMLInputFactory.SUPPORT_DTD, false);                  // no XXE
        f.setProperty(XMLInputFactory.IS_SUPPORTING_EXTERNAL_ENTITIES, false);
        f.setProperty(XMLInputFactory.IS_COALESCING, true);
        return f;
    }

    private static XMLStreamReader open(byte[] xml) throws XMLStreamException {
        InputStream in = new ByteArrayInputStream(xml);
        return factory().createXMLStreamReader(in);
    }

    private static String firstSheetPath(Map<String, byte[]> parts) throws XMLStreamException {
        String rid = null;
        byte[] workbook = parts.get("xl/workbook.xml");
        if (workbook != null) {
            XMLStreamReader r = open(workbook);
            while (r.hasNext() && rid == null) {
                if (r.next() == XMLStreamConstants.START_ELEMENT && r.getLocalName().equals("sheet")) {
                    rid = r.getAttributeValue(NS_REL, "id");
                }
            }
            r.close();
        }
        byte[] rels = parts.get("xl/_rels/workbook.xml.rels");
        if (rid != null && rels != null) {
            XMLStreamReader r = open(rels);
            while (r.hasNext()) {
                if (r.next() == XMLStreamConstants.START_ELEMENT && r.getLocalName().equals("Relationship")
                        && rid.equals(r.getAttributeValue(null, "Id"))) {
                    String target = r.getAttributeValue(null, "Target");
                    r.close();
                    if (target != null) {
                        return target.startsWith("/") ? target.substring(1) : "xl/" + target;
                    }
                    break;
                }
            }
        }
        TreeSet<String> sheets = new TreeSet<>();
        for (String name : parts.keySet()) {
            if (name.matches("xl/worksheets/sheet\\d*\\.xml")) sheets.add(name);
        }
        return sheets.isEmpty() ? "xl/worksheets/sheet1.xml" : sheets.first();
    }

    private static List<String> readSharedStrings(byte[] xml) throws XMLStreamException {
        List<String> out = new ArrayList<>();
        XMLStreamReader r = open(xml);
        StringBuilder current = null;
        boolean inText = false;
        int phonetic = 0;
        while (r.hasNext()) {
            switch (r.next()) {
                case XMLStreamConstants.START_ELEMENT:
                    String name = r.getLocalName();
                    if (name.equals("si")) current = new StringBuilder();
                    else if (name.equals("rPh")) phonetic++;
                    else if (name.equals("t") && current != null && phonetic == 0) inText = true;
                    break;
                case XMLStreamConstants.CHARACTERS:
                case XMLStreamConstants.CDATA:
                    if (inText) current.append(r.getText());
                    break;
                case XMLStreamConstants.END_ELEMENT:
                    String end = r.getLocalName();
                    if (end.equals("t")) inText = false;
                    else if (end.equals("rPh")) phonetic--;
                    else if (end.equals("si") && current != null) { out.add(current.toString()); current = null; }
                    break;
                default:
                    break;
            }
        }
        r.close();
        return out;
    }

    private static List<List<String>> readSheet(byte[] xml, List<String> shared) throws XMLStreamException {
        List<List<String>> rows = new ArrayList<>();
        XMLStreamReader r = open(xml);
        List<String> row = null;
        String type = null;
        int col = 0;
        StringBuilder value = new StringBuilder();
        boolean inValue = false, inInline = false, inText = false;

        while (r.hasNext()) {
            switch (r.next()) {
                case XMLStreamConstants.START_ELEMENT:
                    switch (r.getLocalName()) {
                        case "row": row = new ArrayList<>(); break;
                        case "c":
                            type = r.getAttributeValue(null, "t");
                            String ref = r.getAttributeValue(null, "r");
                            col = ref == null ? (row == null ? 0 : row.size()) : columnIndex(ref);
                            value.setLength(0);
                            break;
                        case "v": inValue = true; break;
                        case "is": inInline = true; break;
                        case "t": if (inInline) inText = true; break;
                        default: break;
                    }
                    break;
                case XMLStreamConstants.CHARACTERS:
                case XMLStreamConstants.CDATA:
                    if (inValue || inText) value.append(r.getText());
                    break;
                case XMLStreamConstants.END_ELEMENT:
                    switch (r.getLocalName()) {
                        case "v": inValue = false; break;
                        case "t": inText = false; break;
                        case "is": inInline = false; break;
                        case "c":
                            if (row != null && col >= 0 && col < MAX_COLUMNS) {
                                while (row.size() <= col) row.add("");
                                row.set(col, resolve(type, value.toString(), shared));
                            }
                            break;
                        case "row":
                            if (row != null) rows.add(row);
                            row = null;
                            break;
                        default: break;
                    }
                    break;
                default:
                    break;
            }
        }
        r.close();
        return rows;
    }

    private static String resolve(String type, String raw, List<String> shared) {
        if (type == null) type = "n";
        switch (type) {
            case "s":
                try {
                    int index = Integer.parseInt(raw.trim());
                    return index >= 0 && index < shared.size() ? shared.get(index) : "";
                } catch (NumberFormatException e) {
                    return "";
                }
            case "inlineStr":
            case "str":
                return raw;
            case "b":
                return "1".equals(raw.trim()) ? "true" : "false";
            case "e":
                return "";
            default:   // numeric: "2026.0" and "2.026E3" both become "2026"
                try {
                    return new BigDecimal(raw.trim()).stripTrailingZeros().toPlainString();
                } catch (NumberFormatException e) {
                    return raw;
                }
        }
    }

    private static int columnIndex(String ref) {
        int index = 0;
        for (int i = 0; i < ref.length(); i++) {
            char c = Character.toUpperCase(ref.charAt(i));
            if (c < 'A' || c > 'Z') break;
            index = index * 26 + (c - 'A' + 1);
        }
        return index - 1;
    }

    /** Friendly or legacy header names become the canonical names the row mapper expects. False if there is no header. */
    static boolean canoniseHeader(List<List<String>> rows) {
        if (rows.isEmpty()) return false;
        List<String> header = rows.get(0);
        Map<String, String> aliases = new HashMap<>();
        for (int i = 0; i < CANONICAL.length; i++) {
            aliases.put(simple(HEADERS[i]), CANONICAL[i]);
            aliases.put(simple(CANONICAL[i]), CANONICAL[i]);
        }
        aliases.put("name", "russianName");
        aliases.put("japanese", "japaneseName");
        aliases.put("originaltitle", "japaneseName");
        aliases.put("original", "japaneseName");
        aliases.put("imageurl", "imagePath");
        aliases.put("totalepisodes", "episodeCount");
        for (int i = 0; i < header.size(); i++) {
            String canonical = aliases.get(simple(header.get(i)));
            if (canonical != null) header.set(i, canonical);
        }
        return header.contains(CANONICAL[0]);
    }

    private static String simple(String name) {
        return name == null ? "" : name.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
    }
}
