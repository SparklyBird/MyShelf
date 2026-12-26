package com.animetracker.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "anime")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Anime {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String russianName;

    @Column(length = 500)
    private String japaneseName;

    /** Code of the tab: one of {@link AnimeStatus}, or TAB_n for a tab added by the user. */
    @Column(nullable = false, length = 20)
    private String status;

    private Double rating;

    @Column(length = 500)
    private String genres;

    @Column(length = 500)
    private String imagePath;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "release_year")
    private Integer year;
    private Integer episodeCount;
    private Integer episodesWatched;

    // Existing rows get the default when ddl-auto=update adds these columns.
    // VARCHAR (not a native enum) so that new categories never need a schema change.
    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 16)
    @ColumnDefault("'ANIME'")
    @Builder.Default
    private Category category = Category.ANIME;

    @Column(nullable = false)
    @ColumnDefault("false")
    private boolean adult;

    /** Cancelled by its author or publisher, so it will never have a real ending. */
    @Column(nullable = false)
    @ColumnDefault("false")
    private boolean axed;

    /** Reading only: MANGA, MANHWA or MANHUA. */
    @Column(length = 16)
    private String kind;

    @CreationTimestamp
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;
}
