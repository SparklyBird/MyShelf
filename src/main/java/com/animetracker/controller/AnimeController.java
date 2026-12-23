package com.animetracker.controller;

import com.animetracker.dto.AnimeRequest;
import com.animetracker.dto.AnimeResponse;
import com.animetracker.model.Category;
import com.animetracker.service.AnimeService;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/anime")
@RequiredArgsConstructor
public class AnimeController {

    private static final Logger log = LoggerFactory.getLogger(AnimeController.class);

    private final AnimeService animeService;

    @GetMapping
    public ResponseEntity<Map<String, Object>> getByStatus(
            @RequestParam String status,
            @RequestParam(defaultValue = "ANIME") Category category,
            @RequestParam(defaultValue = "false") boolean hideAdult,
            @RequestParam(required = false) String kind,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        log.info("GET /api/anime?status={}&page={}&size={}", status, page, size);
        var result = animeService.getByStatusPaged(category, status, hideAdult, kind, page, size);
        return ResponseEntity.ok(result);
    }

    @GetMapping("/search")
    public ResponseEntity<List<AnimeResponse>> search(
            @RequestParam String q,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "ANIME") Category category) {
        log.info("GET /api/anime/search q={} status={}", q, status);
        return ResponseEntity.ok(animeService.searchAnime(category, q, status));
    }

    @GetMapping("/counts")
    public ResponseEntity<Map<String, Long>> getCounts(
            @RequestParam(defaultValue = "ANIME") Category category,
            @RequestParam(defaultValue = "false") boolean hideAdult) {
        return ResponseEntity.ok(animeService.getCounts(category, hideAdult));
    }

    @GetMapping("/{id}")
    public ResponseEntity<AnimeResponse> getById(@PathVariable Long id) {
        return ResponseEntity.ok(animeService.getById(id));
    }

    @PostMapping
    public ResponseEntity<AnimeResponse> create(@RequestBody AnimeRequest animeRequest) {
        log.info("POST /api/anime - {}", animeRequest.getRussianName());
        return ResponseEntity.ok(animeService.create(animeRequest));
    }

    @PostMapping("/bulk")
    public ResponseEntity<List<AnimeResponse>> bulkCreate(@RequestBody List<AnimeRequest> requests) {
        log.info("POST /api/anime/bulk - {} entries", requests.size());
        return ResponseEntity.ok(animeService.bulkCreate(requests));
    }

    @GetMapping("/export/{format}")
    public ResponseEntity<byte[]> export(@PathVariable String format,
            @RequestParam(defaultValue = "ANIME") Category category,
            @RequestParam(defaultValue = "ru") String genres) {
        String base = (category == Category.SCREEN ? "movies-series" : category.name().toLowerCase()) + "-tracker.";
        log.info("GET /api/anime/export/{}", format);

        if ("xlsx".equalsIgnoreCase(format)) {
            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType(
                            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + base + "xlsx\"")
                    .body(animeService.exportXlsx(category, genres));
        }
        String body;
        try {
            body = animeService.exportAll(format, category, genres);
        } catch (IllegalArgumentException e) {
            log.warn("Rejected export request: {}", e.getMessage());
            return ResponseEntity.badRequest().build();
        }

        String lower = format.toLowerCase();
        MediaType contentType;
        if ("json".equals(lower)) {
            contentType = MediaType.APPLICATION_JSON;
        } else if ("csv".equals(lower)) {
            contentType = MediaType.parseMediaType("text/csv; charset=UTF-8");
            body = "\uFEFF" + body;   // BOM so Excel reads the Cyrillic titles correctly
        } else {
            contentType = MediaType.parseMediaType("text/plain; charset=UTF-8");
        }

        return ResponseEntity.ok()
                .contentType(contentType)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"" + base + lower + "\"")
                .body(body.getBytes(StandardCharsets.UTF_8));
    }

    @PostMapping("/import")
    public ResponseEntity<Map<String, Object>> importFile(@RequestParam("file") MultipartFile file,
            @RequestParam(defaultValue = "ANIME") Category category)
            throws IOException {
        log.info("POST /api/anime/import - {} ({} bytes)", file.getOriginalFilename(), file.getSize());
        if (file.isEmpty()) {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.ok(animeService.importFile(file, category));
    }

    @DeleteMapping("/dedupe")
    public ResponseEntity<Map<String, Integer>> dedupe() {
        log.info("DELETE /api/anime/dedupe - removing duplicates");
        int removed = animeService.removeDuplicates();
        log.info("Removed {} duplicate entries", removed);
        return ResponseEntity.ok(Map.of("removed", removed));
    }

    @PutMapping("/{id}")
    public ResponseEntity<AnimeResponse> update(@PathVariable Long id, @RequestBody AnimeRequest animeRequest) {
        log.info("PUT /api/anime/{}", id);
        return ResponseEntity.ok(animeService.update(id, animeRequest));
    }

    @PutMapping("/{id}/adult")
    public ResponseEntity<AnimeResponse> setAdult(@PathVariable Long id, @RequestParam boolean value) {
        log.info("PUT /api/anime/{}/adult value={}", id, value);
        return ResponseEntity.ok(animeService.setAdult(id, value));
    }

    @PutMapping("/{id}/poster")
    public ResponseEntity<AnimeResponse> setPoster(@PathVariable Long id, @RequestBody Map<String, String> body) {
        String imagePath = body.get("imagePath");
        if (imagePath == null || imagePath.length() > 500 || !imagePath.matches("(https?://|/uploads/)\\S+")) {
            return ResponseEntity.badRequest().build();
        }
        log.info("PUT /api/anime/{}/poster", id);
        return ResponseEntity.ok(animeService.setPoster(id, imagePath));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        log.info("DELETE /api/anime/{}", id);
        animeService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/image")
    public ResponseEntity<AnimeResponse> uploadImage(
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file) throws IOException {
        log.info("POST /api/anime/{}/image - {}", id, file.getOriginalFilename());
        return ResponseEntity.ok(animeService.uploadImage(id, file));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> rejected(IllegalArgumentException e) {
        log.warn("Rejected: {}", e.getMessage());
        return ResponseEntity.badRequest().body(Map.of("error", String.valueOf(e.getMessage())));
    }
}
