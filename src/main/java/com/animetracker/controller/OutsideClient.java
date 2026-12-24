package com.animetracker.controller;

import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.DefaultUriBuilderFactory;

/** Settings for every request to another service. */
final class OutsideClient {

    private OutsideClient() {}

    /** Gives up on a service that does not answer, and sends a search the way it was typed ("18+" would arrive as "18 "). */
    static RestTemplate create() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5_000);
        factory.setReadTimeout(15_000);
        RestTemplate client = new RestTemplate(factory);
        client.setUriTemplateHandler(new DefaultUriBuilderFactory());
        return client;
    }
}
