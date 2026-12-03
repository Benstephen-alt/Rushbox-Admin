// Google Maps test double: no external requests or billable map loads.
(() => {
  const registry = new WeakMap();
  const state = { maps: [], markers: [], paths: [] };
  window.__googleMapTest = state;
  function listen(target, name, callback, once = false) {
    let events = registry.get(target);
    if (!events) {
      events = new Map();
      registry.set(target, events);
    }
    if (!events.has(name)) events.set(name, []);
    const entry = { callback, once };
    events.get(name).push(entry);
    return {
      remove() {
        events.set(
          name,
          events.get(name).filter((item) => item !== entry),
        );
      },
    };
  }
  function emit(target, name) {
    if (name === "resize") target.render?.();
    const entries = registry.get(target)?.get(name) || [];
    for (const entry of [...entries]) {
      if (entry.once)
        registry.get(target).set(
          name,
          entries.filter((item) => item !== entry),
        );
      entry.callback();
    }
  }
  const literal = (value) => ({
    lat: typeof value.lat === "function" ? value.lat() : value.lat,
    lng: typeof value.lng === "function" ? value.lng() : value.lng,
  });
  class MapView {
    constructor(host, options) {
      this.host = host;
      this.center = literal(options.center);
      this.zoom = options.zoom;
      this.markers = new Set();
      host.classList.add("gm-style");
      host.style.position = "relative";
      host.style.overflow = "hidden";
      host.style.background =
        "repeating-linear-gradient(0deg,#edf1f4 0px,#edf1f4 63px,#dde5eb 64px)";
      host.addEventListener("mousedown", (event) => {
        this.drag = {
          x: event.clientX,
          y: event.clientY,
          center: { ...this.center },
          started: false,
        };
      });
      host.addEventListener("mousemove", (event) => {
        if (!this.drag || !(event.buttons & 1)) return;
        if (!this.drag.started) {
          this.drag.started = true;
          emit(this, "dragstart");
        }
        const scale = (256 * 2 ** this.zoom) / 360;
        this.center = {
          lat: this.drag.center.lat + (event.clientY - this.drag.y) / scale,
          lng: this.drag.center.lng - (event.clientX - this.drag.x) / scale,
        };
        this.render();
      });
      host.addEventListener("mouseup", () => {
        this.drag = null;
      });
      state.maps.push(this);
    }
    addListener(name, callback) {
      return listen(this, name, callback);
    }
    setCenter(value) {
      this.center = literal(value);
      this.render();
      queueMicrotask(() => emit(this, "idle"));
    }
    panTo(value) {
      this.setCenter(value);
    }
    getCenter() {
      const { lat, lng } = this.center;
      return { lat: () => lat, lng: () => lng };
    }
    setZoom(value) {
      this.zoom = value;
      this.render();
      queueMicrotask(() => emit(this, "idle"));
    }
    getZoom() {
      return this.zoom;
    }
    getDiv() {
      return this.host;
    }
    fitBounds(bounds) {
      const points = bounds.points;
      const lat = points.map((p) => p.lat),
        lng = points.map((p) => p.lng);
      this.center = {
        lat: (Math.min(...lat) + Math.max(...lat)) / 2,
        lng: (Math.min(...lng) + Math.max(...lng)) / 2,
      };
      this.zoom = 15;
      this.render();
      queueMicrotask(() => emit(this, "idle"));
    }
    render() {
      for (const marker of this.markers) marker.render();
    }
  }
  class Bounds {
    constructor() {
      this.points = [];
    }
    extend(point) {
      this.points.push(literal(point));
      return this;
    }
  }
  class Marker {
    constructor(options) {
      this.content = options.content;
      this.node = document.createElement("div");
      this.node.style.position = "absolute";
      this.node.style.transform = "translate(-50%,-100%)";
      this.node.append(this.content);
      this.node.addEventListener("click", () => emit(this, "click"));
      this.position = options.position;
      this.title = options.title;
      this.map = options.map;
      state.markers.push(this);
    }
    set map(value) {
      this._map?.markers.delete(this);
      this.node?.remove();
      this._map = value;
      if (value) {
        value.markers.add(this);
        value.host.append(this.node);
        this.render();
      }
    }
    get map() {
      return this._map;
    }
    set position(value) {
      this._position = value ? literal(value) : null;
      this.render();
    }
    get position() {
      return this._position;
    }
    set title(value) {
      if (this.node) this.node.title = value || "";
    }
    get title() {
      return this.node?.title;
    }
    addListener(name, callback) {
      return listen(this, name, callback);
    }
    render() {
      if (!this.node || !this._map || !this._position) return;
      const map = this._map,
        scale = (256 * 2 ** map.zoom) / 360;
      this.node.style.left =
        map.host.clientWidth / 2 + (this._position.lng - map.center.lng) * scale + "px";
      this.node.style.top =
        map.host.clientHeight / 2 + (map.center.lat - this._position.lat) * scale + "px";
    }
  }
  class Circle {
    constructor(options) {
      this.map = options.map;
      this.center = options.center;
      this.radius = options.radius;
    }
    setMap(map) {
      this.map = map;
    }
    setCenter(point) {
      this.center = point;
    }
    setRadius(radius) {
      this.radius = radius;
    }
  }
  class Polyline {
    constructor(options) {
      this.map = options.map;
      this.path = options.path;
      state.paths.push(this);
    }
    setMap(map) {
      this.map = map;
    }
  }
  class InfoWindow {
    constructor() {
      this.node = document.createElement("div");
      this.node.className = "gm-style-iw";
    }
    setContent(content) {
      this.node.replaceChildren(content);
    }
    open({ map }) {
      map.host.append(this.node);
    }
    close() {
      this.node.remove();
    }
  }
  const previous = window.google?.maps || {};
  const sdk = Object.assign(previous, {
    Map: MapView,
    LatLngBounds: Bounds,
    Circle,
    Polyline,
    InfoWindow,
    marker: { AdvancedMarkerElement: Marker },
    event: {
      addListenerOnce: (target, name, fn) => listen(target, name, fn, true),
      clearInstanceListeners: (target) => registry.delete(target),
      trigger: emit,
    },
  });
  sdk.importLibrary = async () => sdk;
  window.google = { ...(window.google || {}), maps: sdk };
  const script = document.currentScript;
  const callback = new URL(script.src).searchParams.get("callback");
  callback?.split(".").reduce((value, key) => value?.[key], window)?.();
})();
