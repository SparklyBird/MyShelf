package com.animetracker.repository;

import com.animetracker.model.Anime;
import com.animetracker.model.Category;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AnimeRepository extends JpaRepository<Anime, Long> {

    List<Anime> findByCategoryAndStatusOrderByIdDesc(Category category, String status);

    List<Anime> findByCategory(Category category);

    // Every section's copy of one title (main entry plus Favorites)
    List<Anime> findByCategoryAndRussianNameIgnoreCase(Category category, String russianName);

    boolean existsByImagePath(String imagePath);

    // LOCATE instead of LIKE: there "%" and "_" would stand for any text.
    // The query comes with plain apostrophes, while names from the web often have curly ones.
    @Query("SELECT a FROM Anime a WHERE a.category = :category AND " +
           "(:status IS NULL OR a.status = :status) AND " +
           "(LOCATE(LOWER(:query), REPLACE(LOWER(a.russianName), '’', '''')) > 0 " +
           "OR LOCATE(LOWER(:query), REPLACE(LOWER(a.japaneseName), '’', '''')) > 0)")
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
