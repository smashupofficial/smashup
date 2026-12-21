(function () {
  const settings = window.SMASHUP_FALLBACK_CATALOG.settings;
  const timeZone = settings.timezone;
  const badge = document.getElementById("order-open-badge");
  const todayHours = document.getElementById("today-hours");
  const week = document.getElementById("pickup-week");

  function refreshHours() {
    const now = new Date();
    const en = SmashUpLang.getLanguage() === "en";
    const open = SmashUpPickup.isOpenForOrdering(now, settings);
    badge.classList.toggle("open", open);
    badge.textContent = en
      ? (open ? "Pickup open" : "Pickup closed")
      : (open ? "Ritiro aperto" : "Ritiro chiuso");

    // Anchor at midday to avoid repeating or skipping a date across clock changes.
    const date = new Intl.DateTimeFormat("sv-SE", { timeZone }).format(now);
    const cursor = new Date(date + "T12:00:00Z");
    const label = new Intl.DateTimeFormat(en ? "en-GB" : "it-IT", {
      timeZone, weekday: "long", day: "numeric", month: "short"
    });
    week.replaceChildren();
    for (let i = 0; i < 7; i++) {
      const hours = SmashUpPickup.hoursForDay(cursor, settings)
        .map(slot => `${slot.open} – ${slot.close}`).join(", ");
      if (i === 0) todayHours.textContent = hours || (en ? "Hours" : "Orari");
      const row = document.createElement("li");
      const times = document.createElement("span");
      times.textContent = hours || (en ? "Closed" : "Chiuso");
      row.append(label.format(cursor), times);
      week.append(row);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  for (const lang of ["it", "en"]) {
    document.getElementById("lang-" + lang).addEventListener("click", () => {
      SmashUpLang.setLanguage(lang);
    });
  }
  document.addEventListener("smashup:lang", refreshHours);
  SmashUpLang.setLanguage(SmashUpLang.getLanguage());
  window.setInterval(refreshHours, 30000);
  window.addEventListener("pageshow", refreshHours);
})();
