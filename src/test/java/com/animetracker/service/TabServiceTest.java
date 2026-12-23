package com.animetracker.service;

import com.animetracker.dto.TabDto;
import com.animetracker.dto.TabsRequest;
import com.animetracker.model.AnimeStatus;
import com.animetracker.model.Category;
import com.animetracker.model.TrackerTab;
import com.animetracker.repository.AnimeRepository;
import com.animetracker.repository.TrackerTabRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TabServiceTest {

    @Mock TrackerTabRepository tabRepository;
    @Mock AnimeRepository animeRepository;

    private final List<TrackerTab> rows = new ArrayList<>();
    private TabService tabs;

    @BeforeEach
    void setUp() {
        lenient().when(tabRepository.findByCategoryOrderBySortOrder(any())).thenAnswer(call -> rows.stream()
                .filter(r -> r.getCategory() == call.getArgument(0))
                .sorted(Comparator.comparing(TrackerTab::getSortOrder)).collect(Collectors.toList()));
        lenient().when(tabRepository.save(any(TrackerTab.class))).thenAnswer(call -> {
            if (!rows.contains(call.getArgument(0))) rows.add(call.getArgument(0));
            return call.getArgument(0);
        });
        lenient().doAnswer(call -> rows.remove(call.getArgument(0))).when(tabRepository).delete(any(TrackerTab.class));
        tabs = new TabService(tabRepository, animeRepository);
    }

    @Test
    void everyTrackerStartsWithItsOwnTabs() {
        assertThat(names(Category.ANIME)).containsExactly("Watching", "Will Watch", "Finished", "Favorite", "Dropped");
        assertThat(names(Category.READING)).containsExactly("Reading", "Will Read", "Finished", "Axed", "Dropped");
        assertThat(rows).isEmpty();   // nothing is stored until something changes
    }

    @Test
    void renamesRecolorsReordersAndAdds() {
        List<TabDto> wanted = tabs.tabs(Category.ANIME);
        wanted.get(0).setName("  Now  ");
        wanted.get(0).setColor("#abcdef");
        wanted.add(0, added("On hold"));

        List<TabDto> saved = tabs.save(Category.ANIME, request(wanted, Map.of()));

        assertThat(saved).extracting(TabDto::getName)
                .containsExactly("On hold", "Now", "Will Watch", "Finished", "Favorite", "Dropped");
        assertThat(saved.get(0).getCode()).isEqualTo("TAB_1");
        assertThat(saved.get(0).isBuiltIn()).isFalse();
        assertThat(saved.get(1).getCode()).isEqualTo(AnimeStatus.WATCHING);
        assertThat(saved.get(1).getColor()).isEqualTo("#ABCDEF");
        assertThat(saved.get(1).getDefaultName()).isEqualTo("Watching");
        assertThat(names(Category.SCREEN)).first().isEqualTo("Watching");   // other trackers keep theirs
    }

    @Test
    void removingATabMovesItsTitles() {
        List<TabDto> wanted = tabs.tabs(Category.ANIME);
        wanted.add(added("On hold"));
        tabs.save(Category.ANIME, request(wanted, Map.of()));

        tabs.save(Category.ANIME, request(tabs.tabs(Category.ANIME).subList(0, 5), Map.of("TAB_1", AnimeStatus.DROPPED)));

        verify(animeRepository).moveTitles(Category.ANIME, "TAB_1", AnimeStatus.DROPPED);
        assertThat(names(Category.ANIME)).doesNotContain("On hold").hasSize(5);
    }

    @Test
    void rejectsWhatWouldLoseOrConfuseTitles() {
        List<TabDto> all = tabs.tabs(Category.ANIME);
        List<TabDto> withoutDropped = all.subList(0, 4);

        rejected("Reload", withoutDropped, Map.of());
        rejected("not removed", withoutDropped, Map.of(AnimeStatus.DROPPED, AnimeStatus.WATCHED));
        rejected("Two tabs", with(all, added("finished")), Map.of());
        rejected("needs a name", with(all, added("  ")), Map.of());
        rejected("up to 30", with(all, added("x".repeat(31))), Map.of());
        rejected("color", with(all, new TabDto(null, "Red", "red;}", null, null, false)), Map.of());
        rejected("Reload", with(all, new TabDto("TAB_9", "Ghost", "#112233", null, null, false)), Map.of());
        assertThat(rows).isEmpty();
    }

    @Test
    void titlesNeverMoveToFavorites() {
        tabs.save(Category.ANIME, request(with(tabs.tabs(Category.ANIME), added("On hold")), Map.of()));

        rejected("another tab", tabs.tabs(Category.ANIME).subList(0, 5), Map.of("TAB_1", AnimeStatus.FAVORITE));
    }

    @Test
    void importsFindTabsByCodeByNameAndByOldNames() {
        List<TabDto> wanted = tabs.tabs(Category.ANIME);
        wanted.get(2).setName("Done");
        wanted.add(added("On hold"));
        tabs.save(Category.ANIME, request(wanted, Map.of()));
        List<TrackerTab> created = new ArrayList<>();

        assertThat(tabs.codeFor(Category.ANIME, "WATCHED", "x", created)).isEqualTo(AnimeStatus.WATCHED);
        assertThat(tabs.codeFor(Category.ANIME, "done", "x", created)).isEqualTo(AnimeStatus.WATCHED);
        assertThat(tabs.codeFor(Category.ANIME, "Plan to Watch", "x", created)).isEqualTo(AnimeStatus.WILL_WATCH);
        assertThat(tabs.codeFor(Category.ANIME, "ON HOLD", "x", created)).isEqualTo("TAB_1");
        assertThat(tabs.codeFor(Category.ANIME, null, "x", created)).isEqualTo("x");
        assertThat(created).isEmpty();
    }

    @Test
    void aBackupWithAddedTabsBringsThemAlong() {
        List<TrackerTab> created = new ArrayList<>();

        String code = tabs.codeFor(Category.READING, "On hold", "x", created);

        assertThat(code).isEqualTo("TAB_1");
        assertThat(created).extracting(TrackerTab::getName).containsExactly("On hold");
        assertThat(names(Category.READING)).endsWith("On hold").hasSize(6);

        tabs.discardEmpty(created);   // no title arrived in it after all

        assertThat(created).isEmpty();
        assertThat(names(Category.READING)).doesNotContain("On hold");
    }

    @Test
    void titlesInAnUnknownTabStayReachable() {
        when(animeRepository.findStatuses(Category.READING)).thenReturn(List.of(AnimeStatus.FAVORITE));

        TabDto last = tabs.tabs(Category.READING).get(5);

        assertThat(last.getName()).isEqualTo("Favorite");
        assertThat(last.isLeftover()).isTrue();
    }

    // ─── helpers ──────────────────────────────────────────

    private List<String> names(Category category) {
        return tabs.tabs(category).stream().map(TabDto::getName).collect(Collectors.toList());
    }

    private void rejected(String message, List<TabDto> wanted, Map<String, String> removed) {
        assertThatThrownBy(() -> tabs.save(Category.ANIME, request(wanted, removed)))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining(message);
    }

    private static List<TabDto> with(List<TabDto> tabs, TabDto extra) {
        List<TabDto> all = new ArrayList<>(tabs);
        all.add(extra);
        return all;
    }

    private static TabDto added(String name) {
        return new TabDto(null, name, "#A78BFA", null, null, false);
    }

    private static TabsRequest request(List<TabDto> tabs, Map<String, String> removed) {
        TabsRequest request = new TabsRequest();
        request.setTabs(tabs);
        request.setRemoved(removed);
        return request;
    }
}
