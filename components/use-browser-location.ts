"use client";
import { useEffect, useState } from "react";
import {
  browserLocation,
  locationFailure,
  type BrowserPosition,
} from "../lib/map-location.mjs";

type LocationState = {
  status: "idle" | "locating" | "tracking" | "error" | "stale";
  message: string;
  position: BrowserPosition | null;
};

export function useBrowserLocation(enabled: boolean) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<LocationState>({
    status: "idle",
    message: "",
    position: null,
  });
  useEffect(() => {
    if (!enabled) return;
    if (!window.isSecureContext) {
      setState({
        status: "error",
        message:
          "Browser location requires HTTPS or localhost. On this laptop, open http://127.0.0.1:3200, then allow location.",
        position: null,
      });
      return;
    }
    if (!navigator.geolocation) {
      setState({
        status: "error",
        message:
          "This browser does not support device location. The map can still show active partners and jobs.",
        position: null,
      });
      return;
    }
    let active = true;
    setState((previous) => ({
      ...previous,
      status: "locating",
      message: "Finding your browser location…",
    }));
    const watch = navigator.geolocation.watchPosition(
      (fix) => {
        if (!active) return;
        const position = browserLocation(fix);
        if (!position) {
          setState((previous) => ({
            ...previous,
            status: "stale",
            message:
              "A fresh, valid location was not available. Select My location to retry.",
          }));
          return;
        }
        setState({
          status: "tracking",
          message:
            position.accuracy === null
              ? "Browser location found"
              : `Browser location found · accuracy ±${Math.round(position.accuracy).toLocaleString()} m`,
          position,
        });
      },
      (error) => {
        if (active)
          setState((previous) => ({
            ...previous,
            status: "error",
            message: locationFailure(error.code),
          }));
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    );
    const freshness = window.setInterval(() => {
      setState((previous) =>
        previous.status === "tracking" &&
        previous.position &&
        Date.now() - previous.position.timestamp > 60000
          ? {
              ...previous,
              status: "stale",
              message:
                "The last browser location is over a minute old. Waiting for a fresh update; select My location to retry.",
            }
          : previous,
      );
    }, 10000);
    return () => {
      active = false;
      navigator.geolocation.clearWatch(watch);
      window.clearInterval(freshness);
    };
  }, [enabled, attempt]);
  return { ...state, retry: () => setAttempt((previous) => previous + 1) };
}
