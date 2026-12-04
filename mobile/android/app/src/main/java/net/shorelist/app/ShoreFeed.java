package net.shorelist.app;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import org.json.JSONObject;

/** Fetches the ShoreList day feed, keeping the last good copy for offline use. */
final class ShoreFeed {
    static final String BASE = "https://shorelist.net/.netlify/functions/app-today";

    private ShoreFeed() {}

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("shorelist", Context.MODE_PRIVATE);
    }

    static JSONObject load(Context c) {
        SharedPreferences p = prefs(c);
        try {
            String market = p.getString("market", "wilmington-nc");
            String town = p.getString("town", "");
            String q = "?market=" + URLEncoder.encode(market, "UTF-8") + (town.isEmpty() ? "" : "&town=" + URLEncoder.encode(town, "UTF-8"));
            HttpURLConnection conn = (HttpURLConnection) new URL(BASE + q).openConnection();
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(10000);
            conn.setRequestProperty("Accept", "application/json");
            if (conn.getResponseCode() != 200) throw new IllegalStateException("HTTP " + conn.getResponseCode());
            try (InputStream in = conn.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                String body = out.toString(StandardCharsets.UTF_8.name());
                JSONObject feed = new JSONObject(body);
                p.edit().putString("feed", body).apply();
                return feed;
            }
        } catch (Exception e) {
            try {
                String cached = p.getString("feed", null);
                return cached == null ? null : new JSONObject(cached);
            } catch (Exception ignored) {
                return null;
            }
        }
    }

    static String time(String iso, String tz) {
        try {
            return DateTimeFormatter.ofPattern("h:mm a", Locale.US).withZone(ZoneId.of(tz)).format(Instant.parse(iso));
        } catch (Exception e) {
            return "";
        }
    }
}
