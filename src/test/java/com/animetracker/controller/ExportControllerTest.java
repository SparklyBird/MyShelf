package com.animetracker.controller;

import com.animetracker.service.AnimeService;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ExportController.class)
class ExportControllerTest {

    @Autowired MockMvc mockMvc;
    @MockBean  AnimeService animeService;

    /** The app can be opened to the whole network, but the disk must stay out of reach. */
    @ParameterizedTest
    @CsvSource({"127.0.0.1,true", "0:0:0:0:0:0:0:1,true", "192.168.1.7,false", "fe80:0:0:0:0:0:0:7,false"})
    void onlyThisComputerCanUseAFolder(String caller, boolean allowed, @TempDir Path disk) throws Exception {
        String folder = disk.resolve("exports").toString().replace("\\", "\\\\");
        mockMvc.perform(post("/api/exports/folder").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"folder\":\"" + folder + "\",\"create\":true}")
                        .with(request -> { request.setRemoteAddr(caller); return request; }))
                .andExpect(allowed ? status().isOk() : status().isBadRequest())
                .andExpect(allowed ? jsonPath("$.exists").value(true) : jsonPath("$.error").value("Only the computer the app runs on can save into a folder"));
        assertThat(disk.resolve("exports").toFile().exists()).isEqualTo(allowed);
    }
}
