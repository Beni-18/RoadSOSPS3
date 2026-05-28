/**
 * services/types.ts — Shared type definitions for sensor services.
 */

export interface SensorWindow {
  data: number[][];
  timestamp: number;
  gpsSpeed: number;
}

export interface SensorSample {
  x: number;
  y: number;
  z: number;
  ts: number;
}

export interface GPSSample {
  speed: number;
  ts: number;
  lat: number;
  lng: number;
  accuracy: number;
}
