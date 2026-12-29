(function (global) {
  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function toMinutes(hhmm) {
    var parts = hhmm.split(":");
    return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
  }

  function zonedYmd(date, timeZone) {
    var fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    });
    return fmt.format(date);
  }

  function weekdayIndex(date, timeZone) {
    var weekday = new Intl.DateTimeFormat("en-US", {
      timeZone: timeZone,
      weekday: "short"
    }).format(date);
    return { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[weekday];
  }

  // "GMT+1" / "GMT+01:00" → "+01:00" (senza questo Date diventa Invalid)
  function normalizeOffset(raw) {
    var s = String(raw || "+01:00")
      .replace(/^GMT/i, "")
      .replace(/^UTC/i, "");
    if (s === "Z" || s === "" || s === "+0" || s === "-0") return "+00:00";
    var match = s.match(/^([+-])(\d{1,2})(?::?(\d{2}))?$/);
    if (!match) return "+01:00";
    return match[1] + pad(parseInt(match[2], 10)) + ":" + (match[3] || "00");
  }

  function slotDate(ymd, minute, timeZone) {
    var probe = new Date(ymd + "T12:00:00Z");
    var desired =
      ymd + "T" + pad(Math.floor(minute / 60)) + ":" + pad(minute % 60) + ":00";
    var offsetFmt = new Intl.DateTimeFormat("en-US", {
      timeZone: timeZone,
      timeZoneName: "shortOffset",
      hour: "2-digit"
    });
    var tzName = offsetFmt
      .formatToParts(probe)
      .find(function (p) { return p.type === "timeZoneName"; });
    var offset = normalizeOffset(tzName && tzName.value);
    return new Date(desired + offset);
  }

  /** Eccezioni per data locale; negli altri giorni valgono gli orari settimanali. */
  function windowsForDate(ymd, weekday, hours) {
    if (ymd === "2026-12-08" || ymd === "2026-12-29") return [{ open: "18:30", close: "23:00" }];
    if (ymd === "2026-12-09") return [];
    if (ymd === "2026-12-20") return [{ open: "12:30", close: "23:00" }];
    if (ymd === "2026-12-24") return [{ open: "13:00", close: "17:00" }];
    return hours[weekday] || [];
  }

  function buildSlots(settings, daysAhead) {
    var timeZone = settings.timezone || "Europe/Rome";
    var slotMinutes = settings.slot_minutes || 15;
    var lead = settings.lead_minutes || 20;
    var hours = settings.weekday_hours || {};
    var now = new Date();
    var minTime = new Date(now.getTime() + lead * 60 * 1000);
    var slots = [];
    var day;

    for (day = 0; day < (daysAhead || 3); day += 1) {
      var cursor = new Date(now.getTime() + day * 24 * 60 * 60 * 1000);
      var ymd = zonedYmd(cursor, timeZone);
      var weekday = String(weekdayIndex(cursor, timeZone));
      var windows = windowsForDate(ymd, weekday, hours);
      windows.forEach(function (windowHours) {
        var start = toMinutes(windowHours.open);
        var end = toMinutes(windowHours.close);
        var minute;
        // close inclusivo: con close "23:00" l'ultimo slot è 23:00
        for (minute = start; minute <= end; minute += slotMinutes) {
          var asDate = slotDate(ymd, minute, timeZone);
          if (!isNaN(asDate.getTime()) && asDate >= minTime) {
            slots.push({
              iso: asDate.toISOString(),
              label: ymd + " " + pad(Math.floor(minute / 60)) + ":" + pad(minute % 60)
            });
          }
        }
      });
    }

    return slots;
  }

  /** Mar/sab chiusi salvo eccezioni per data locale. */
  function isClosedOrderingDay(date, timeZone) {
    var tz = timeZone || "Europe/Rome";
    var when = date || new Date();
    var ymd = zonedYmd(when, tz);
    if (ymd === "2026-12-08" || ymd === "2026-12-29") return false;
    if (ymd === "2026-12-09") return true;
    var day = weekdayIndex(when, tz);
    return day === 2 || day === 6;
  }

  function zonedMinutes(date, timeZone) {
    var parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }).formatToParts(date);
    var map = {};
    parts.forEach(function (part) {
      if (part.type !== "literal") map[part.type] = part.value;
    });
    return parseInt(map.hour, 10) * 60 + parseInt(map.minute, 10);
  }

  function hoursForDay(date, settings) {
    var cfg = settings || {};
    var tz = cfg.timezone || "Europe/Rome";
    var when = date || new Date();
    if (isClosedOrderingDay(when, tz)) return [];
    var ymd = zonedYmd(when, tz);
    var weekday = String(weekdayIndex(when, tz));
    return windowsForDate(ymd, weekday, cfg.weekday_hours || {});
  }

  /** Aperto ora per ordini online (Europe/Rome + weekday_hours). */
  function isOpenForOrdering(date, settings) {
    var when = date || new Date();
    var tz = (settings && settings.timezone) || "Europe/Rome";
    var windows = hoursForDay(when, settings);
    if (!windows.length) return false;
    var nowMin = zonedMinutes(when, tz);
    return windows.some(function (windowHours) {
      var start = toMinutes(windowHours.open);
      var end = toMinutes(windowHours.close);
      return nowMin >= start && nowMin <= end;
    });
  }

  global.SmashUpPickup = {
    hoursForDay: hoursForDay,
    buildSlots: buildSlots,
    weekdayIndex: weekdayIndex,
    isClosedOrderingDay: isClosedOrderingDay,
    isOpenForOrdering: isOpenForOrdering
  };

  var specialHours = global.document && global.document.querySelector("[data-pickup-special-date]");
  if (specialHours) {
    var regularHours = specialHours.parentElement.querySelector("[data-pickup-regular-hours]");
    function refreshSchedule() {
      var isSpecialDate = zonedYmd(new Date(), "Europe/Rome") === specialHours.dataset.pickupSpecialDate;
      specialHours.hidden = !isSpecialDate;
      if (regularHours) regularHours.hidden = isSpecialDate;
    }
    refreshSchedule();
    global.setInterval(refreshSchedule, 30000);
    global.addEventListener("pageshow", refreshSchedule);
  }
})(window);
