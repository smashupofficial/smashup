(function () {
  "use strict";
  const analytics = window.SmashUpAnalytics;
  if (!analytics) return;

  const copy = {
    it: {
      settings: "Impostazioni cookie", title: "Cookie e privacy",
      intro: "Usiamo strumenti necessari per il carrello e la lingua. Solo con il tuo consenso misuriamo le visite, gli acquisti e il rendimento degli annunci.",
      accept: "Accetta tutti", reject: "Rifiuta facoltativi", customize: "Personalizza",
      save: "Salva preferenze", close: "Chiudi",
      analytics: "Statistiche (Google Analytics)", analyticsHelp: "Misura visite e acquisti.",
      ads: "Misurazione annunci", adsHelp: "Con le statistiche attive, consente di attribuire gli acquisti agli annunci.",
      personalization: "Annunci personalizzati", personalizationHelp: "Consente a Google di usare i dati per personalizzare gli annunci.",
      google: "Come Google usa i dati"
    },
    en: {
      settings: "Cookie settings", title: "Cookies and privacy",
      intro: "We use essential storage for the cart and language. Only with your consent do we measure visits, purchases and ad performance.",
      accept: "Accept all", reject: "Reject optional", customize: "Customize",
      save: "Save preferences", close: "Close",
      analytics: "Analytics (Google Analytics)", analyticsHelp: "Measures visits and purchases.",
      ads: "Ad measurement", adsHelp: "When analytics are enabled, allows purchases to be attributed to ads.",
      personalization: "Personalized ads", personalizationHelp: "Allows Google to use the data to personalize ads.",
      google: "How Google uses data"
    }
  };
  const dock = document.createElement("div");
  dock.className = "cookie-dock";
  dock.innerHTML = `
    <button class="cookie-preferences" type="button" aria-controls="cookie-panel" aria-expanded="false" data-cookie-text="settings"></button>
    <section class="cookie-panel" id="cookie-panel" aria-labelledby="cookie-title" hidden>
      <div class="cookie-heading">
        <h2 id="cookie-title" tabindex="-1" data-cookie-text="title"></h2>
        <button type="button" class="cookie-close" data-cookie-text="close" hidden></button>
      </div>
      <p data-cookie-text="intro"></p>
      <a class="cookie-info" href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer" data-cookie-text="google"></a>
      <div class="cookie-options" hidden>
        <label><input type="checkbox" name="analytics"><span><strong data-cookie-text="analytics"></strong><small data-cookie-text="analyticsHelp"></small></span></label>
        <label><input type="checkbox" name="ads"><span><strong data-cookie-text="ads"></strong><small data-cookie-text="adsHelp"></small></span></label>
        <label><input type="checkbox" name="personalization" disabled><span><strong data-cookie-text="personalization"></strong><small data-cookie-text="personalizationHelp"></small></span></label>
      </div>
      <div class="cookie-actions">
        <button type="button" data-choice="reject" data-cookie-text="reject"></button>
        <button type="button" data-choice="accept" data-cookie-text="accept"></button>
        <button type="button" data-choice="customize" data-cookie-text="customize" aria-expanded="false"></button>
        <button type="button" data-choice="save" data-cookie-text="save" hidden></button>
      </div>
    </section>
  `;
  document.body.append(dock);
  const select = selector => dock.querySelector(selector);
  const panel = select(".cookie-panel");
  const preferences = select(".cookie-preferences");
  const closeButton = select(".cookie-close");
  const options = select(".cookie-options");
  const customizeButton = select('[data-choice="customize"]');
  const saveButton = select('[data-choice="save"]');
  const analyticsOption = select('[name="analytics"]');
  const adsOption = select('[name="ads"]');
  const personalizeOption = select('[name="personalization"]');

  function translate() {
    const text = copy[document.documentElement.lang === "en" ? "en" : "it"];
    dock.querySelectorAll("[data-cookie-text]").forEach(el => { el.textContent = text[el.dataset.cookieText]; });
  }

  function updateOptions(choice) {
    const saved = choice || {};
    analyticsOption.checked = saved.analytics === true;
    adsOption.checked = saved.ads === true;
    personalizeOption.disabled = !adsOption.checked;
    personalizeOption.checked = saved.personalization === true && adsOption.checked;
    closeButton.hidden = !choice;
  }

  function customize(visible) {
    options.hidden = !visible;
    saveButton.hidden = !visible;
    customizeButton.setAttribute("aria-expanded", visible);
  }

  function setOpen(open, focus) {
    panel.hidden = !open;
    preferences.setAttribute("aria-expanded", open);
    if (focus) (open ? select("#cookie-title") : preferences).focus({ preventScroll: true });
  }

  function save(choice) {
    analytics.setConsent(choice);
    setOpen(false, true);
  }

  function openSettings() {
    updateOptions(analytics.getConsent());
    customize(true);
    setOpen(true, true);
  }

  preferences.addEventListener("click", openSettings);
  closeButton.addEventListener("click", () => setOpen(false, true));
  panel.addEventListener("keydown", event => {
    if (event.key === "Escape" && analytics.getConsent()) setOpen(false, true);
  });
  adsOption.addEventListener("change", () => {
    personalizeOption.disabled = !adsOption.checked;
    if (personalizeOption.disabled) personalizeOption.checked = false;
  });
  customizeButton.addEventListener("click", () => customize(options.hidden));
  select('[data-choice="reject"]').addEventListener("click", () => save({}));
  select('[data-choice="accept"]').addEventListener("click", () => save({
    analytics: true, ads: true, personalization: true
  }));
  saveButton.addEventListener("click", () => save({
    analytics: analyticsOption.checked, ads: adsOption.checked, personalization: personalizeOption.checked
  }));
  document.addEventListener("smashup:lang", translate);
  document.addEventListener("smashup:consent", event => {
    updateOptions(event.detail);
    if (event.detail) setOpen(false, false);
    else {
      customize(false);
      setOpen(true, false);
    }
  });

  const saved = analytics.getConsent();
  translate();
  updateOptions(saved);
  setOpen(!saved, false);
})();
