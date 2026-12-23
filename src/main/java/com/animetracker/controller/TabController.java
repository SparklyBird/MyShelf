package com.animetracker.controller;

import com.animetracker.dto.TabDto;
import com.animetracker.dto.TabsRequest;
import com.animetracker.model.Category;
import com.animetracker.service.TabService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/tabs")
@RequiredArgsConstructor
public class TabController {

    private final TabService tabService;

    @GetMapping
    public ResponseEntity<Map<Category, List<TabDto>>> getAll() {
        return ResponseEntity.ok(tabService.allTabs());
    }

    @PutMapping
    public ResponseEntity<List<TabDto>> save(@RequestParam Category category, @RequestBody TabsRequest request) {
        return ResponseEntity.ok(tabService.save(category, request));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> rejected(IllegalArgumentException e) {
        return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
    }
}
