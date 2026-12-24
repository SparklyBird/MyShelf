package com.animetracker.controller;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/tenrai")
public class TenraiController {

    private static final Logger log = LoggerFactory.getLogger(TenraiController.class);

    private final RestTemplate restTemplate = OutsideClient.create();

    @Value("${app.sources.tenrai}")           private String tenrai;
    @Value("${app.sources.shikimori}")        private String[] shikimori;   // the next one is asked if one does not answer
    @Value("${app.sources.anilist}")          private String anilist;
    @Value("${app.sources.google-translate}") private String googleTranslate;

    // Executes an external query against the Shikimori anime database and enforces a custom User-Agent header required by the remote service.
    @GetMapping("/shikimori")
    public ResponseEntity<String> shikimoriSearch(@RequestParam String q) {
        log.info("Shikimori search: {}", q);
        org.springframework.http.HttpHeaders headers = new org.springframework.http.HttpHeaders();
        headers.set("User-Agent", "AnimeTracker/1.0");
        org.springframework.http.HttpEntity<Void> entity = new org.springframework.http.HttpEntity<>(headers);
        for (String address : shikimori) {
            try {
                var response = restTemplate.exchange(address + "/animes?search={q}&limit=10&order=popularity",
                        org.springframework.http.HttpMethod.GET, entity, String.class, q);
                return ResponseEntity.ok(response.getBody());
            } catch (Exception e) {
                log.error("Shikimori search error: {}", e.getMessage());
            }
        }
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body("{\"error\":\"Shikimori API is temporarily unavailable.\"}");
    }

    // Queries the Tenrai endpoint for anime titles matching the search parameter
    @GetMapping("/search")
    public ResponseEntity<String> search(@RequestParam String q) {
        log.info("Tenrai search: {}", q);
        try {
            return ResponseEntity.ok(restTemplate.getForObject(tenrai + "/anime?q={q}&limit=8&sfw=true", String.class, q));
        } catch (Exception e) {
            log.error("Tenrai search error: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body("{\"error\":\"Tenrai API is temporarily unavailable.\"}");
        }
    }

    // Fetches comprehensive metadata for a specific anime identifier
    @GetMapping("/details/{id}")
    public ResponseEntity<String> details(@PathVariable int id) {
        log.info("Tenrai details: {}", id);
        try {
            return ResponseEntity.ok(restTemplate.getForObject(tenrai + "/anime/{id}", String.class, id));
        } catch (Exception e) {
            log.error("Tenrai details error: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body("{\"error\":\"Tenrai API is temporarily unavailable.\"}");
        }
    }

    // Lists every poster MyAnimeList has for an anime or manga
    @GetMapping("/pictures/{type}/{id}")
    public ResponseEntity<String> pictures(@PathVariable String type, @PathVariable int id) {
        String kind = "manga".equals(type) ? "manga" : "anime";
        try {
            return ResponseEntity.ok(restTemplate.getForObject(tenrai + "/{type}/{id}/pictures", String.class, kind, id));
        } catch (Exception e) {
            log.error("Tenrai pictures error: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body("{\"error\":\"Tenrai API is temporarily unavailable.\"}");
        }
    }

    // Interfaces with the free Google Translate endpoint to convert text strings
    @GetMapping("/translate")
    public ResponseEntity<Map<String, Object>> translate(
            @RequestParam String q,
            @RequestParam(defaultValue = "en") String sl,
            @RequestParam(defaultValue = "ru") String tl) {
        String translated = translateText(q, sl, tl);
        return ResponseEntity.ok(Map.of("responseData", Map.of("translatedText", translated)));
    }

    // Queries the AniList GraphQL API as a reliable fallback for search indexing
    @GetMapping("/anilist/search")
    public ResponseEntity<String> anilistSearch(@RequestParam String q) {
        log.info("AniList search: {}", q);
        String query = "query ($search: String) { Page(perPage: 8) { media(search: $search, type: ANIME, sort: POPULARITY_DESC) { " +
                "id idMal title { english romaji native } synonyms countryOfOrigin coverImage { large extraLarge } description episodes averageScore seasonYear genres } } }";
        Map<String, Object> variables = Map.of("search", q);
        Map<String, Object> requestBody = Map.of("query", query, "variables", variables);

        try {
            org.springframework.http.HttpHeaders headers = new org.springframework.http.HttpHeaders();
            headers.setContentType(org.springframework.http.MediaType.APPLICATION_JSON);
            org.springframework.http.HttpEntity<Map<String, Object>> entity =
                    new org.springframework.http.HttpEntity<>(requestBody, headers);
            var response = restTemplate.postForObject(anilist, entity, String.class);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            log.error("AniList search error: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body("{\"error\":\"AniList API is temporarily unavailable.\"}");
        }
    }

    // Fetches detailed media nodes via the AniList GraphQL API using a unique identifier
    @GetMapping("/anilist/details/{id}")
    public ResponseEntity<String> anilistDetails(@PathVariable int id) {
        log.info("AniList details: {}", id);
        String query = "query ($id: Int) { Media(id: $id, type: ANIME) { " +
                "id idMal title { english romaji native } synonyms countryOfOrigin coverImage { large extraLarge } description episodes averageScore seasonYear genres } }";
        Map<String, Object> variables = Map.of("id", id);
        Map<String, Object> requestBody = Map.of("query", query, "variables", variables);

        try {
            org.springframework.http.HttpHeaders headers = new org.springframework.http.HttpHeaders();
            headers.setContentType(org.springframework.http.MediaType.APPLICATION_JSON);
            org.springframework.http.HttpEntity<Map<String, Object>> entity =
                    new org.springframework.http.HttpEntity<>(requestBody, headers);
            var response = restTemplate.postForObject(anilist, entity, String.class);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            log.error("AniList details error: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body("{\"error\":\"AniList API is temporarily unavailable.\"}");
        }
    }

    // Helper method to parse and translate raw string arrays returned by the translation API
    private String translateText(String text, String sl, String tl) {
        if (text == null || text.isBlank()) return "";
        try {
            Object[] raw = restTemplate.getForObject(googleTranslate + "/single?client=gtx&sl={sl}&tl={tl}&dt=t&q={q}",
                    Object[].class, sl, tl, text);
            if (raw != null && raw[0] instanceof List) {
                @SuppressWarnings("unchecked")
                List<Object> parts = (List<Object>) raw[0];
                StringBuilder sb = new StringBuilder();
                for (Object part : parts) {
                    if (part instanceof List) {
                        Object t = ((List<?>) part).get(0);
                        if (t != null) sb.append(t);
                    }
                }
                return sb.toString().trim();
            }
        } catch (Exception e) {
            log.warn("translateText failed: {}", e.getMessage());
        }
        return text;
    }
}
