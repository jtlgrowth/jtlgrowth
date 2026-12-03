/* Visit log beacon (apps/visit-log). Sends the page path and host, nothing else, to our own Worker. Skips on Global Privacy Control and Do Not Track. No cookies, nothing stored on the device. */
(function () {
  try {
    var n = navigator;
    if (document.visibilityState === "prerender" || n.globalPrivacyControl || n.doNotTrack === "1" || window.doNotTrack === "1") return;
    n.sendBeacon("https://visit.jtlgrowth.com/b", JSON.stringify({ p: location.pathname, h: location.hostname }));
  } catch (e) {}
})();
