(function () {
  var CHANNEL_URL =
    (window.SMASHUP_CONFIG && window.SMASHUP_CONFIG.whatsappChannelUrl) ||
    "https://whatsapp.com/channel/0029Vb9iUfiGpLHNrzSmnT2p";
  var TZ = "Europe/Rome";
  var DAYS = [19, 20, 21, 22, 23, 24, 25];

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
      days: days,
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

  function applyMode(root, modeInfo, now) {
    var xmas = root.querySelector("#club-xmas");
    var permanent = root.querySelector("#club-permanent");
    var countdownEl = root.querySelector("#club-countdown");
    var todayEl = root.querySelector("#club-today");
    var countValues = root.querySelector("#club-countdown-values");

    if (modeInfo.mode === "permanent") {
      if (xmas) xmas.hidden = true;
      if (permanent) permanent.hidden = false;
      return null;
    }

    if (xmas) xmas.hidden = false;
    if (permanent) permanent.hidden = true;
    updateCalendar(root, modeInfo);

    if (modeInfo.mode === "countdown") {
      if (todayEl) todayEl.hidden = true;
      if (countdownEl) countdownEl.hidden = false;
      var startMs = romeLocalToUtcMs(modeInfo.year, 12, 19, 0, 0, 0);
      var left = formatCountdown(startMs - now.getTime());
      if (countValues) {
        countValues.querySelector("[data-cd='days']").textContent = String(left.days);
        countValues.querySelector("[data-cd='hours']").textContent = left.hours;
        countValues.querySelector("[data-cd='minutes']").textContent = left.minutes;
        countValues.querySelector("[data-cd='seconds']").textContent = left.seconds;
      }
      return startMs;
    }

    if (countdownEl) countdownEl.hidden = true;
    if (todayEl) todayEl.hidden = false;
    return null;
  }

  function init() {
    var root = document.getElementById("smash-up-club");
    if (!root) return;

    bindCta(root);

    var timer = null;

    function tick() {
      var now = new Date();
      var modeInfo = campaignMode(now);
      applyMode(root, modeInfo, now);
    }

    tick();
    timer = window.setInterval(tick, 1000);

    window.addEventListener(
      "beforeunload",
      function () {
        if (timer) window.clearInterval(timer);
      },
      { once: true }
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
