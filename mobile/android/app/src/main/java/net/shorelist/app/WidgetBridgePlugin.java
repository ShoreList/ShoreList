package net.shorelist.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Shares the chosen city and town with the home screen widget. */
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {

    private static boolean valid(String s) {
        return s != null && s.matches("^[a-z0-9-]{0,60}$");
    }

    @PluginMethod
    public void setPlace(PluginCall call) {
        String market = call.getString("market", "wilmington-nc");
        String town = call.getString("town", "");
        if (!valid(market) || market.isEmpty() || !valid(town)) {
            call.reject("Invalid place");
            return;
        }
        ShoreFeed.prefs(getContext()).edit().putString("market", market).putString("town", town).apply();
        ShoreWidgetProvider.refreshAll(getContext());
        call.resolve();
    }

    @PluginMethod
    public void takePendingAsk(PluginCall call) {
        JSObject r = new JSObject();
        r.put("question", "");
        call.resolve(r);
    }
}
