package com.animetracker.service;

import com.animetracker.dto.AnimeRequest;
import com.animetracker.dto.AnimeResponse;
import com.animetracker.dto.TabDto;
import com.animetracker.mapper.AnimeMapper;
import com.animetracker.model.Anime;
import com.animetracker.model.AnimeStatus;
import com.animetracker.model.Category;
import com.animetracker.model.TrackerTab;
import com.animetracker.repository.AnimeRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AnimeService {

    private static final Logger log = LoggerFactory.getLogger(AnimeService.class);

    private final AnimeRepository animeRepository;
    private final AnimeMapper animeMapper;
    private final ObjectMapper objectMapper;
    private final TabService tabService;

    @Value("${app.upload-dir:./uploads}")
    private String uploadDir;

    @Transactional(readOnly = true)
    public List<AnimeResponse> getByStatus(Category category, String status) {
        log.debug("Fetching all anime by status: {}", status);
        return animeRepository.findByCategoryAndStatusOrderByIdDesc(category, status)
                .stream().map(animeMapper::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public java.util.Map<String, Object> getByStatusPaged(Category category, String status, boolean hideAdult,
                                                          String kind, int page, int size) {
        log.debug("Fetching anime by status={} page={} size={}", status, page, size);
        org.springframework.data.domain.Pageable pageable =
            org.springframework.data.domain.PageRequest.of(page, size);
        org.springframework.data.domain.Page<AnimeResponse> result =
            animeRepository.findPage(category, status, hideAdult, kind, pageable)
                .map(animeMapper::toResponse);
        java.util.Map<String, Object> response = new java.util.LinkedHashMap<>();
        response.put("content", result.getContent());
        response.put("page", result.getNumber());
        response.put("totalPages", result.getTotalPages());
        response.put("totalElements", result.getTotalElements());
        response.put("last", result.isLast());
        return response;
    }

    @Transactional(readOnly = true)
    public List<AnimeResponse> searchAnime(Category category, String query, String status) {
        log.debug("Searching anime query='{}' status={}", query, status);
        List<Anime> results = animeRepository.search(category, query, status);
        return results.stream().map(animeMapper::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Map<String, Long> getCounts(Category category, boolean hideAdult) {
        Map<String, Long> counts = new LinkedHashMap<>();
        for (TabDto tab : tabService.tabs(category)) {
            String status = tab.getCode();
            counts.put(status, hideAdult
                    ? animeRepository.countByCategoryAndStatusAndAdultFalse(category, status)
                    : animeRepository.countByCategoryAndStatus(category, status));
        }
        return counts;
    }

    /** Like the 18+ mark, a poster is shared by the main entry and its Favorites copy. */
    @Transactional
    public AnimeResponse setPoster(Long id, String imagePath) {
        Anime anime = findById(id);
        anime.setImagePath(imagePath);
        animeRepository.findByCategoryAndRussianNameIgnoreCase(anime.getCategory(), anime.getRussianName())
                .forEach(copy -> copy.setImagePath(imagePath));
        return animeMapper.toResponse(animeRepository.save(anime));
    }

    /** The 18+ mark belongs to the title, so the main entry and its Favorites copy change together. */
    @Transactional
    public AnimeResponse setAdult(Long id, boolean adult) {
        Anime anime = findById(id);
        anime.setAdult(adult);
        animeRepository.findByCategoryAndRussianNameIgnoreCase(anime.getCategory(), anime.getRussianName())
                .forEach(copy -> copy.setAdult(adult));
        return animeMapper.toResponse(animeRepository.save(anime));
    }

    @Transactional(readOnly = true)
    public AnimeResponse getById(Long id) {
        return animeMapper.toResponse(findById(id));
    }

    @Transactional
    public AnimeResponse create(AnimeRequest animeRequest) {
        log.info("Creating anime: {}", animeRequest.getRussianName());
        tabService.requireTab(categoryOf(animeRequest), animeRequest.getStatus());
        return animeMapper.toResponse(animeRepository.save(animeMapper.toEntity(animeRequest)));
    }

    @Transactional
    public List<AnimeResponse> bulkCreate(List<AnimeRequest> requests) {
        log.info("Bulk creating {} anime (skipping duplicates)", requests.size());
        requests.stream().collect(Collectors.groupingBy(AnimeService::categoryOf,
                        Collectors.mapping(r -> String.valueOf(r.getStatus()), Collectors.toSet())))
                .forEach((category, statuses) -> statuses.forEach(status -> tabService.requireTab(category, status)));
        // Track names added within this batch per-status to avoid intra-batch dupes
        java.util.Set<String> batchFavorites = new java.util.HashSet<>();
        java.util.Set<String> batchOthers    = new java.util.HashSet<>();

        List<Anime> entities = requests.stream()
            .filter(r -> r.getRussianName() != null && !r.getRussianName().isBlank())
            .filter(r -> {
                Category category = categoryOf(r);
                String key = category + "|" + r.getRussianName().trim().toLowerCase();
                if (AnimeStatus.FAVORITE.equals(r.getStatus())) {
                    // Favorites: only skip if already exists IN favorites (other sections allowed)
                    if (batchFavorites.contains(key) ||
                        animeRepository.existsByCategoryAndRussianNameIgnoreCaseAndStatus(category, r.getRussianName().trim(), AnimeStatus.FAVORITE)) {
                        log.info("Skipping duplicate favorite: {}", r.getRussianName());
                        return false;
                    }
                    batchFavorites.add(key);
                    return true;
                } else {
                    if (batchOthers.contains(key) ||
                        animeRepository.existsByCategoryAndRussianNameIgnoreCase(category, r.getRussianName().trim())) {
                        log.info("Skipping duplicate: {}", r.getRussianName());
                        return false;
                    }
                    batchOthers.add(key);
                    return true;
                }
            })
            .map(animeMapper::toEntity)
            .collect(Collectors.toList());
        log.info("Inserting {} new anime after dedup", entities.size());
        return animeRepository.saveAll(entities).stream().map(animeMapper::toResponse).collect(Collectors.toList());
    }

    @Transactional
    public AnimeResponse update(Long id, AnimeRequest animeRequest) {
        log.info("Updating anime id={}", id);
        Anime anime = findById(id);
        tabService.requireTab(animeRequest.getCategory() == null ? anime.getCategory() : animeRequest.getCategory(),
                animeRequest.getStatus());
        animeMapper.updateEntity(anime, animeRequest);
        return animeMapper.toResponse(animeRepository.save(anime));
    }

    @Transactional
    public int removeDuplicates() {
        List<Anime> all = animeRepository.findAll();
        // Keep first occurrence per (name + isFavorite) bucket:
        //   - one entry per name in non-FAVORITE sections
        //   - one entry per name in FAVORITE (allowed to coexist with non-FAVORITE)
        java.util.Set<String> seenNonFav  = new java.util.LinkedHashSet<>();
        java.util.Set<String> seenFav     = new java.util.LinkedHashSet<>();
        List<Long> toDelete = new java.util.ArrayList<>();
        all.sort(java.util.Comparator.comparing(Anime::getId));
        for (Anime a : all) {
            String name = a.getCategory() + "|" + (a.getRussianName() == null ? "" : a.getRussianName().trim().toLowerCase());
            boolean isFav = AnimeStatus.FAVORITE.equals(a.getStatus());
            java.util.Set<String> bucket = isFav ? seenFav : seenNonFav;
            if (!bucket.add(name)) {
                toDelete.add(a.getId());
            }
        }
        toDelete.forEach(animeRepository::deleteById);
        return toDelete.size();
    }

    @Transactional
    public void delete(Long id) {
        log.info("Deleting anime id={}", id);
        Anime anime = findById(id);
        // the main entry and its Favorites copy share one uploaded poster
        boolean shared = copiesOf(anime).stream().anyMatch(copy -> Objects.equals(copy.getImagePath(), anime.getImagePath()));
        if (!shared && anime.getImagePath() != null && anime.getImagePath().startsWith("/uploads/")) {
            deleteImageFile(anime.getImagePath());
        }
        animeRepository.delete(anime);
    }

    @Transactional
    public AnimeResponse uploadImage(Long id, MultipartFile file) throws IOException {
        Anime anime = findById(id);
        String filename = UUID.randomUUID() + "_" + file.getOriginalFilename();
        Path dir = Paths.get(uploadDir);
        Files.createDirectories(dir);
        Files.copy(file.getInputStream(), dir.resolve(filename));
        if (anime.getImagePath() != null && anime.getImagePath().startsWith("/uploads/")) {
            deleteImageFile(anime.getImagePath());
        }
        anime.setImagePath("/uploads/" + filename);
        copiesOf(anime).forEach(copy -> copy.setImagePath(anime.getImagePath()));   // the old file is gone for them too
        log.info("Uploaded image for anime id={}: {}", id, filename);
        return animeMapper.toResponse(animeRepository.save(anime));
    }

    // ─── EXPORT / IMPORT ──────────────────────────────────────

    private static final List<String> CSV_HEADER = List.of(
            "russianName", "japaneseName", "status", "rating", "genres",
            "year", "episodeCount", "episodesWatched", "description", "imagePath",
            "category", "kind", "adult");

    /** Bare title lists carry no section, so they land here. */
    private static final String DEFAULT_IMPORT_STATUS = AnimeStatus.WILL_WATCH;

    @Transactional(readOnly = true)
    public String exportAll(String format, Category category, String genreLang) {
        String normalised = format == null ? "" : format.toLowerCase();
        if (!List.of("json", "csv", "txt").contains(normalised)) {
            throw new IllegalArgumentException("Unsupported export format: " + format);
        }

        List<AnimeResponse> all = exportRows(category, genreLang);
        log.info("Exporting {} entries as {}", all.size(), normalised);

        switch (normalised) {
            case "json": return toJson(portable(all, category));
            case "csv":  return toCsv(portable(all, category));
            default:     return TxtFormat.write(all, java.time.LocalDateTime.now(), category);
        }
    }

    /** Styled Excel workbook: column widths, colours, frozen header, filter, real numbers. */
    @Transactional(readOnly = true)
    public byte[] exportXlsx(Category category, String genreLang) {
        List<AnimeResponse> all = exportRows(category, genreLang);
        log.info("Exporting {} entries as xlsx", all.size());
        return TableFormats.writeXlsx(all, tabService.tabs(category));
    }

    @Transactional
    public Map<String, Object> importFile(MultipartFile file, Category target) throws IOException {
        String filename = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().toLowerCase();
        String content = new String(file.getBytes(), StandardCharsets.UTF_8);
        if (!content.isEmpty() && content.charAt(0) == '\uFEFF') {
            content = content.substring(1);   // Excel writes a BOM; strip it before parsing
        }

        List<AnimeRequest> parsed;
        if (filename.endsWith(".json"))      parsed = parseJson(content);
        else if (filename.endsWith(".csv"))  parsed = parseCsv(content);
        else if (filename.endsWith(".xlsx")) parsed = rowsToRequests(TableFormats.readXlsx(file.getBytes()));
        else                                 parsed = parseTxt(content);

        // files made before categories existed land in the category that is open
        parsed.forEach(r -> { if (r.getCategory() == null) r.setCategory(target); });

        // status is NOT NULL on the entity, so nothing may reach the mapper without one
        List<TrackerTab> newTabs = new ArrayList<>();
        Map<String, String> codes = new java.util.HashMap<>();
        parsed.forEach(r -> r.setStatus(codes.computeIfAbsent(r.getCategory() + "|" + r.getStatus(),
                key -> tabService.codeFor(r.getCategory(), r.getStatus(), DEFAULT_IMPORT_STATUS, newTabs))));

        // English genre names are accepted, but stored under the usual ones
        parsed.forEach(r -> r.setGenres(Genres.toStored(r.getGenres(), r.getCategory())));

        int total = parsed.size();
        int imported = bulkCreate(parsed).size();
        tabService.discardEmpty(newTabs);
        log.info("Import '{}': parsed {}, imported {}, skipped {}", filename, total, imported, total - imported);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("parsed", total);
        result.put("imported", imported);
        result.put("skipped", total - imported);
        result.put("newTabs", newTabs.stream().map(TrackerTab::getName).collect(Collectors.toList()));
        return result;
    }

    private String toJson(List<AnimeResponse> all) {
        try {
            return objectMapper.writerWithDefaultPrettyPrinter().writeValueAsString(all);
        } catch (Exception e) {
            throw new RuntimeException("Failed to serialise export", e);
        }
    }

    private List<AnimeRequest> parseJson(String content) throws IOException {
        return objectMapper
                .readerFor(new TypeReference<List<AnimeRequest>>() {})
                .without(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
                .readValue(content);
    }

    private List<AnimeResponse> exportRows(Category category, String genreLang) {
        List<AnimeResponse> all = new ArrayList<>();
        for (TabDto tab : tabService.tabs(category)) {
            animeRepository.findByCategoryAndStatusOrderByIdDesc(category, tab.getCode())
                    .stream().map(animeMapper::toResponse).forEach(row -> {
                        row.setStatusDisplayName(tab.getName());
                        all.add(row);
                    });
        }
        all.forEach(a -> a.setGenres(Genres.translate(a.getGenres(), genreLang)));
        return all;
    }

    private List<AnimeResponse> portable(List<AnimeResponse> all, Category category) {
        Map<String, String> names = tabService.tabs(category).stream()
                .collect(Collectors.toMap(TabDto::getCode, TabService::portable));
        all.forEach(a -> a.setStatus(names.getOrDefault(a.getStatus(), a.getStatus())));
        return all;
    }

    private String toCsv(List<AnimeResponse> all) {
        StringBuilder sb = new StringBuilder();
        sb.append(String.join(",", CSV_HEADER)).append("\r\n");
        for (AnimeResponse a : all) {
            sb.append(csv(a.getRussianName())).append(',')
              .append(csv(a.getJapaneseName())).append(',')
              .append(csv(a.getStatus())).append(',')
              .append(csv(str(a.getRating()))).append(',')
              .append(csv(a.getGenres() == null ? null : String.join(";", a.getGenres()))).append(',')
              .append(csv(str(a.getYear()))).append(',')
              .append(csv(str(a.getEpisodeCount()))).append(',')
              .append(csv(str(a.getEpisodesWatched()))).append(',')
              .append(csv(TableFormats.flatten(a.getDescription()))).append(',')
              .append(csv(a.getImagePath())).append(',')
              .append(csv(a.getCategory() == null ? null : a.getCategory().name())).append(',')
              .append(csv(a.getKind())).append(',')
              .append(csv(Boolean.TRUE.equals(a.getAdult()) ? "yes" : null)).append("\r\n");
        }
        return sb.toString();
    }

    private List<AnimeRequest> parseCsv(String content) {
        return rowsToRequests(parseCsvRows(content));
    }

    /** Shared by CSV and XLSX import. The first row may be a header; otherwise legacy column order. */
    private List<AnimeRequest> rowsToRequests(List<List<String>> rows) {
        List<AnimeRequest> out = new ArrayList<>();
        if (rows.isEmpty()) return out;

        List<String> firstRow = rows.get(0).stream()
                .map(c -> c == null ? "" : c.trim().toLowerCase()).collect(Collectors.toList());
        boolean hasHeader = firstRow.contains("russianname");
        List<String> header = hasHeader ? firstRow
                : CSV_HEADER.stream().map(String::toLowerCase).collect(Collectors.toList());

        for (int i = hasHeader ? 1 : 0; i < rows.size(); i++) {
            List<String> row = rows.get(i);
            String russianName = cell(row, header, "russianname");
            if (russianName == null || russianName.isBlank()) continue;   // skip blank/padding rows

            AnimeRequest r = new AnimeRequest();
            r.setRussianName(russianName.trim());
            r.setJapaneseName(blankToNull(cell(row, header, "japanesename")));
            r.setStatus(blankToNull(cell(row, header, "status")));
            r.setRating(parseDouble(cell(row, header, "rating")));
            r.setGenres(splitList(cell(row, header, "genres")));
            r.setYear(parseInt(cell(row, header, "year")));
            r.setEpisodeCount(parseInt(cell(row, header, "episodecount")));
            r.setEpisodesWatched(parseInt(cell(row, header, "episodeswatched")));
            r.setDescription(blankToNull(TableFormats.unflatten(cell(row, header, "description"))));
            r.setImagePath(blankToNull(cell(row, header, "imagepath")));
            r.setCategory(parseCategory(cell(row, header, "category")));
            r.setKind(blankToNull(cell(row, header, "kind")));
            String adult = blankToNull(cell(row, header, "adult"));
            r.setAdult(adult == null ? null : adult.equalsIgnoreCase("yes") || adult.equalsIgnoreCase("true"));
            out.add(r);
        }
        return out;
    }

    /**
     * Reads the readable TXT layout written by {@link TxtFormat}. Old exports (titles under
     * "# Section" headers) and bare title lists still import: see TxtFormat for the rules.
     */
    private List<AnimeRequest> parseTxt(String content) {
        return TxtFormat.parse(content, tabService::isTabName);
    }

    /** RFC-4180 reader: handles quoted fields containing commas, quotes and newlines. */
    private List<List<String>> parseCsvRows(String content) {
        List<List<String>> rows = new ArrayList<>();
        List<String> row = new ArrayList<>();
        StringBuilder field = new StringBuilder();
        boolean inQuotes = false;

        for (int i = 0; i < content.length(); i++) {
            char c = content.charAt(i);
            if (inQuotes) {
                if (c == '"') {
                    if (i + 1 < content.length() && content.charAt(i + 1) == '"') {
                        field.append('"');
                        i++;                       // escaped quote
                    } else {
                        inQuotes = false;
                    }
                } else {
                    field.append(c);
                }
            } else if (c == '"') {
                inQuotes = true;
            } else if (c == ',') {
                row.add(field.toString());
                field.setLength(0);
            } else if (c == '\n') {
                row.add(field.toString());
                field.setLength(0);
                rows.add(row);
                row = new ArrayList<>();
            } else if (c != '\r') {
                field.append(c);
            }
        }
        if (field.length() > 0 || !row.isEmpty()) {
            row.add(field.toString());
            rows.add(row);
        }
        return rows;
    }

    private String cell(List<String> row, List<String> header, String column) {
        int i = header.indexOf(column);
        return (i < 0 || i >= row.size()) ? null : row.get(i);
    }

    private String csv(String value) {
        return value == null ? "" : "\"" + value.replace("\"", "\"\"") + "\"";
    }

    private String str(Object value) {
        return value == null ? null : value.toString();
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }

    private List<String> splitList(String value) {
        if (value == null || value.isBlank()) return null;
        return Arrays.stream(value.split("[;,]"))
                .map(String::trim).filter(s -> !s.isEmpty()).collect(Collectors.toList());
    }

    private Integer parseInt(String value) {
        try { return value == null || value.isBlank() ? null : Integer.valueOf(value.trim()); }
        catch (NumberFormatException e) { return null; }
    }

    private Double parseDouble(String value) {
        try { return value == null || value.isBlank() ? null : Double.valueOf(value.trim().replace(',', '.')); }
        catch (NumberFormatException e) { return null; }
    }

    private static Category categoryOf(AnimeRequest request) {
        return request.getCategory() == null ? Category.ANIME : request.getCategory();
    }

    private Category parseCategory(String raw) {
        if (raw == null) return null;
        for (Category category : Category.values()) {
            if (category.name().equalsIgnoreCase(raw.trim())) return category;
        }
        return null;
    }

    private Anime findById(Long id) {
        return animeRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Anime not found: " + id));
    }

    /** The same title in other tabs: the Favorites copy, or the main entry of that copy. */
    private List<Anime> copiesOf(Anime anime) {
        return animeRepository.findByCategoryAndRussianNameIgnoreCase(anime.getCategory(), anime.getRussianName()).stream()
                .filter(other -> !Objects.equals(other.getId(), anime.getId())).collect(Collectors.toList());
    }

    private void deleteImageFile(String imagePath) {
        try {
            Files.deleteIfExists(Paths.get("." + imagePath));
        } catch (Exception e) {
            log.warn("Could not delete image: {} — {}", imagePath, e.getMessage());
        }
    }
}
