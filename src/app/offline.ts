import { appUrl } from "../ui/paths";
export async function registerOffline() {
  const banner = document.createElement("div");
  banner.className = "wrap py-2 text-center";
  function unavailable() {
    banner.textContent =
      "Offline setup unavailable. Stay online and check browser storage.";
    document.body.prepend(banner);
  }
  if (!("serviceWorker" in navigator)) return unavailable();
  let controlled = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (controlled) location.reload();
    controlled = true;
  });
  try {
    const registration = await navigator.serviceWorker.register(
      appUrl("/sw.js"),
      { updateViaCache: "none" },
    );
    function offer(worker: ServiceWorker) {
      const button = document.createElement("button");
      button.className = "underline text-yellow-300";
      button.textContent = "Update Beat Quest and reload";
      button.onclick = () => worker.postMessage("activate");
      banner.replaceChildren(button);
      document.body.prepend(banner);
    }
    if (registration.waiting) offer(registration.waiting);
    function observe() {
      const worker = registration.installing;
      worker?.addEventListener("statechange", () => {
        if (worker.state === "installed" && registration.active) offer(worker);
        if (worker.state === "redundant" && !registration.active) unavailable();
      });
    }
    observe();
    registration.addEventListener("updatefound", observe);
  } catch {
    unavailable();
  }
}
