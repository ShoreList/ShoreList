package net.shorelist.app.wear;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.concurrent.Executors;

/** A simple scrolling list of today on the coast. */
public class WearMainActivity extends Activity {
    private LinearLayout list;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Color.parseColor("#0E1F33"));
        list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setGravity(Gravity.CENTER_HORIZONTAL);
        int pad = (int) (24 * getResources().getDisplayMetrics().density);
        list.setPadding(pad, pad, pad, pad);
        scroll.addView(list);
        setContentView(scroll);
        add("ShoreList", 18, "#F4F1EA", true);
        add("Loading today", 13, "#D9C7A3", false);
        Handler main = new Handler(Looper.getMainLooper());
        Executors.newSingleThreadExecutor().execute(() -> {
            WearFeed f = WearFeed.load();
            main.post(() -> show(f));
        });
    }

    private void show(WearFeed f) {
        list.removeAllViews();
        if (f == null) {
            add("ShoreList", 18, "#F4F1EA", true);
            add("Couldn't reach ShoreList", 13, "#D9C7A3", false);
            return;
        }
        add(f.place, 18, "#F4F1EA", true);
        if (!f.sunset.isEmpty()) add("Sunset " + f.sunset, 13, "#9FC3B8", false);
        if (f.today.isEmpty()) add("Nothing listed today yet", 14, "#F4F1EA", false);
        for (String t : f.today) add(t, 14, "#F4F1EA", false);
    }

    private void add(String s, float sp, String color, boolean serif) {
        TextView v = new TextView(this);
        v.setText(s);
        v.setTextSize(sp);
        v.setTextColor(Color.parseColor(color));
        v.setGravity(Gravity.CENTER);
        if (serif) v.setTypeface(Typeface.SERIF);
        v.setPadding(0, 8, 0, 8);
        list.addView(v);
    }
}
