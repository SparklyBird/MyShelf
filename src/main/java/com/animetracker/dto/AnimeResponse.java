package com.animetracker.dto;

import com.animetracker.model.Category;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.List;

@Data
public class AnimeResponse {
    private Long id;
    private String russianName;
    private String japaneseName;
    private String status;
    private String statusDisplayName;
    private Double rating;
    private List<String> genres;
    private String imagePath;
    private String description;
    private Integer year;
    private Integer episodeCount;
    private Integer episodesWatched;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private Category category;
    private Boolean adult;
    private Boolean axed;
    private String kind;

    /** The same title in Favorites, or the title of a favorite. Only filled in for a single title. */
    @JsonInclude(JsonInclude.Include.NON_NULL) private Long pairId;
    @JsonInclude(JsonInclude.Include.NON_NULL) private String pairStatus;
}
