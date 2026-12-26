/**
 * Lets the page start without the internet: it keeps all files of the site
 * on the device.
 *
 * @remarks
 * The build puts the list of files and a mark of their content in here, see
 * scripts/list-offline-files.mjs. A new mark makes the browser load the new
 * files in the background; the old ones stay until the page is closed.
 *
 * @module
 */
const FILES = [];
const BUILD = "dev";

/** How the names of the stores start - the sounds have one of their own. */
const STORE_PREFIX = "abcscore-app-";
const STORE = STORE_PREFIX + BUILD;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STORE)
      .then((store) =>
        store.addAll(FILES.map((url) => new Request(url, { cache: "reload" }))),
      ),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith(STORE_PREFIX) && name !== STORE)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const own = new URL(request.url).origin === self.location.origin;
  if (own && request.method === "GET") {
    event.respondWith(answer(request));
  }
});

/** The file from the net, or the one that was kept if there is no net. */
async function answer(request) {
  const store = await caches.open(STORE);
  // The names of these files change with their content.
  const lasting = request.url.includes("/_next/static/");
  const kept = lasting ? await store.match(request) : undefined;
  return kept ?? fromNet(request, store);
}

async function fromNet(request, store) {
  try {
    return await fetch(request);
  } catch (error) {
    const kept = await store.match(request, { ignoreSearch: true });
    if (!kept) {
      throw error;
    }
    return kept;
  }
}
