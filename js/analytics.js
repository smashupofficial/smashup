(function () {
  "use strict";

  const measurementId = "G-MH61ZCXMQJ";
  const disableKey = "ga-disable-" + measurementId;
  const consentKey = "smashup_cookie_consent_v1";
  const purchasePrefix = "smashup_ga4_purchase:";
  const liveSite = location.protocol === "https:" &&
    ["smashupburgers.it", "www.smashupburgers.it"].includes(location.hostname);
  const denied = { analytics: false, ads: false, personalization: false };
  const sentHere = new Set();
  const inFlight = new Map();
  let choice = readConsent();
  let configured = false;
  let tagReady;

  function get(key) {
    try { return localStorage.getItem(key); } catch (_) { return null; }
  }

  function put(key, value) {
    try { localStorage.setItem(key, value); } catch (_) { /* Storage can be disabled. */ }
  }

  function normalize(value) {
    const ads = value.ads === true;
    return { analytics: value.analytics === true, ads, personalization: ads && value.personalization === true };
  }

  function readConsent() {
    try {
      const saved = JSON.parse(get(consentKey));
      return saved && typeof saved.analytics === "boolean" && typeof saved.ads === "boolean"
        ? normalize(saved) : null;
    } catch (_) { return null; }
  }

  function signals(value) {
    const flag = allowed => allowed ? "granted" : "denied";
    return {
      analytics_storage: flag(value.analytics),
      ad_storage: flag(value.ads),
      ad_user_data: flag(value.ads),
      ad_personalization: flag(value.personalization)
    };
  }

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag("consent", "default", signals(denied));
  window.gtag("set", "ads_data_redaction", true);
  window[disableKey] = !canMeasure();

  function canMeasure() {
    return liveSite && choice?.analytics === true;
  }

  function pageContext() {
    const source = new URL(location.href);
    const clean = new URL(source.pathname, source.origin);
    // Never pass the Stripe session_id or arbitrary confirmation URL parameters to GA.
    const attributionKeys = [
      "utm_source", "utm_medium", "utm_campaign", "utm_id", "utm_term", "utm_content",
      ...(choice?.ads ? ["gclid", "gbraid", "wbraid", "dclid"] : [])
    ];
    for (const key of attributionKeys) {
      if (source.searchParams.has(key)) clean.searchParams.set(key, source.searchParams.get(key));
    }

    let referrer = "";
    let stripeReturn = false;
    if (document.referrer) {
      const previous = new URL(document.referrer);
      stripeReturn = /\/order(?:-success)?\.html$/.test(location.pathname) &&
        (previous.hostname === "stripe.com" || previous.hostname.endsWith(".stripe.com"));
      if (!stripeReturn) referrer = previous.origin + previous.pathname;
    }
    return {
      page_location: clean.href,
      page_referrer: referrer,
      ...(stripeReturn ? { ignore_referrer: true } : {})
    };
  }

  function startTag() {
    if (!canMeasure()) return Promise.resolve(false);
    if (tagReady) return tagReady;
    if (!configured) {
      const context = pageContext();
      window.gtag("js", new Date());
      window.gtag("set", context);
      window.gtag("config", measurementId, context);
      configured = true;
    }
    tagReady = new Promise(resolve => {
      const script = document.createElement("script");
      script.async = true;
      script.referrerPolicy = "no-referrer";
      script.src = "https://www.googletagmanager.com/gtag/js?id=" + measurementId;
      script.onload = () => resolve(true);
      script.onerror = () => {
        script.remove();
        tagReady = null;
        resolve(false);
      };
      document.head.append(script);
    });
    return tagReady;
  }

  function clearCookies(prefix) {
    // Clear existing optional Google cookies without touching the cart or language.
    const domains = ["", "smashupburgers.it", location.hostname];
    for (const cookie of document.cookie.split(";")) {
      const name = cookie.trim().split("=")[0];
      if (!prefix.test(name)) continue;
      for (const domain of new Set(domains)) {
        document.cookie = name + "=; Max-Age=0; Path=/" + (domain ? "; Domain=" + domain : "");
      }
    }
  }

  function clearPurchaseStorage() {
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key?.startsWith(purchasePrefix)) localStorage.removeItem(key);
      }
    } catch (_) { /* Continue without storage. */ }
  }

  function applyConsent(next, userDecision) {
    const previous = choice;
    const wasConfigured = configured;
    choice = next;
    window[disableKey] = !canMeasure();
    window.gtag("consent", "update", signals(next || denied));
    if (userDecision || previous) {
      if (!next?.analytics) {
        clearCookies(/^(_ga(?:$|_)|_gid$|_gat(?:$|_))/);
        clearPurchaseStorage();
      }
      if (!next?.ads) clearCookies(/^(_gcl|_gac)(?:$|_)/);
    }
    if (canMeasure()) {
      // When permissions change in place, keep the page context current without
      // emitting a second page_view or resetting GA's first-party session.
      if (wasConfigured && previous?.ads !== next.ads) {
        const context = pageContext();
        window.gtag("set", context);
        window.gtag("config", measurementId, { ...context, send_page_view: false });
      }
      void startTag();
    }
    document.dispatchEvent(new CustomEvent("smashup:consent", { detail: choice }));
  }

  function setConsent(value) {
    const next = normalize(value);
    put(consentKey, JSON.stringify(next));
    applyConsent(next, true);
  }

  async function track(name, fields) {
    if (!canMeasure() || !await startTag() || !canMeasure()) return false;
    window.gtag("event", name, { ...fields, ...pageContext(), send_to: measurementId });
    return true;
  }

  function purchase(payload) {
    if (!canMeasure() || !payload || payload.currency !== "EUR") return Promise.resolve(false);
    const { transaction_id: id, value, items } = payload;
    if (typeof id !== "string" || !id.trim() || !Number.isFinite(value) || value <= 0 ||
        !Array.isArray(items) || !items.length) return Promise.resolve(false);
    const lines = items.map(({ item_id, item_name, price, quantity }) => ({ item_id, item_name, price, quantity }));
    if (!lines.every(line => typeof line.item_id === "string" && line.item_id &&
        typeof line.item_name === "string" && line.item_name &&
        Number.isFinite(line.price) && line.price >= 0 && Number.isInteger(line.quantity) && line.quantity > 0)) {
      return Promise.resolve(false);
    }
    const key = purchasePrefix + id;
    if (inFlight.has(key)) return inFlight.get(key);
    async function send() {
      if (!canMeasure() || sentHere.has(id) || get(key) === "1") return false;
      if (!await track("purchase", { transaction_id: id, value, currency: "EUR", items: lines })) return false;
      sentHere.add(id);
      put(key, "1");
      return true;
    }
    // Serialize across tabs where supported. GA4 also deduplicates on transaction_id.
    const pending = (navigator.locks ? navigator.locks.request(key, send) : send())
      .finally(() => inFlight.delete(key));
    inFlight.set(key, pending);
    return pending;
  }

  window.SmashUpAnalytics = { getConsent: () => choice, setConsent, canMeasure, track, purchase };
  if (choice) applyConsent(choice, false);
  window.addEventListener("storage", event => {
    if (event.key === consentKey || event.key === null) applyConsent(readConsent(), false);
  });
  window.addEventListener("pageshow", event => {
    // A cached page may have missed a change made to consent in another tab.
    if (!event.persisted) return;
    const saved = readConsent();
    if (JSON.stringify(saved) !== JSON.stringify(choice)) applyConsent(saved, false);
  });
  document.addEventListener("click", event => {
    if (event.target.closest?.('[data-analytics="just-eat"]')) {
      void track("just_eat_click", { link_domain: "justeat.it" }).catch(() => {});
    }
  });
})();
