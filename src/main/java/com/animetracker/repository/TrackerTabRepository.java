package com.animetracker.repository;

import com.animetracker.model.Category;
import com.animetracker.model.TrackerTab;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TrackerTabRepository extends JpaRepository<TrackerTab, Long> {

    List<TrackerTab> findByCategoryOrderBySortOrder(Category category);
}
