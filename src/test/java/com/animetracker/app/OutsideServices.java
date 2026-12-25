package com.animetracker.app;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

/** Stands in for MyAnimeList, Shikimori, AniList, MangaDex, MangaBaka, TMDB, and Google Translate, so no test needs the internet. */
final class OutsideServices {

    record Request(String method, String path, String rawQuery, String userAgent, String authorization, String body) {
        /** Every value of one query parameter, decoded the way the real service does it. */
        List<String> parameter(String name) {
            return rawQuery == null ? List.of() : java.util.Arrays.stream(rawQuery.split("&")).map(part -> part.split("=", 2))
                    .filter(part -> decode(part[0]).equals(name)).map(part -> part.length > 1 ? decode(part[1]) : "").toList();
        }
        private static String decode(String value) { return URLDecoder.decode(value, StandardCharsets.UTF_8); }
    }

    final List<Request> requests = new CopyOnWriteArrayList<>();
    private final HttpServer server;
    private volatile int status;
    private volatile String type;
    private volatile byte[] body;

    OutsideServices() {
        try { server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0); }
        catch (IOException e) { throw new UncheckedIOException(e); }
        server.createContext("/", this::answer);
        server.start();
        reset();
    }

    String address(String service) { return "http://localhost:" + server.getAddress().getPort() + "/" + service; }

    void reset() {
        requests.clear();
        answers(200, "application/json", "{}");
    }

    void answers(int status, String type, String body) { answers(status, type, body.getBytes(StandardCharsets.UTF_8)); }

    void answers(int status, String type, byte[] body) {
        this.status = status;
        this.type = type;
        this.body = body;
    }

    Request last() { return requests.get(requests.size() - 1); }

    private void answer(HttpExchange exchange) throws IOException {
        requests.add(new Request(exchange.getRequestMethod(), exchange.getRequestURI().getPath(), exchange.getRequestURI().getRawQuery(),
                exchange.getRequestHeaders().getFirst("User-Agent"), exchange.getRequestHeaders().getFirst("Authorization"),
                new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8)));
        exchange.getResponseHeaders().set("Content-Type", type);
        boolean moved = exchange.getRequestURI().getPath().startsWith("/moved/");   // an address nobody uses any more
        exchange.sendResponseHeaders(moved ? 404 : status, body.length == 0 ? -1 : body.length);
        exchange.getResponseBody().write(body);
        exchange.close();
    }
}
