package com.animetracker.controller;

import com.animetracker.model.Category;
import com.animetracker.service.AnimeService;
import com.animetracker.service.ExportFolder;
import com.animetracker.service.FolderDialog;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.nio.file.Path;
import java.util.Map;

/**
 * Saves exports into a folder of this computer. A page can only offer a file for download,
 * but the app runs on the same computer and can write to any folder.
 */
@RestController
@RequestMapping("/api/exports")
@RequiredArgsConstructor
public class ExportController {

    private static final Logger log = LoggerFactory.getLogger(ExportController.class);

    private final AnimeService animeService;
    private final FolderDialog folderDialog;

    record FolderRequest(String folder, boolean create) {}

    record SaveRequest(String folder, String format, Category category, String genres) {}

    /** Answers with the folder's full name, and whether it is there. */
    @PostMapping("/folder")
    public Map<String, Object> checkFolder(@RequestBody FolderRequest request) {
        Path folder = ExportFolder.parse(request.folder());
        return Map.of("folder", folder.toString(), "exists", ExportFolder.prepare(folder, request.create()));
    }

    /** Opens Explorer and answers when its window is closed. The folder is empty if none was chosen. */
    @PostMapping("/browse")
    public Map<String, String> browse(@RequestBody FolderRequest request) {
        return Map.of("folder", folderDialog.choose(request.folder()));
    }

    @PostMapping
    public Map<String, String> save(@RequestBody SaveRequest request) {
        ExportFile export = ExportFile.of(animeService, request.format(), request.category(), request.genres());
        Path file = ExportFolder.save(ExportFolder.parse(request.folder()), export.name(), export.content());
        log.info("Saved {}", file);
        return Map.of("file", file.toString());
    }

    /** With server.address=0.0.0.0 others can open the app too, but not write to the disk of this computer. */
    @ModelAttribute
    void onlyFromThisComputer(HttpServletRequest request) throws UnknownHostException {
        if (!InetAddress.getByName(request.getRemoteAddr()).isLoopbackAddress()) {
            throw new IllegalArgumentException("Only the computer the app runs on can save into a folder");
        }
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> rejected(IllegalArgumentException e) {
        log.warn("Rejected: {}", e.getMessage());
        return ResponseEntity.badRequest().body(Map.of("error", String.valueOf(e.getMessage())));
    }
}
