package com.animetracker.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** One tab of a tracker. A tracker has no rows here until its tabs are changed for the first time. */
@Entity
@Table(name = "tracker_tab")
@Data
@NoArgsConstructor
public class TrackerTab {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 16)
    private Category category;

    /** The value titles carry in their status column. */
    @Column(nullable = false, length = 20)
    private String code;

    @Column(nullable = false, length = 30)
    private String name;

    /** Like #00B4D8. */
    @Column(nullable = false, length = 7)
    private String color;

    @Column(nullable = false)
    private int sortOrder;

    public TrackerTab(Category category, String code, String name, String color, int sortOrder) {
        this.category = category;
        this.code = code;
        this.name = name;
        this.color = color;
        this.sortOrder = sortOrder;
    }
}
