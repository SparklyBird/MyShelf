package com.animetracker.dto;

import com.animetracker.model.Category;
import lombok.Data;

import java.util.List;

@Data
public class AnimeRequest {
    private String russianName;
    private String japaneseName;
    private String status;
    private Double rating;
    private List<String> genres;
    private String description;
    private Integer year;
    private Integer episodeCount;
    private Integer episodesWatched;
    private String imagePath;
    private Category category;
    private Boolean adult;
    private Boolean axed;
    private String kind;
}
