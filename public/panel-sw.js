// Service worker del panel de REMLAB (solo /panel).
// Muestra los avisos de pedidos nuevos y, al tocarlos, abre el pedido en el panel.
// No guarda nada en caché: el panel siempre trabaja con los datos al día.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (evento) => evento.waitUntil(self.clients.claim()));

self.addEventListener("push", (evento) => {
  let aviso = {};
  try {
    aviso = evento.data ? evento.data.json() : {};
  } catch {
    aviso = { texto: evento.data ? evento.data.text() : "" };
  }
  evento.waitUntil(
    self.registration.showNotification(aviso.titulo || "REMLAB", {
      body: aviso.texto || "",
      icon: "/app-panel/icono-192.png",
      badge: "/app-panel/insignia-96.png",
      tag: aviso.etiqueta || undefined,
      renotify: Boolean(aviso.etiqueta),
      lang: "es-AR",
      data: { url: aviso.url || "/panel" },
    }),
  );
});

self.addEventListener("notificationclick", (evento) => {
  evento.notification.close();
  const destino = new URL(evento.notification.data?.url || "/panel", self.location.origin).href;
  evento.waitUntil(
    (async () => {
      const ventanas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const delPanel = ventanas.find((v) => new URL(v.url).pathname.startsWith("/panel"));
      if (delPanel) {
        await delPanel.focus();
        try {
          await delPanel.navigate(destino);
          return;
        } catch {
          // Si no se puede llevar esa ventana al pedido, se abre una nueva.
        }
      }
      await self.clients.openWindow(destino);
    })(),
  );
});
