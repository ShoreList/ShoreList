package net.shorelist.app.wear;

import androidx.annotation.NonNull;
import androidx.concurrent.futures.CallbackToFutureAdapter;
import androidx.wear.protolayout.ActionBuilders;
import androidx.wear.protolayout.ColorBuilders;
import androidx.wear.protolayout.DimensionBuilders;
import androidx.wear.protolayout.LayoutElementBuilders;
import androidx.wear.protolayout.ModifiersBuilders;
import androidx.wear.protolayout.ResourceBuilders;
import androidx.wear.protolayout.TimelineBuilders;
import androidx.wear.tiles.RequestBuilders;
import androidx.wear.tiles.TileBuilders;
import androidx.wear.tiles.TileService;
import com.google.common.util.concurrent.ListenableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** The ShoreList Tile: sunset and the first things on today. */
public class ShoreTileService extends TileService {
    private static final String RESOURCES_VERSION = "1";
    private static final int SAIL = 0xFFF4F1EA;
    private static final int MUTED = 0xFFB9BCC0; // muted text on navy
    private static final int AQUA = 0xFF85CED1;
    private final ExecutorService io = Executors.newSingleThreadExecutor();

    @NonNull
    @Override
    protected ListenableFuture<TileBuilders.Tile> onTileRequest(@NonNull RequestBuilders.TileRequest request) {
        return CallbackToFutureAdapter.getFuture(completer -> {
            io.execute(() -> completer.set(tile(WearFeed.load())));
            return "shorelist-tile";
        });
    }

    @NonNull
    @Override
    protected ListenableFuture<ResourceBuilders.Resources> onTileResourcesRequest(@NonNull RequestBuilders.ResourcesRequest request) {
        return CallbackToFutureAdapter.getFuture(completer -> {
            completer.set(new ResourceBuilders.Resources.Builder().setVersion(RESOURCES_VERSION).build());
            return "shorelist-tile-resources";
        });
    }

    @Override
    public void onDestroy() {
        io.shutdown();
        super.onDestroy();
    }

    private static LayoutElementBuilders.Text text(String s, float sp, int color, int lines) {
        return new LayoutElementBuilders.Text.Builder()
                .setText(s)
                .setMaxLines(lines)
                .setFontStyle(new LayoutElementBuilders.FontStyle.Builder()
                        .setSize(DimensionBuilders.sp(sp))
                        .setColor(ColorBuilders.argb(color))
                        .build())
                .build();
    }

    private TileBuilders.Tile tile(WearFeed f) {
        LayoutElementBuilders.Column.Builder col = new LayoutElementBuilders.Column.Builder()
                .setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER);
        if (f == null) {
            col.addContent(text("ShoreList", 16, SAIL, 1));
            col.addContent(text("Open on Wi-Fi to load today", 12, MUTED, 2));
        } else {
            col.addContent(text("TODAY", 11, MUTED, 1));
            if (f.today.isEmpty()) col.addContent(text("Nothing listed yet", 14, SAIL, 2));
            for (int i = 0; i < Math.min(2, f.today.size()); i++) col.addContent(text(f.today.get(i), 14, SAIL, 2));
            if (!f.sunset.isEmpty()) col.addContent(text("Sunset " + f.sunset, 12, AQUA, 1));
        }
        ModifiersBuilders.Clickable open = new ModifiersBuilders.Clickable.Builder()
                .setId("open")
                .setOnClick(new ActionBuilders.LaunchAction.Builder()
                        .setAndroidActivity(new ActionBuilders.AndroidActivity.Builder()
                                .setPackageName(getPackageName())
                                .setClassName(WearMainActivity.class.getName())
                                .build())
                        .build())
                .build();
        LayoutElementBuilders.Box root = new LayoutElementBuilders.Box.Builder()
                .setWidth(DimensionBuilders.expand())
                .setHeight(DimensionBuilders.expand())
                .setModifiers(new ModifiersBuilders.Modifiers.Builder().setClickable(open).build())
                .addContent(col.build())
                .build();
        return new TileBuilders.Tile.Builder()
                .setResourcesVersion(RESOURCES_VERSION)
                .setFreshnessIntervalMillis(60L * 60L * 1000L)
                .setTileTimeline(TimelineBuilders.Timeline.fromLayoutElement(root))
                .build();
    }
}
