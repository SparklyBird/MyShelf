package com.animetracker.controller;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

/** Movie and series metadata from TMDB, in any language the page offers. */
@RestController
@RequestMapping("/api/screen")
public class ScreenController {

    private static final Logger log = LoggerFactory.getLogger(ScreenController.class);
    private static final String TMDB = "https://api.themoviedb.org/3";

    private final RestTemplate restTemplate = new RestTemplate();

    /** Either the short "API Key" or the long "API Read Access Token" works. */
    @Value("${tmdb.api.key:}")
    private String apiKey;

    @GetMapping("/search")
    public ResponseEntity<String> search(@RequestParam String q, @RequestParam(defaultValue = "ru") String lang) {
        return get(UriComponentsBuilder.fromHttpUrl(TMDB + "/search/multi")
                .queryParam("query", "{q}").queryParam("include_adult", false)
                .queryParam("language", language(lang)), q);
    }

    @GetMapping("/details/{type}/{id}")
    public ResponseEntity<String> details(@PathVariable String type, @PathVariable int id,
                                          @RequestParam(defaultValue = "ru") String lang) {
        String path = "tv".equals(type) ? "/tv/" : "/movie/";
        return get(UriComponentsBuilder.fromHttpUrl(TMDB + path + id).queryParam("language", language(lang)));
    }

    private static String language(String lang) {
        switch (lang) {
            case "en": return "en-US";
            case "zh": return "zh-CN";
            case "ja": return "ja-JP";
            case "ko": return "ko-KR";
            default:   return "ru-RU";
        }
    }

    /** Posters in the given languages (comma-separated codes) and without text. */
    @GetMapping("/images/{type}/{id}")
    public ResponseEntity<String> images(@PathVariable String type, @PathVariable int id,
                                         @RequestParam(defaultValue = "ru,en") String langs) {
        String path = "tv".equals(type) ? "/tv/" : "/movie/";
        String known = langs.matches("[a-z]{2}(,[a-z]{2}){0,4}") ? langs : "en";
        // "language" must stay out here: TMDB would use it to filter the posters
        return get(UriComponentsBuilder.fromHttpUrl(TMDB + path + id + "/images")
                .queryParam("include_image_language", known + ",null"));
    }

    private ResponseEntity<String> get(UriComponentsBuilder url, Object... values) {
        if (apiKey == null || apiKey.isBlank()) {
            return error("TMDB key is not set (tmdb.api.key)");
        }
        String key = apiKey.trim();
        HttpHeaders headers = new HttpHeaders();
        if (key.length() > 40) headers.set("Authorization", "Bearer " + key);
        else url.queryParam("api_key", key);
        try {
            return ResponseEntity.ok(restTemplate.exchange(url.encode().buildAndExpand(values).toUri(),
                    HttpMethod.GET, new HttpEntity<>(headers), String.class).getBody());
        } catch (Exception e) {
            // the exception text can contain the request URL, and with it the key
            log.error("TMDB request failed: {}", e.getClass().getSimpleName());
            return error("TMDB request failed. Check the key and connection");
        }
    }

    private ResponseEntity<String> error(String message) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body("{\"error\":\"" + message + "\"}");
    }
}
