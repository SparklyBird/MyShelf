package com.animetracker.controller;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.util.Map;
import java.util.regex.Pattern;

/** Metadata search for manga, manhwa and manhua. Adult titles are included on purpose. */
@RestController
@RequestMapping("/api/reading")
public class ReadingController {

    private static final Logger log = LoggerFactory.getLogger(ReadingController.class);

    private static final Pattern MANGA_ID = Pattern.compile("[0-9a-fA-F-]{36}");
    private static final Pattern COVER_FILE =
            Pattern.compile("[\\w-]+\\.(jpg|jpeg|png|gif|webp)(\\.(256|512)\\.jpg)?", Pattern.CASE_INSENSITIVE);

    private final RestTemplate restTemplate = OutsideClient.create();

    @Value("${app.sources.anilist}")         private String anilist;
    @Value("${app.sources.mangadex}")        private String mangadex;
    @Value("${app.sources.mangadex-covers}") private String mangadexCovers;

    @GetMapping("/mangadex")
    public ResponseEntity<String> mangadex(@RequestParam String q) {
        URI uri = UriComponentsBuilder.fromHttpUrl(mangadex + "/manga")
                .queryParam("title", "{q}").queryParam("limit", 8)
                .queryParam("includes[]", "cover_art")
                .queryParam("contentRating[]", "safe", "suggestive", "erotica", "pornographic")
                .encode().buildAndExpand(q).toUri();
        return get("MangaDex", uri);
    }

    /** Every cover MangaDex has for one title, volume by volume. */
    @GetMapping("/covers/{mangaId}")
    public ResponseEntity<String> covers(@PathVariable String mangaId) {
        if (!MANGA_ID.matcher(mangaId).matches()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
        }
        return get("MangaDex", UriComponentsBuilder.fromHttpUrl(mangadex + "/cover")
                .queryParam("manga[]", "{id}").queryParam("limit", 100).queryParam("order[volume]", "asc")
                .encode().buildAndExpand(mangaId).toUri());
    }

    @GetMapping("/anilist")
    public ResponseEntity<String> anilist(@RequestParam String q) {
        String query = "query ($search: String) { Page(perPage: 8) { media(search: $search, type: MANGA) { "
                + "id idMal title { english romaji native } synonyms coverImage { large extraLarge } description status chapters "
                + "startDate { year } genres countryOfOrigin isAdult } } }";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        try {
            return ResponseEntity.ok(restTemplate.postForObject(anilist,
                    new HttpEntity<>(Map.of("query", query, "variables", Map.of("search", q)), headers),
                    String.class));
        } catch (Exception e) {
            return unavailable("AniList", e);
        }
    }

    /**
     * MangaDex answers 403 to covers embedded in other sites and asks apps to pass them through
     * their own server. The host is fixed and both parts are checked, so nothing else can be fetched.
     */
    @GetMapping("/cover/{mangaId}/{file}")
    public ResponseEntity<byte[]> cover(@PathVariable String mangaId, @PathVariable String file) {
        if (!MANGA_ID.matcher(mangaId).matches() || !COVER_FILE.matcher(file).matches()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
        }
        HttpHeaders headers = new HttpHeaders();
        headers.set("User-Agent", "AnimeTracker/1.0");
        try {
            ResponseEntity<byte[]> image = restTemplate.exchange(
                    URI.create(mangadexCovers + "/" + mangaId + "/" + file),
                    HttpMethod.GET, new HttpEntity<>(headers), byte[].class);
            MediaType type = image.getHeaders().getContentType();
            if (type == null || !"image".equals(type.getType())) {
                log.warn("MangaDex cover {} came back as {}", file, type);
                return ResponseEntity.status(HttpStatus.BAD_GATEWAY).build();
            }
            return ResponseEntity.ok().contentType(type)
                    .header("Cache-Control", "public, max-age=2592000")
                    .body(image.getBody());
        } catch (Exception e) {
            log.warn("MangaDex cover {} failed: {}", file, e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY).build();
        }
    }

    private ResponseEntity<String> get(String source, URI uri) {
        HttpHeaders headers = new HttpHeaders();
        headers.set("User-Agent", "AnimeTracker/1.0");
        try {
            return ResponseEntity.ok(restTemplate
                    .exchange(uri, HttpMethod.GET, new HttpEntity<>(headers), String.class).getBody());
        } catch (Exception e) {
            return unavailable(source, e);
        }
    }

    private ResponseEntity<String> unavailable(String source, Exception e) {
        log.error("{} search error: {}", source, e.getMessage());
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body("{\"error\":\"" + source + " is temporarily unavailable.\"}");
    }
}
