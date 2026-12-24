package com.animetracker.config;

import org.apache.catalina.connector.Connector;
import org.springframework.boot.web.embedded.tomcat.TomcatServletWebServerFactory;
import org.springframework.boot.web.server.WebServerFactoryCustomizer;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;

/**
 * "localhost" is 127.0.0.1 and ::1. Browsers on Windows try ::1 first and lose 0.3 seconds on every
 * new connection if nobody answers there. So when the app is limited to this computer, it answers on both.
 */
@Component
public class BothLocalAddresses implements WebServerFactoryCustomizer<TomcatServletWebServerFactory> {

    private static final String SECOND = "::1";

    @Override
    public void customize(TomcatServletWebServerFactory server) {
        InetAddress first = server.getAddress();
        if (first == null || !first.isLoopbackAddress() || server.getPort() <= 0 || !free(server.getPort())) return;
        Connector connector = new Connector(TomcatServletWebServerFactory.DEFAULT_PROTOCOL);
        connector.setPort(server.getPort());
        connector.setProperty("address", SECOND);
        server.addAdditionalTomcatConnectors(connector);
    }

    /** False on a computer without IPv6. Then 127.0.0.1 alone is enough. */
    private static boolean free(int port) {
        try (ServerSocket ignored = new ServerSocket(port, 1, InetAddress.getByName(SECOND))) {
            return true;
        } catch (IOException e) {
            return false;
        }
    }
}
