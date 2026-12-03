"use client";
import { setOptions, importLibrary } from "@googlemaps/js-api-loader";
import { readAdminResponse } from "./api-response.mjs";

export const googleMapFailureEvent = "rushbox-google-map-failure";
let loading: Promise<{ maps: typeof google.maps; mapId: string }> | undefined;
let configuredKey: string | undefined;
let authHandlerInstalled = false;
export function loadAdminGoogleMaps() {
  if (loading) return loading;
  loading = (async () => {
    const config = await readAdminResponse(
      await fetch("/api/maps/config", { credentials: "same-origin", cache: "no-store" }),
    );
    if (!config.browserKey)
      throw Error("A Google Maps browser key has not been configured.");
    if (configuredKey && configuredKey !== config.browserKey)
      throw Error(
        "The Google browser key changed. Refresh this page to load the updated key.",
      );
    if (!configuredKey) {
      setOptions({ key: config.browserKey, v: "weekly", language: "en", region: "NG" });
      configuredKey = config.browserKey;
    }
    if (!authHandlerInstalled) {
      const target = window as Window & { gm_authFailure?: () => void };
      const previous = target.gm_authFailure;
      target.gm_authFailure = () => {
        previous?.();
        window.dispatchEvent(new Event(googleMapFailureEvent));
      };
      authHandlerInstalled = true;
    }
    let timer: ReturnType<typeof setTimeout>;
    let onAuthFailure: () => void;
    try {
      await Promise.race([
        Promise.all([importLibrary("maps"), importLibrary("marker")]),
        new Promise((_, reject) => {
          timer = setTimeout(
            () =>
              reject(
                Error(
                  "Google Maps took too long to load. Check the internet connection and retry.",
                ),
              ),
            25000,
          );
          onAuthFailure = () =>
            reject(
              Error(
                "Google Maps could not authenticate. Check Maps JavaScript API, billing and the browser key's allowed website addresses.",
              ),
            );
          window.addEventListener(googleMapFailureEvent, onAuthFailure);
        }),
      ]);
      return { maps: google.maps, mapId: config.mapId || "DEMO_MAP_ID" };
    } finally {
      clearTimeout(timer!);
      window.removeEventListener(googleMapFailureEvent, onAuthFailure!);
    }
  })();
  loading.catch(() => {
    loading = undefined;
  });
  return loading;
}
