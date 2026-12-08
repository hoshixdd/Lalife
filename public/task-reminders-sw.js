// Notification delivery only. This worker does not intercept requests or cache logs.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
    if (existing) { await existing.focus(); existing.postMessage({ type: "lalife-open-tasks" }); }
    else await self.clients.openWindow("/");
  })());
});
