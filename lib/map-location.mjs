export const defaultOperationsView = { center: [9.082, 8.6753], zoom: 6 };

export function validMapPoint(point) {
  return (
    Number.isFinite(point?.latitude) &&
    Number.isFinite(point?.longitude) &&
    Math.abs(point.latitude) <= 90 &&
    Math.abs(point.longitude) <= 180
  );
}

export function operationsPoints(drivers, jobs) {
  const points = [];
  for (const driver of drivers) {
    if (validMapPoint(driver.location) && !driver.location.demo)
      points.push([driver.location.latitude, driver.location.longitude]);
  }
  for (const job of jobs) {
    for (const point of [
      job.pickupCoordinates || job.pickup,
      job.destinationCoordinates || job.destination,
    ]) {
      if (validMapPoint(point)) points.push([point.latitude, point.longitude]);
    }
    if (Array.isArray(job.route?.geometry?.coordinates)) {
      for (const point of job.route.geometry.coordinates) {
        if (
          Array.isArray(point) &&
          validMapPoint({ latitude: point[1], longitude: point[0] })
        )
          points.push([point[1], point[0]]);
      }
    }
  }
  return points;
}

export function browserLocation(position, now = Date.now()) {
  const point = {
    latitude: position?.coords?.latitude,
    longitude: position?.coords?.longitude,
  };
  if (!validMapPoint(point)) return null;
  const timestamp = position.timestamp;
  if (!Number.isFinite(timestamp) || now - timestamp > 60000 || timestamp - now > 60000)
    return null;
  return {
    ...point,
    accuracy:
      Number.isFinite(position.coords.accuracy) && position.coords.accuracy >= 0
        ? position.coords.accuracy
        : null,
    timestamp,
  };
}

export function locationZoom(accuracy) {
  return accuracy !== null && accuracy > 10000
    ? 9
    : accuracy !== null && accuracy > 1000
      ? 12
      : 15;
}

export function locationFailure(code) {
  if (code === 1)
    return "Location permission is blocked. Allow location for this site in your browser settings, then select My location.";
  if (code === 3)
    return "Location request timed out. Check that device location is enabled, then select My location to retry.";
  return "Your device could not provide a location. Enable device location, then select My location to retry.";
}
