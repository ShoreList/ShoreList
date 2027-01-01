/* Homepage Today strip: keep a listing only when the venue is open today. */
(function (root) {
  'use strict';

  function weekdayUTC(iso) {
    var p = String(iso || '').split('-');
    if (p.length !== 3) return -1;
    return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay();
  }

  function thanksgivingISO(year) {
    var d = new Date(Date.UTC(year, 10, 1));
    var firstThu = 1 + ((4 - d.getUTCDay() + 7) % 7);
    var day = firstThu + 21;
    return year + '-11-' + (day < 10 ? '0' : '') + day;
  }

  function holidayName(iso) {
    var md = String(iso || '').slice(5);
    if (md === '01-01') return 'new-years-day';
    if (md === '07-04') return 'independence-day';
    if (md === '12-24') return 'christmas-eve';
    if (md === '12-25') return 'christmas';
    if (iso === thanksgivingISO(+String(iso).slice(0, 4))) return 'thanksgiving';
    return '';
  }

  function minutes(hhmm) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
    return m ? (+m[1]) * 60 + (+m[2]) : null;
  }

  function findVenue(hours, venue) {
    var name = String(venue || '');
    var list = (hours && hours.venues) || [];
    for (var i = 0; i < list.length; i++) {
      var keys = list[i].match || [list[i].name];
      for (var k = 0; k < keys.length; k++) {
        if (name.indexOf(keys[k]) !== -1) return list[i];
      }
    }
    return null;
  }

  function needsVenueHours(event) {
    if (!event) return false;
    if (event.start && event.end && event.start !== event.end) return true;
    return /hours/i.test(String(event.sched || ''));
  }

  function venueStatus(hours, venue, iso, nowMin) {
    var rec = findVenue(hours, venue);
    if (!rec) return { known: false, open: false, reason: 'hours-unconfirmed' };
    var holiday = holidayName(iso);
    if (holiday && (rec.closedHolidays || []).indexOf(holiday) !== -1) {
      return { known: true, open: false, reason: 'holiday-closed', name: rec.name, holiday: holiday };
    }
    var wd = weekdayUTC(iso);
    if ((rec.closedWeekdays || []).indexOf(wd) !== -1) {
      return { known: true, open: false, reason: 'weekday-closed', name: rec.name };
    }
    var windowHours = rec.week && rec.week[String(wd)];
    if (!windowHours) return { known: true, open: false, reason: 'weekday-closed', name: rec.name };
    var close = minutes(windowHours[1]);
    if (typeof nowMin === 'number' && close != null && nowMin >= close) {
      return { known: true, open: false, reason: 'closed-for-today', name: rec.name };
    }
    return { known: true, open: true, reason: 'open', name: rec.name, hours: windowHours };
  }

  function eventOpenToday(event, hours, iso, nowMin) {
    if (!event || !event.title || !event.start) return false;
    if (!(event.start <= iso && (event.end || event.start) >= iso)) return false;
    var status = venueStatus(hours, event.venue, iso, nowMin);
    if (status.known && !status.open) return false;
    if (needsVenueHours(event) && !status.open) return false;
    return true;
  }

  function openToday(events, hours, iso, nowMin) {
    return (events || []).filter(function (event) {
      return eventOpenToday(event, hours, iso, nowMin);
    });
  }

  var api = {
    holidayName: holidayName,
    venueStatus: venueStatus,
    needsVenueHours: needsVenueHours,
    eventOpenToday: eventOpenToday,
    openToday: openToday
  };
  root.ShoreToday = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : global);
