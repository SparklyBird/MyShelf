package com.animetracker.controller;

import com.animetracker.model.Category;
import com.animetracker.service.AnimeService;
import org.springframework.http.MediaType;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Map;

/** One tracker as a file, for a download or for a folder on this computer. */
record ExportFile(String name, MediaType type, byte[] content) {

    private static final Map<String, String> TYPES = Map.of(
            "xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "json", "application/json", "csv", "text/csv; charset=UTF-8", "txt", "text/plain; charset=UTF-8");

    /** @throws IllegalArgumentException if the format is unknown */
    static ExportFile of(AnimeService service, String format, Category category, String genres) {
        String extension = format.toLowerCase(Locale.ROOT);
        byte[] content;
        if (extension.equals("xlsx")) {
            content = service.exportXlsx(category, genres);
        } else {
            String text = service.exportAll(extension, category, genres);
            if (extension.equals("csv")) text = "\uFEFF" + text;   // BOM so Excel reads the Cyrillic titles correctly
            content = text.getBytes(StandardCharsets.UTF_8);
        }
        String tracker = category == Category.SCREEN ? "movies-series" : category.name().toLowerCase(Locale.ROOT);
        return new ExportFile(tracker + "-tracker." + extension, MediaType.parseMediaType(TYPES.get(extension)), content);
    }
}
