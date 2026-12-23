package com.animetracker.repository;

import com.animetracker.model.Anime;
import com.animetracker.model.Category;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AnimeRepository extends JpaRepository<Anime, Long> {

    // Full list (used for export, dedup, bulk)
    List<Anime> findByCategoryAndStatusOrderByIdDesc(Category category, String status);

    // Paginated (used for display)
    @Query("SELECT a FROM Anime a WHERE a.category = :category AND a.status = :status " +
           "AND (:hideAdult = false OR a.adult = false) " +
           "AND (:kind IS NULL OR a.kind = :kind) ORDER BY a.id DESC")
    Page<Anime> findPage(@Param("category") Category category, @Param("status") String status,
                         @Param("hideAdult") boolean hideAdult, @Param("kind") String kind, Pageable pageable);

    boolean existsByCategoryAndRussianNameIgnoreCase(Category category, String russianName);

    boolean existsByCategoryAndRussianNameIgnoreCaseAndStatus(Category category, String russianName, String status);

    // Every section's copy of one title (main entry plus Favorites)
    List<Anime> findByCategoryAndRussianNameIgnoreCase(Category category, String russianName);

    @Query("SELECT a FROM Anime a WHERE a.category = :category AND " +
           "(:status IS NULL OR a.status = :status) AND " +
           "(LOWER(a.russianName) LIKE LOWER(CONCAT('%', :query, '%')) " +
           "OR LOWER(a.japaneseName) LIKE LOWER(CONCAT('%', :query, '%')))")
    List<Anime> search(@Param("category") Category category, @Param("query") String query,
                       @Param("status") String status);

    long countByCategoryAndStatus(Category category, String status);

    long countByCategoryAndStatusAndAdultFalse(Category category, String status);

    // Tabs that hold at least one title
    @Query("SELECT DISTINCT a.status FROM Anime a WHERE a.category = :category")
    List<String> findStatuses(@Param("category") Category category);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE Anime a SET a.status = :target WHERE a.category = :category AND a.status = :status")
    int moveTitles(@Param("category") Category category, @Param("status") String status, @Param("target") String target);
}
