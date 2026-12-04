package net.shorelist.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/** Home screen widget: sunset and what's on today. */
public class ShoreWidgetProvider extends AppWidgetProvider {
    private static final ExecutorService IO = Executors.newSingleThreadExecutor();
    private static final int[] ROWS = { R.id.event1, R.id.event2, R.id.event3 };

    static void refreshAll(Context context) {
        AppWidgetManager m = AppWidgetManager.getInstance(context);
        int[] ids = m.getAppWidgetIds(new ComponentName(context, ShoreWidgetProvider.class));
        if (ids.length > 0) new ShoreWidgetProvider().onUpdate(context, m, ids);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        final PendingResult pending = goAsync();
        final Context app = context.getApplicationContext();
        IO.execute(() -> {
            try {
                JSONObject feed = ShoreFeed.load(app);
                for (int id : ids) manager.updateAppWidget(id, render(app, feed));
            } finally {
                if (pending != null) pending.finish();
            }
        });
    }

    private static RemoteViews render(Context c, JSONObject feed) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_today);
        Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse("shorelist://today"), c, MainActivity.class);
        v.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        for (int r : ROWS) v.setViewVisibility(r, View.GONE);
        if (feed == null) {
            v.setTextViewText(R.id.widget_title, "ShoreList");
            v.setTextViewText(R.id.widget_sunset, "");
            v.setTextViewText(R.id.event1, c.getString(R.string.widget_offline));
            v.setViewVisibility(R.id.event1, View.VISIBLE);
            return v;
        }
        JSONObject market = feed.optJSONObject("market");
        String tz = market != null ? market.optString("timeZone", "America/New_York") : "America/New_York";
        v.setTextViewText(R.id.widget_title, market != null ? market.optString("name", "ShoreList") : "ShoreList");
        JSONObject sun = feed.optJSONObject("sun");
        v.setTextViewText(R.id.widget_sunset, sun != null ? "Sunset " + ShoreFeed.time(sun.optString("sunset"), tz) : "");
        JSONObject today = feed.optJSONObject("today");
        JSONArray events = today != null ? today.optJSONArray("events") : null;
        int n = events == null ? 0 : Math.min(events.length(), ROWS.length);
        for (int i = 0; i < n; i++) {
            v.setTextViewText(ROWS[i], events.optJSONObject(i).optString("title"));
            v.setViewVisibility(ROWS[i], View.VISIBLE);
        }
        if (n == 0) {
            v.setTextViewText(R.id.event1, c.getString(R.string.widget_empty));
            v.setViewVisibility(R.id.event1, View.VISIBLE);
        }
        return v;
    }
}
