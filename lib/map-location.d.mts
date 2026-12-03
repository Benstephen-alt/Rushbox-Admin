export type BrowserPosition = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  timestamp: number;
};
export const defaultOperationsView: { center: [number, number]; zoom: number };
export function validMapPoint(point: any): boolean;
export function operationsPoints(drivers: any[], jobs: any[]): [number, number][];
export function browserLocation(
  position: GeolocationPosition,
  now?: number,
): BrowserPosition | null;
export function locationZoom(accuracy: number | null): number;
export function locationFailure(code: number): string;
