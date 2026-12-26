package com.animetracker.service;

import com.animetracker.dto.AnimeRequest;
import com.animetracker.dto.AnimeResponse;
import com.animetracker.dto.ListOptions;
import com.animetracker.dto.TabDto;
import com.animetracker.mapper.AnimeMapper;
import com.animetracker.model.Anime;
import com.animetracker.model.AnimeStatus;
import com.animetracker.model.Category;
import com.animetracker.model.TrackerTab;
import com.animetracker.repository.AnimeRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.BeanUtils;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Consumer;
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

    /** One page of a tab. */
    @Transactional(readOnly = true)
    public Map<String, Object> getByStatusPaged(Category category, String status, ListOptions options, int page, int size) {
        if (page < 0 || size < 1) throw new IllegalArgumentException("There is no such page");
        List<Anime> titles = options.apply(animeRepository.findByCategoryAndStatusOrderByIdDesc(category, status));
        long from = Math.min((long) page * size, titles.size());
        long to = Math.min(from + size, titles.size());
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("content", titles.subList((int) from, (int) to).stream().map(animeMapper::toResponse).collect(Collectors.toList()));
        response.put("page", page);
        response.put("totalPages", (titles.size() + size - 1) / size);
        response.put("totalElements", titles.size());
        response.put("last", to == titles.size());
        return response;
    }

    @Transactional(readOnly = true)
    public List<AnimeResponse> searchAnime(Category category, String query, String status, ListOptions options) {
        return options.apply(animeRepository.search(category, query.replace('’', '\''), status)).stream()
                .map(animeMapper::toResponse).collect(Collectors.toList());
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

    @Transactional
    public AnimeResponse setPoster(Long id, String imagePath) {
        TitleRules.checkPoster(imagePath);
        return change(findById(id), anime -> anime.setImagePath(imagePath));
    }

    @Transactional
    public AnimeResponse setAdult(Long id, boolean adult) {
        return change(findById(id), anime -> anime.setAdult(adult));
    }

    @Transactional
    public AnimeResponse setAxed(Long id, boolean axed) {
        return change(findById(id), anime -> anime.setAxed(axed));
    }

    /** Unlike the lists, this also says which entry is the same title in Favorites, or the title of a favorite. */
    @Transactional(readOnly = true)
    public AnimeResponse getById(Long id) {
        Anime anime = findById(id);
        AnimeResponse response = animeMapper.toResponse(anime);
        pairOf(anime).stream().findFirst().ifPresent(pair -> {
            response.setPairId(pair.getId());
            response.setPairStatus(pair.getStatus());
        });
        return response;
    }

    @Transactional
    public AnimeResponse create(AnimeRequest animeRequest) {
        log.info("Creating anime: {}", animeRequest.getRussianName());
        TitleRules.check(animeRequest, new Anime());
        Category category = categoryOf(animeRequest);
        tabService.requireTab(category, animeRequest.getStatus());
        if (AnimeStatus.FAVORITE.equals(animeRequest.getStatus())) {
            List<Anime> favorites = entriesOf(category, animeRequest.getRussianName().trim(), animeRequest.getYear(), true);
            if (!favorites.isEmpty()) return animeMapper.toResponse(favorites.get(0));   // a title is a favorite only once
        }
        return animeMapper.toResponse(animeRepository.save(animeMapper.toEntity(animeRequest)));
    }

    @Transactional
    public List<AnimeResponse> bulkCreate(List<AnimeRequest> requests) {
        log.info("Bulk creating {} anime (skipping duplicates)", requests.size());
        requests.stream().collect(Collectors.groupingBy(AnimeService::categoryOf,
                        Collectors.mapping(r -> String.valueOf(r.getStatus()), Collectors.toSet())))
                .forEach((category, statuses) -> statuses.forEach(status -> tabService.requireTab(category, status)));
        List<Anime> library = requests.stream().map(AnimeService::categoryOf).distinct()
                .flatMap(category -> animeRepository.findByCategory(category).stream()).collect(Collectors.toList());
        Duplicates duplicates = new Duplicates(library, requests);
        List<Anime> entities = requests.stream()
                .filter(r -> r.getRussianName() != null && !r.getRussianName().isBlank())
                .filter(duplicates::isNew)
                .map(animeMapper::toEntity)
                .collect(Collectors.toList());
        log.info("Inserting {} new anime after dedup", entities.size());
        Collections.reverse(entities);   // tabs show the newest first, so this keeps the order of the list
        return animeRepository.saveAll(entities).stream().map(animeMapper::toResponse).collect(Collectors.toList());
    }

    @Transactional
    public AnimeResponse update(Long id, AnimeRequest animeRequest) {
        log.info("Updating anime id={}", id);
        Anime anime = findById(id);
        TitleRules.check(animeRequest, anime);
        tabService.requireTab(animeRequest.getCategory() == null ? anime.getCategory() : animeRequest.getCategory(),
                animeRequest.getStatus());
        List<Anime> pair = pairOf(anime);   // by the old name
        Anime before = new Anime();
        BeanUtils.copyProperties(anime, before);
        animeMapper.updateEntity(anime, animeRequest);
        pair.forEach(other -> animeMapper.copyChanges(before, anime, other));
        return animeMapper.toResponse(animeRepository.save(anime));
    }

    @Transactional
    public int removeDuplicates() {
        List<Anime> all = new ArrayList<>(animeRepository.findAll());
        all.sort(java.util.Comparator.comparing(Anime::getId));   // the first one stays
        List<Anime> duplicates = Duplicates.in(all);
        animeRepository.deleteAll(duplicates);
        return duplicates.size();
    }

    /** A favorite goes away with its title, but not the other way round. */
    @Transactional
    public void delete(Long id) {
        log.info("Deleting anime id={}", id);
        Anime anime = findById(id);
        List<Anime> gone = new ArrayList<>(isFavorite(anime) ? List.of() : pairOf(anime));
        gone.add(anime);
        gone.forEach(animeRepository::delete);
        gone.forEach(entry -> deleteUnusedImage(entry.getImagePath()));
    }

    @Transactional
    public AnimeResponse uploadImage(Long id, MultipartFile file) throws IOException {
        Anime anime = findById(id);
        String type = file.getContentType() == null ? "" : file.getContentType();
        if (file.isEmpty() || !type.startsWith("image/")) throw new IllegalArgumentException("This file is not an image");
        // the original name can hold anything, so the file gets one that is safe in an address and on every system
        String filename = UUID.randomUUID() + "." + type.substring("image/".length()).replaceAll("\\W.*", "");
        Path dir = Paths.get(uploadDir);
        Files.createDirectories(dir);
        try (InputStream content = file.getInputStream()) {
            Files.copy(content, dir.resolve(filename));
        }
        String before = anime.getImagePath();
        AnimeResponse saved = change(anime, entry -> entry.setImagePath("/uploads/" + filename));
        deleteUnusedImage(before);
        log.info("Uploaded image for anime id={}: {}", id, filename);
        return saved;
    }

    // ─── EXPORT / IMPORT ──────────────────────────────────────

    private static final List<String> CSV_HEADER = List.of(
            "russianName", "japaneseName", "status", "rating", "genres",
            "year", "episodeCount", "episodesWatched", "description", "imagePath",
            "category", "kind", "adult", "axed");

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
        return TableFormats.writeXlsx(all, tabService.tabs(category), category);
    }

    @Transactional
    public Map<String, Object> importFile(MultipartFile file, Category target) throws IOException {
        String filename = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().toLowerCase();
        List<AnimeRequest> parsed = parse(filename, file.getBytes());
        parsed.forEach(TitleRules::repair);

        // files made before categories existed land in the category that is open
        parsed.forEach(r -> { if (r.getCategory() == null) r.setCategory(target); });

        // status is NOT NULL on the entity, so nothing may reach the mapper without one
        List<TrackerTab> newTabs = new ArrayList<>();
        Map<String, String> codes = new java.util.HashMap<>();
        parsed.forEach(r -> r.setStatus(codes.computeIfAbsent(r.getCategory() + "|" + r.getStatus(),
                key -> tabService.codeFor(r.getCategory(), r.getStatus(), DEFAULT_IMPORT_STATUS, newTabs))));

        // files from the time when Axed was a tab
        parsed.stream().filter(r -> AnimeStatus.AXED.equals(r.getStatus())).forEach(r -> {
            r.setStatus(AnimeStatus.WATCHED);
            r.setAxed(true);
        });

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

    private List<AnimeRequest> parse(String filename, byte[] bytes) {
        if (bytes.length == 0) throw new IllegalArgumentException("The file is empty");
        try {
            if (filename.endsWith(".xlsx")) return rowsToRequests(TableFormats.readXlsx(bytes));
            String content = decode(bytes);
            if (filename.endsWith(".json")) return parseJson(content);
            if (filename.endsWith(".csv"))  return parseCsv(content);
            return parseTxt(content);
        } catch (JsonProcessingException e) {
            int line = e.getLocation() == null ? 1 : e.getLocation().getLineNr();
            throw new IllegalArgumentException("This is not a JSON list of titles (problem in line " + line + ")", e);
        } catch (IOException e) {
            throw new IllegalArgumentException("The file cannot be read. Is it damaged?", e);
        }
    }

    /** Usually UTF-8, but Excel can also write UTF-16, and old Russian programs windows-1251. */
    private static String decode(byte[] bytes) {
        boolean marked = bytes.length > 1 && (bytes[0] == (byte) 0xFF && bytes[1] == (byte) 0xFE || bytes[0] == (byte) 0xFE && bytes[1] == (byte) 0xFF);
        String content;
        try {
            content = (marked ? StandardCharsets.UTF_16 : StandardCharsets.UTF_8).newDecoder().decode(ByteBuffer.wrap(bytes)).toString();
        } catch (CharacterCodingException e) {
            content = new String(bytes, Charset.forName("windows-1251"));
        }
        return content.startsWith("\uFEFF") ? content.substring(1) : content;   // the mark at the start is not text
    }

    private String toJson(List<AnimeResponse> all) {
        try {
            return objectMapper.writerWithDefaultPrettyPrinter().writeValueAsString(all);
        } catch (Exception e) {
            throw new RuntimeException("Failed to serialise export", e);
        }
    }

    private List<AnimeRequest> parseJson(String content) throws IOException {
        List<AnimeRequest> titles = objectMapper
                .readerFor(new TypeReference<List<AnimeRequest>>() {})
                .without(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
                .readValue(content);
        return titles == null ? List.of() : titles.stream().filter(Objects::nonNull).collect(Collectors.toList());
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
              .append(csv(Boolean.TRUE.equals(a.getAdult()) ? "yes" : null)).append(',')
              .append(csv(Boolean.TRUE.equals(a.getAxed()) ? "yes" : null)).append("\r\n");
        }
        return sb.toString();
    }

    private List<AnimeRequest> parseCsv(String content) {
        String firstLine = content.lines().findFirst().orElse("");
        char separator = ',';
        // in many countries Excel writes ";" or tabs. Only a header can tell: "Steins;Gate" is one title
        for (char other : new char[]{';', '\t'}) {
            if (TableFormats.canoniseHeader(parseCsvRows(firstLine, other))) separator = other;
        }
        List<List<String>> rows = parseCsvRows(content.replace("\r\n", "\n").replace('\r', '\n'), separator);
        TableFormats.canoniseHeader(rows);
        return rowsToRequests(rows);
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
            r.setAdult(parseMark(cell(row, header, "adult")));
            r.setAxed(parseMark(cell(row, header, "axed")));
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

    /** RFC-4180 reader: handles quoted fields containing separators, quotes and newlines. */
    private static List<List<String>> parseCsvRows(String content, char separator) {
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
            } else if (c == separator) {
                row.add(field.toString());
                field.setLength(0);
            } else if (c == '\n') {
                row.add(field.toString());
                field.setLength(0);
                rows.add(row);
                row = new ArrayList<>();
            } else {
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

    private Boolean parseMark(String value) {
        String mark = blankToNull(value);
        return mark == null ? null : mark.equalsIgnoreCase("yes") || mark.equalsIgnoreCase("true");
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
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Title not found: " + id));
    }

    // ─── FAVORITES ────────────────────────────────────────────

    private static boolean isFavorite(Anime anime) { return AnimeStatus.FAVORITE.equals(anime.getStatus()); }

    /** A favorite is a second entry of the same title. For a title this finds its favorite, for a favorite its title. */
    private List<Anime> pairOf(Anime anime) {
        return entriesOf(anime.getCategory(), anime.getRussianName(), anime.getYear(), !isFavorite(anime));
    }

    /** Both entries have the same name. Remakes can share it too, and then the year tells them apart. */
    private List<Anime> entriesOf(Category category, String name, Integer year, boolean inFavorites) {
        List<Anime> sameName = animeRepository.findByCategoryAndRussianNameIgnoreCase(category, name);
        boolean remakes = sameName.stream().filter(a -> !isFavorite(a)).count() > 1;
        return sameName.stream().filter(a -> isFavorite(a) == inFavorites)
                .filter(a -> !remakes || Objects.equals(a.getYear(), year)).collect(Collectors.toList());
    }

    /** What belongs to the title rather than to one entry of it changes in both. */
    private AnimeResponse change(Anime anime, Consumer<Anime> change) {
        change.accept(anime);
        pairOf(anime).forEach(change);
        return animeMapper.toResponse(animeRepository.save(anime));
    }

    private void deleteUnusedImage(String imagePath) {
        if (imagePath == null || !imagePath.startsWith("/uploads/") || animeRepository.existsByImagePath(imagePath)) return;
        Path dir = Paths.get(uploadDir).toAbsolutePath().normalize();
        try {
            Path file = dir.resolve(imagePath.substring("/uploads/".length())).normalize();
            if (dir.equals(file.getParent())) Files.deleteIfExists(file);   // never anything outside that folder
        } catch (Exception e) {
            log.warn("Could not delete image: {} — {}", imagePath, e.getMessage());
        }
    }
}
