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
      hourCycle: "h23"
    }).formatToParts(date);
    var map = {};
    parts.forEach(function (part) {
      if (part.type !== "literal") map[part.type] = part.value;
    });
    return {
      year: Number(map.year),
      month: Number(map.month),
      day: Number(map.day)
    };
  }

  function campaignMode(now) {
    var p = romeParts(now);
    if (p.month !== 12 || p.day < 1 || p.day > 25) {
      return { mode: "permanent", today: p.day };
    }
    if (p.day < 19) {
      return { mode: "countdown", today: p.day };
    }
    return { mode: "live", today: p.day };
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

  function applyMode(root, modeInfo) {
    var xmas = root.querySelector("#club-xmas");
    var permanent = root.querySelector("#club-permanent");
    var todayEl = root.querySelector("#club-today");

    if (modeInfo.mode === "permanent") {
      if (xmas) xmas.hidden = true;
      if (permanent) permanent.hidden = false;
      return;
    }

    if (xmas) xmas.hidden = false;
    if (permanent) permanent.hidden = true;
    if (todayEl) todayEl.hidden = modeInfo.mode !== "live";
  }

  function init() {
    var root = document.getElementById("smash-up-club");
    if (!root) return;

    bindCta(root);

    function tick() {
      applyMode(root, campaignMode(new Date()));
    }

    tick();
    // Re-check periodically so Dec 19 / Dec 26 switch without reload
    window.setInterval(tick, 60 * 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
