package net.shorelist.app.wear;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** Reads the ShoreList day feed on the watch. */
final class WearFeed {
    static final String URL_TODAY = "https://shorelist.net/.netlify/functions/app-today?market=wilmington-nc";

    final String place;
    final String sunset;
    final List<String> today = new ArrayList<>();

    private WearFeed(String place, String sunset) {
        this.place = place;
        this.sunset = sunset;
    }

    /** Returns null when the feed can't be reached. */
    static WearFeed load() {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(URL_TODAY).openConnection();
            c.setConnectTimeout(10000);
            c.setReadTimeout(10000);
            c.setRequestProperty("Accept", "application/json");
            if (c.getResponseCode() != 200) return null;
            String body;
            try (InputStream in = c.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                body = out.toString(StandardCharsets.UTF_8.name());
            }
            JSONObject f = new JSONObject(body);
            JSONObject market = f.optJSONObject("market");
            String tz = market != null ? market.optString("timeZone", "America/New_York") : "America/New_York";
            JSONObject sun = f.optJSONObject("sun");
            String sunset = "";
            if (sun != null) {
                sunset = DateTimeFormatter.ofPattern("h:mm a", Locale.US).withZone(ZoneId.of(tz)).format(Instant.parse(sun.optString("sunset")));
            }
            WearFeed w = new WearFeed(market != null ? market.optString("name", "ShoreList") : "ShoreList", sunset);
            JSONObject today = f.optJSONObject("today");
            JSONArray events = today != null ? today.optJSONArray("events") : null;
            for (int i = 0; events != null && i < events.length(); i++) w.today.add(events.optJSONObject(i).optString("title"));
            return w;
        } catch (Exception e) {
            return null;
        }
    }
}
