export interface FareSettings {
  baseFare: number;
  baseDistanceKm: number;
  additionalFarePerKm: number;
  updatedAt?: string;
}

export interface TripFareQuote {
  distanceKm: number;
  fare: number;
  settings: FareSettings;
}
