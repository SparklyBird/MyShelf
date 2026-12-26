package com.animetracker.app;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** Tabs as the page changes them. The rules themselves are tested in TabServiceTest. */
class TabsTest extends RunningApp {

    private List<Object> list(String tracker) {
        List<Object> list = new ArrayList<>();
        get("/api/tabs").json().get(tracker).forEach(list::add);
        return list;
    }

    private Answer save(String tracker, List<?> list, Map<String, String> removed) {
        return put("/api/tabs?category=" + tracker, Map.of("tabs", list, "removed", removed));
    }

    @Test
    void everyTrackerStartsWithItsOwnTabs() {
        JsonNode all = get("/api/tabs").json();
        assertThat(all.findValuesAsText("name")).containsExactly("Watching", "Will Watch", "Finished", "Favorite", "Dropped",
                "Reading", "Will Read", "Finished", "Dropped", "Watching", "Will Watch", "Finished", "Favorite", "Dropped");
    }

    @Test
    void tabsCanBeAddedRenamedMovedAndRemoved() {
        List<Object> list = list("ANIME");
        ((com.fasterxml.jackson.databind.node.ObjectNode) list.get(0)).put("name", "Сейчас").put("color", "#ff00aa");
        list.add(0, Map.of("name", "На паузе", "color", "#A78BFA"));
        JsonNode saved = save("ANIME", list, Map.of()).json();
        assertThat(saved.findValuesAsText("name")).containsExactly("На паузе", "Сейчас", "Will Watch", "Finished", "Favorite", "Dropped");
        String added = saved.get(0).get("code").asText();

        add("Наруто", added);
        assertThat(get("/api/anime/counts").json().get(added).asInt()).isEqualTo(1);
        list = list("ANIME");
        list.remove(0);
        assertThat(save("ANIME", list, Map.of()).status()).as("a tab with titles must not vanish").isEqualTo(400);
        assertThat(save("ANIME", list, Map.of(added, "DROPPED")).status()).isEqualTo(200);
        assertThat(namesIn("ANIME", "DROPPED")).containsExactly("Наруто");
        assertThat(list("READING")).hasSize(4);
    }

    @Test
    void mistakesAreExplained() {
        List<Object> list = list("ANIME");
        for (Object wrong : List.of(Map.of("name", " ", "color", "#A78BFA"), Map.of("name", "watching", "color", "#A78BFA"), Map.of("name", "Ok", "color", "red"),
                Map.of("name", "x".repeat(31), "color", "#A78BFA"), Map.of("name", "Favorites", "color", "#A78BFA"), Map.of("color", "#A78BFA"))) {
            List<Object> changed = new ArrayList<>(list);
            changed.add(wrong);
            Answer answer = save("ANIME", changed, Map.of());
            assertThat(answer.status()).as(wrong + " → " + answer.text()).isEqualTo(400);
            assertThat(answer.error()).isNotBlank();
        }
        assertThat(put("/api/tabs?category=ANIME", "{}").status()).isEqualTo(400);
        assertThat(put("/api/tabs?category=ANIME", "{\"tabs\":[null]}").status()).isEqualTo(400);
        assertThat(put("/api/tabs", "{}").status()).isEqualTo(400);
        assertThat(list("ANIME")).isEqualTo(list);
    }

    @Test
    void titlesOfAMissingTabStayReachable() {
        add("Старый тайтл", "FAVORITE", "category", "READING");   // Reading has no such tab
        JsonNode tab = get("/api/tabs").json().get("READING").get(4);
        assertThat(tab.get("code").asText()).isEqualTo("FAVORITE");
        assertThat(tab.get("leftover").asBoolean()).isTrue();
        assertThat(get("/api/anime/export/txt?category=READING").text()).contains("Старый тайтл");
        assertThat(post("/api/anime", title("Тайтл", "AXED", "category", "READING")).status()).as("not a tab any more").isEqualTo(400);
    }
}
