"use client";
import { useEffect, useRef, useState } from "react";
import {
  defaultOperationsView,
  locationZoom,
  operationsPoints,
  validMapPoint,
} from "../lib/map-location.mjs";
import { googleMapFailureEvent, loadAdminGoogleMaps } from "../lib/google-map-loader";
import { useBrowserLocation } from "./use-browser-location";

type MapData = {
  drivers: any[];
  rides: any[];
  packages: any[];
  orders?: any[];
  statuses?: any[];
};
type AdvancedMarker = google.maps.marker.AdvancedMarkerElement;

export default function OperationsMap({
  data,
  locateAdmin = true,
}: {
  data: MapData;
  locateAdmin?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const mapsApi = useRef<typeof google.maps | null>(null);
  const driverMarkers = useRef(new Map<string, AdvancedMarker>());
  const jobMarkers = useRef<AdvancedMarker[]>([]);
  const jobLines = useRef<google.maps.Polyline[]>([]);
  const locationMarker = useRef<AdvancedMarker | null>(null);
  const accuracyCircle = useRef<google.maps.Circle | null>(null);
  const popup = useRef<google.maps.InfoWindow | null>(null);
  const latestData = useRef(data);
  latestData.current = data;
  const viewportChosen = useRef(false);
  const followLocation = useRef(locateAdmin);
  const firstBrowserFix = useRef(true);
  const [following, setFollowing] = useState(locateAdmin);
  const location = useBrowserLocation(locateAdmin);
  const [filter, setFilter] = useState("all");
  const [fullScreen, setFullScreen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [mapRevision, setMapRevision] = useState(0);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState("");

  useEffect(() => {
    let active = true;
    const container = host.current;
    setMapLoading(true);
    setMapError("");
    viewportChosen.current = false;
    firstBrowserFix.current = true;
    followLocation.current = locateAdmin;
    setFollowing(locateAdmin);
    const failed = () => {
      if (active)
        setMapError(
          "Google Maps could not authenticate. Check Maps JavaScript API, billing and the browser key's allowed website addresses, then retry.",
        );
    };
    window.addEventListener(googleMapFailureEvent, failed);
    loadAdminGoogleMaps()
      .then(({ maps, mapId }) => {
        if (!active || !container) return;
        mapsApi.current = maps;
        map.current = new maps.Map(container, {
          center: {
            lat: defaultOperationsView.center[0],
            lng: defaultOperationsView.center[1],
          },
          zoom: defaultOperationsView.zoom,
          mapId,
          streetViewControl: false,
          fullscreenControl: false,
          mapTypeControl: true,
          clickableIcons: false,
          gestureHandling: "greedy",
          maxZoom: 19,
        });
        popup.current = new maps.InfoWindow({ disableAutoPan: true });
        map.current.addListener("dragstart", () => {
          viewportChosen.current = true;
          followLocation.current = false;
          setFollowing(false);
        });
        setMapLoading(false);
        setMapRevision((previous) => previous + 1);
      })
      .catch((error) => {
        if (active) {
          setMapLoading(false);
          setMapError(
            error instanceof Error
              ? error.message
              : "Google Maps could not load. Check the connection and retry.",
          );
        }
      });
    return () => {
      active = false;
      window.removeEventListener(googleMapFailureEvent, failed);
      popup.current?.close();
      for (const marker of driverMarkers.current.values()) {
        mapsApi.current?.event.clearInstanceListeners(marker);
        marker.map = null;
      }
      driverMarkers.current.clear();
      for (const marker of jobMarkers.current) marker.map = null;
      jobMarkers.current = [];
      for (const line of jobLines.current) line.setMap(null);
      jobLines.current = [];
      if (locationMarker.current) locationMarker.current.map = null;
      accuracyCircle.current?.setMap(null);
      if (map.current) mapsApi.current?.event.clearInstanceListeners(map.current);
      map.current = null;
      locationMarker.current = null;
      accuracyCircle.current = null;
      popup.current = null;
      container?.replaceChildren();
    };
  }, [loadAttempt, locateAdmin]);

  useEffect(() => {
    const current = map.current;
    if (!current) return;
    const center = current.getCenter();
    mapsApi.current?.event.trigger(current, "resize");
    if (center) current.setCenter(center);
  }, [fullScreen, mapRevision]);

  useEffect(() => {
    const current = map.current;
    const maps = mapsApi.current;
    const position = location.position;
    if (!current || !maps || !position) return;
    const point = { lat: position.latitude, lng: position.longitude };
    if (!locationMarker.current) {
      const content = document.createElement("div");
      content.className = "admin-location-marker";
      content.setAttribute("aria-label", "Your browser location");
      locationMarker.current = new maps.marker.AdvancedMarkerElement({
        map: current,
        position: point,
        content,
        zIndex: 1000,
      });
    }
    locationMarker.current.position = point;
    locationMarker.current.title =
      location.status === "tracking"
        ? "Your browser location"
        : "Last reported browser location";
    if (position.accuracy !== null) {
      if (!accuracyCircle.current)
        accuracyCircle.current = new maps.Circle({
          map: current,
          center: point,
          radius: position.accuracy,
          strokeColor: "#2563eb",
          strokeWeight: 1,
          fillColor: "#2563eb",
          fillOpacity: 0.08,
          clickable: false,
        });
      accuracyCircle.current.setCenter(point);
      accuracyCircle.current.setRadius(position.accuracy);
    } else {
      accuracyCircle.current?.setMap(null);
      accuracyCircle.current = null;
    }
    if (followLocation.current && location.status === "tracking") {
      if (firstBrowserFix.current) {
        current.setCenter(point);
        current.setZoom(locationZoom(position.accuracy));
      } else current.panTo(point);
      firstBrowserFix.current = false;
      viewportChosen.current = true;
    }
  }, [location.position, location.status, mapRevision]);

  function locate() {
    followLocation.current = true;
    setFollowing(true);
    const position = location.position;
    if (
      position &&
      location.status === "tracking" &&
      Date.now() - position.timestamp <= 60000
    ) {
      map.current?.setCenter({ lat: position.latitude, lng: position.longitude });
      map.current?.setZoom(locationZoom(position.accuracy));
      viewportChosen.current = true;
    } else {
      firstBrowserFix.current = true;
      location.retry();
    }
  }

  const visibleDrivers = data.drivers.filter(
    (driver) =>
      validMapPoint(driver.location) &&
      !driver.location.demo &&
      (filter === "all" ||
        filter === "jobs" ||
        (filter === "taxi" && ["taxi", "both"].includes(driver.role)) ||
        (filter === "delivery" && ["delivery", "both"].includes(driver.role)) ||
        (filter === "company" && driver.fleetProfile?.category === "COMPANY_FLEET") ||
        (filter === "independent" &&
          driver.fleetProfile?.category === "INDEPENDENT_PARTNER") ||
        (filter === "available" && !driver.busy) ||
        (filter === "busy" && driver.busy)),
  );
  const jobs = [...data.rides, ...data.packages, ...(data.orders || [])];
  const points = filter === "offline" ? [] : operationsPoints(visibleDrivers, jobs);
  function fitPoints(coordinates: [number, number][]) {
    const current = map.current;
    const maps = mapsApi.current;
    if (!current || !maps || !coordinates.length) return;
    const bounds = new maps.LatLngBounds();
    for (const [lat, lng] of coordinates) bounds.extend({ lat, lng });
    maps.event.addListenerOnce(current, "idle", () => {
      if ((current.getZoom() || 0) > 15) current.setZoom(15);
    });
    current.fitBounds(bounds, 28);
    viewportChosen.current = true;
  }
  function fitOperations() {
    if (!points.length || !map.current) return;
    followLocation.current = false;
    setFollowing(false);
    fitPoints(points);
  }
  function partnerPopup(driver: any) {
    const content = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = driver.name;
    const detail = document.createElement("p");
    detail.textContent = `${driver.vehicle} · ${driver.busy ? "Busy" : "Available"} · GPS ${Math.round((Date.now() - driver.location.updatedAt) / 1000)} seconds ago`;
    content.append(name, detail);
    return content;
  }
  useEffect(() => {
    const current = map.current;
    const maps = mapsApi.current;
    if (!current || !maps) return;
    const visible = new Set(visibleDrivers.map((driver) => driver.id));
    for (const [id, marker] of driverMarkers.current) {
      if (!visible.has(id)) {
        maps.event.clearInstanceListeners(marker);
        marker.map = null;
        driverMarkers.current.delete(id);
      }
    }
    for (const driver of visibleDrivers) {
      let marker = driverMarkers.current.get(driver.id);
      const taxi =
        driver.role === "taxi" || driver.fleetProfile?.activeService === "TAXI_DRIVER";
      const company = driver.fleetProfile?.category === "COMPANY_FLEET";
      const className = `partner-marker ${taxi ? "taxi-marker" : "rider-marker"} ${company ? "company-marker" : ""}`;
      if (!marker) {
        const content = document.createElement("div");
        const label = document.createElement("span");
        content.append(label);
        marker = new maps.marker.AdvancedMarkerElement({
          map: current,
          content,
          position: { lat: driver.location.latitude, lng: driver.location.longitude },
          title: driver.name,
        });
        const anchor = marker;
        marker.addListener("click", () => {
          const latest = latestData.current.drivers.find((item) => item.id === driver.id);
          if (!latest || !validMapPoint(latest.location)) return;
          setSelected(driver.id);
          popup.current?.setContent(partnerPopup(latest));
          popup.current?.open({ map: current, anchor });
        });
        driverMarkers.current.set(driver.id, marker);
      }
      const content = marker.content as HTMLElement;
      content.className = className;
      content.firstElementChild!.textContent = taxi ? "T" : "D";
      marker.title = driver.name;
      marker.position = { lat: driver.location.latitude, lng: driver.location.longitude };
      if (driver.id === selected) popup.current?.setContent(partnerPopup(driver));
    }
    for (const marker of jobMarkers.current) {
      maps.event.clearInstanceListeners(marker);
      marker.map = null;
    }
    jobMarkers.current = [];
    for (const line of jobLines.current) line.setMap(null);
    jobLines.current = [];
    if (filter !== "offline") {
      for (const job of jobs) {
        const coordinates = job.route?.geometry?.coordinates;
        if (
          Array.isArray(coordinates) &&
          coordinates.length > 1 &&
          coordinates.every(
            (point) =>
              Array.isArray(point) &&
              validMapPoint({ latitude: point[1], longitude: point[0] }),
          )
        ) {
          jobLines.current.push(
            new maps.Polyline({
              map: current,
              path: coordinates.map(([lng, lat]: number[]) => ({ lat, lng })),
              strokeColor: "#ff863b",
              strokeWeight: 3,
              strokeOpacity: 0.7,
            }),
          );
        }
        for (const [index, point] of [
          job.pickupCoordinates || job.pickup,
          job.destinationCoordinates || job.destination,
        ].entries()) {
          if (!validMapPoint(point)) continue;
          const content = document.createElement("div");
          content.className = `job-location-marker ${index ? "destination-marker" : "pickup-marker"}`;
          const title = `${index ? "Destination" : "Pickup"} · ${job.id}`;
          const marker = new maps.marker.AdvancedMarkerElement({
            map: current,
            position: { lat: point.latitude, lng: point.longitude },
            content,
            title,
          });
          marker.addListener("click", () => {
            const label = document.createElement("span");
            label.textContent = title;
            popup.current?.setContent(label);
            popup.current?.open({ map: current, anchor: marker });
          });
          jobMarkers.current.push(marker);
        }
      }
    }
    if (!viewportChosen.current && points.length) fitPoints(points);
  }, [data, filter, mapRevision]);
  const driver = visibleDrivers.find((driver) => driver.id === selected);
  const offline = data.statuses?.filter((partner) => !partner.online) || [];
  return (
    <section className={`panel map-panel ${fullScreen ? "map-fullscreen" : ""}`}>
      <header>
        <div>
          <h2>Live operations map</h2>
          <p>
            {data.drivers.length} online partners with a fresh GPS fix · WebSocket updates
            with polling fallback
          </p>
        </div>
        <div className="map-controls">
          {locateAdmin && (
            <button className="secondary" onClick={locate}>
              My location
            </button>
          )}
          <button
            className="secondary"
            onClick={fitOperations}
            disabled={!points.length || mapLoading || Boolean(mapError)}
          >
            Fit operations
          </button>
          <select
            aria-label="Map filter"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="all">All vehicles</option>
            <option value="taxi">Taxi drivers</option>
            <option value="delivery">Delivery riders</option>
            <option value="company">Company fleet</option>
            <option value="independent">Independent partners</option>
            <option value="available">Available</option>
            <option value="busy">Busy</option>
            <option value="offline">Offline directory</option>
            <option value="jobs">Active jobs</option>
          </select>
          <button className="secondary" onClick={() => setFullScreen(!fullScreen)}>
            {fullScreen ? "Exit full screen" : "Full screen"}
          </button>
        </div>
      </header>
      {locateAdmin && (
        <p
          className={`map-location-status ${location.status === "error" || location.status === "stale" ? "location-warning" : ""}`}
          role="status"
        >
          {location.message}
          {location.status === "tracking" &&
            (following
              ? " · Following your location"
              : " · Browsing map; select My location to follow")}
        </p>
      )}
      {mapLoading && !mapError && (
        <p className="map-note" role="status">
          Loading Google Maps…
        </p>
      )}
      {mapError && (
        <div className="error" role="alert">
          <p>{mapError}</p>
          <button
            className="secondary"
            onClick={() => setLoadAttempt((previous) => previous + 1)}
          >
            Retry Google Maps
          </button>
        </div>
      )}
      <div
        key={loadAttempt}
        ref={host}
        className="operations-map google-operations-map"
        role="region"
        aria-label="Google Maps live operations"
        hidden={Boolean(mapError)}
      />
      {filter === "offline" && (
        <div className="map-note">
          <strong>{offline.length} offline partners</strong>
          <p>Offline partners' coordinates are not displayed.</p>
          {offline.map((partner) => (
            <p key={partner.id}>
              {partner.name} · {partner.vehicle}
            </p>
          ))}
        </div>
      )}
      {driver && (
        <div className="map-partner-detail">
          <button onClick={() => setSelected(null)} className="secondary">
            Close partner
          </button>
          <h3>{driver.name}</h3>
          <p>
            {driver.vehicle} · {driver.id}
          </p>
          <p>
            {driver.fleetProfile?.category || "Independent partner"} ·{" "}
            {driver.busy ? "Busy" : "Available"}
          </p>
          <p>
            GPS updated {new Date(driver.location.updatedAt).toLocaleTimeString()} · ±
            {Math.round(driver.location.accuracy || 0)} m
          </p>
          {driver.activeJob && (
            <p>
              Active job: {driver.activeJob.id} · {driver.activeJob.status}{" "}
              {driver.activeJob.approach?.durationSeconds
                ? `· Pickup ETA ${Math.ceil(driver.activeJob.approach.durationSeconds / 60)} min`
                : ""}
            </p>
          )}
        </div>
      )}
      {!data.drivers.length && (
        <p className="map-note">
          No online partners have shared a fresh GPS location. Offline, stale and
          demonstration locations are excluded.
        </p>
      )}
    </section>
  );
}
