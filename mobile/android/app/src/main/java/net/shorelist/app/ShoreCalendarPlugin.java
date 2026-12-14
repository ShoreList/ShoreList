package net.shorelist.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.provider.CalendarContract;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Add to Calendar: opens the calendar app's own new-event screen, filled in.
 * No calendar permission; the app never reads the person's calendar.
 */
@CapacitorPlugin(name = "ShoreCalendar")
public class ShoreCalendarPlugin extends Plugin {

    @PluginMethod
    public void add(PluginCall call) {
        String title = call.getString("title");
        Double start = call.getDouble("start");
        Double end = call.getDouble("end");
        if (title == null || start == null || end == null || end <= start) {
            call.reject("A title, start and end are needed");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_INSERT)
            .setData(CalendarContract.Events.CONTENT_URI)
            .putExtra(CalendarContract.Events.TITLE, title)
            .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, start.longValue())
            .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, end.longValue())
            .putExtra(CalendarContract.Events.EVENT_TIMEZONE, "America/New_York")
            .putExtra(CalendarContract.Events.EVENT_LOCATION, call.getString("location", ""))
            .putExtra(CalendarContract.Events.DESCRIPTION, call.getString("notes", ""));
        try {
            getActivity().startActivity(intent);
            JSObject out = new JSObject();
            out.put("added", false);
            out.put("opened", true);
            call.resolve(out);
        } catch (ActivityNotFoundException e) {
            call.reject("No calendar app");
        }
    }
}
