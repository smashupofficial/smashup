(function () {
  var CHANNEL_URL =
    (window.SMASHUP_CONFIG && window.SMASHUP_CONFIG.whatsappChannelUrl) ||
    "https://whatsapp.com/channel/0029Vb9iUfiGpLHNrzSmnT2p";
  var TZ = "Europe/Rome";

  function romeParts(date) {
    var parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    }).formatToParts(date);
    var map = {};
    parts.forEach(function (part) {
      if (part.type !== "literal") map[part.type] = part.value;
    });
    return {
      year: Number(map.year),
      month: Number(map.month),
      day: Number(map.day),
      hour: Number(map.hour),
      minute: Number(map.minute),
      second: Number(map.second)
    };
  }

  /** UTC ms for a civil datetime in Europe/Rome */
  function romeLocalToUtcMs(year, month, day, hour, minute, second) {
    var utc = Date.UTC(year, month - 1, day, hour, minute, second);
    var asRome = romeParts(new Date(utc));
    var asUtcMs = Date.UTC(
      asRome.year,
      asRome.month - 1,
      asRome.day,
      asRome.hour,
      asRome.minute,
      asRome.second
    );
    return utc - (asUtcMs - utc);
  }

  function campaignMode(now) {
    var p = romeParts(now);
    if (p.month !== 12 || p.day < 1 || p.day > 25) {
      return { mode: "permanent", year: p.year, today: p.day };
    }
    if (p.day < 19) {
      return { mode: "countdown", year: p.year, today: p.day };
    }
    return { mode: "live", year: p.year, today: p.day };
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function formatCountdown(ms) {
    if (ms < 0) ms = 0;
    var total = Math.floor(ms / 1000);
    var days = Math.floor(total / 86400);
    var hours = Math.floor((total % 86400) / 3600);
    var minutes = Math.floor((total % 3600) / 60);
    var seconds = total % 60;
    return {
      days: pad2(days),
      hours: pad2(hours),
      minutes: pad2(minutes),
      seconds: pad2(seconds)
    };
  }

  function canTrackAnalytics() {
    if (typeof window.gtag !== "function") return false;
    if (window.SmashUpConsent && window.SmashUpConsent.analytics === false) {
      return false;
    }
    if (window.__smashupAnalyticsConsent === false) return false;
    return true;
  }

  function trackClubClick() {
    if (!canTrackAnalytics()) return;
    window.gtag("event", "whatsapp_club_click", {
      event_category: "engagement",
      event_label: "smash_up_club",
      transport_type: "beacon"
    });
  }

  function bindCta(root) {
    root.querySelectorAll("[data-club-cta]").forEach(function (el) {
      el.setAttribute("href", CHANNEL_URL);
      el.addEventListener("click", trackClubClick);
    });
  }

  function updateCalendar(root, modeInfo) {
    root.querySelectorAll("[data-club-day]").forEach(function (cell) {
      var day = Number(cell.getAttribute("data-club-day"));
      cell.classList.remove("is-today", "is-past", "is-upcoming");
      if (modeInfo.mode === "live") {
        if (day === modeInfo.today) cell.classList.add("is-today");
        else if (day < modeInfo.today) cell.classList.add("is-past");
        else cell.classList.add("is-upcoming");
      } else if (modeInfo.mode === "countdown") {
        cell.classList.add("is-upcoming");
      }
    });
  }

  function renderCountdown(root, left) {
    var box = root.querySelector("#club-countdown-values");
    if (!box) return;
    box.querySelector("[data-cd='days']").textContent = left.days;
    box.querySelector("[data-cd='hours']").textContent = left.hours;
    box.querySelector("[data-cd='minutes']").textContent = left.minutes;
    box.querySelector("[data-cd='seconds']").textContent = left.seconds;
  }

  function applyMode(root, modeInfo, now) {
    var xmas = root.querySelector("#club-xmas");
    var permanent = root.querySelector("#club-permanent");
    var countdownEl = root.querySelector("#club-countdown");
    var todayEl = root.querySelector("#club-today");

    if (modeInfo.mode === "permanent") {
      if (xmas) xmas.hidden = true;
      if (permanent) permanent.hidden = false;
      return;
    }

    if (xmas) xmas.hidden = false;
    if (permanent) permanent.hidden = true;
    updateCalendar(root, modeInfo);

    if (modeInfo.mode === "countdown") {
      if (todayEl) todayEl.hidden = true;
      if (countdownEl) countdownEl.hidden = false;
      var startMs = romeLocalToUtcMs(modeInfo.year, 12, 19, 0, 0, 0);
      renderCountdown(root, formatCountdown(startMs - now.getTime()));
      return;
    }

    // Live promo days: highlight today, invite to channel
    if (countdownEl) countdownEl.hidden = true;
    if (todayEl) todayEl.hidden = false;
  }

  function init() {
    var root = document.getElementById("smash-up-club");
    if (!root) return;

    bindCta(root);

    function tick() {
      try {
        var now = new Date();
        applyMode(root, campaignMode(now), now);
      } catch (err) {
        if (typeof console !== "undefined" && console.warn) {
          console.warn("Smash Up Club timer", err);
        }
      }
    }

    tick();
    window.setInterval(tick, 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
