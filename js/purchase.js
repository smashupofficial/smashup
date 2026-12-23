(function () {
  "use strict";
  const analytics = window.SmashUpAnalytics;
  const sessionId = new URLSearchParams(location.search).get("session_id");
  if (!analytics || !sessionId) return;

  let confirmed = false;
  let busy = false;
  let processed = false;

  async function sendWhenAllowed() {
    if (!confirmed || busy || processed || !analytics.canMeasure()) return;
    busy = true;
    try {
      const client = SmashUpApi.getClient();
      if (!client) return;
      const { data, error } = await client.rpc("get_paid_order_analytics", { p_session_id: sessionId });
      const purchase = Array.isArray(data) ? data[0] : data;
      if (!error && purchase && analytics.canMeasure()) processed = await analytics.purchase(purchase);
    } catch (_) {
      // Analytics cannot block checkout confirmation or cart cleanup.
    } finally {
      busy = false;
    }
  }

  document.addEventListener("smashup:order-confirmed", () => {
    confirmed = true;
    void sendWhenAllowed();
  });
  document.addEventListener("smashup:consent", sendWhenAllowed);
  window.addEventListener("online", sendWhenAllowed);
  window.addEventListener("pageshow", sendWhenAllowed);
})();
