/// <reference lib="webworker" />

// Study Lingo Service Worker
// Intentionally omits a fetch handler so Next.js App Router caching and RSC
// streaming stay completely untouched.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "Study Lingo",
    body: "Time for a quick science lesson to protect your streak!",
    icon: "/icon-192.png",
    badge: "/badge-72.png",
    url: "/learn",
    tag: "streak-reminder",
  };

  if (event.data) {
    try {
      const data = event.data.json();
      payload = {
        ...payload,
        ...(data && typeof data === "object" ? data : {}),
      };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon || "/icon-192.png",
      badge: payload.badge || "/badge-72.png",
      tag: payload.tag || "streak-reminder",
      renotify: true,
      data: {
        url: payload.url || "/learn",
      },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawUrl = event.notification.data?.url || "/learn";
  const targetUrl = new URL(rawUrl, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (
            client.url.startsWith(self.location.origin) &&
            "focus" in client
          ) {
            return client.focus().then((focused) => {
              if (focused && "navigate" in focused) {
                return focused.navigate(targetUrl);
              }
              return focused;
            });
          }
        }

        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
