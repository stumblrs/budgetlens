/**
 * Official surface/land area (km²) and geopolitical zone for all 36 Nigerian States + FCT.
 *
 * Source: National Bureau of Statistics / Wikipedia "List of Nigerian states by area".
 * Total ≈ 923,768 km² (Nigerian Federation).
 */

export interface StateGeographyMeta {
  state: string;
  areaKm2: number;
  zone: 'North West' | 'North East' | 'North Central' | 'South West' | 'South East' | 'South South';
}

export const STATE_GEOGRAPHY: Record<string, StateGeographyMeta> = {
  'Niger': { state: 'Niger', areaKm2: 76363, zone: 'North Central' },
  'Borno': { state: 'Borno', areaKm2: 70898, zone: 'North East' },
  'Taraba': { state: 'Taraba', areaKm2: 54473, zone: 'North East' },
  'Kaduna': { state: 'Kaduna', areaKm2: 46053, zone: 'North West' },
  'Bauchi': { state: 'Bauchi', areaKm2: 45893, zone: 'North East' },
  'Yobe': { state: 'Yobe', areaKm2: 45502, zone: 'North East' },
  'Zamfara': { state: 'Zamfara', areaKm2: 39762, zone: 'North West' },
  'Adamawa': { state: 'Adamawa', areaKm2: 36917, zone: 'North East' },
  'Kwara': { state: 'Kwara', areaKm2: 36825, zone: 'North Central' },
  'Kebbi': { state: 'Kebbi', areaKm2: 36800, zone: 'North West' },
  'Benue': { state: 'Benue', areaKm2: 34059, zone: 'North Central' },
  'Plateau': { state: 'Plateau', areaKm2: 30913, zone: 'North Central' },
  'Kogi': { state: 'Kogi', areaKm2: 29833, zone: 'North Central' },
  'Oyo': { state: 'Oyo', areaKm2: 28454, zone: 'South West' },
  'Nasarawa': { state: 'Nasarawa', areaKm2: 27117, zone: 'North Central' },
  'Sokoto': { state: 'Sokoto', areaKm2: 25973, zone: 'North West' },
  'Katsina': { state: 'Katsina', areaKm2: 24192, zone: 'North West' },
  'Jigawa': { state: 'Jigawa', areaKm2: 23154, zone: 'North West' },
  'Cross River': { state: 'Cross River', areaKm2: 22590, zone: 'South South' },
  'Kano': { state: 'Kano', areaKm2: 20131, zone: 'North West' },
  'Edo': { state: 'Edo', areaKm2: 19559, zone: 'South South' },
  'Gombe': { state: 'Gombe', areaKm2: 18768, zone: 'North East' },
  'Delta': { state: 'Delta', areaKm2: 17698, zone: 'South South' },
  'Ogun': { state: 'Ogun', areaKm2: 16762, zone: 'South West' },
  'Ondo': { state: 'Ondo', areaKm2: 15500, zone: 'South West' },
  'Rivers': { state: 'Rivers', areaKm2: 11077, zone: 'South South' },
  'Bayelsa': { state: 'Bayelsa', areaKm2: 10773, zone: 'South South' },
  'Osun': { state: 'Osun', areaKm2: 9251, zone: 'South West' },
  'FCT': { state: 'FCT', areaKm2: 7315, zone: 'North Central' },
  'Enugu': { state: 'Enugu', areaKm2: 7161, zone: 'South East' },
  'Akwa Ibom': { state: 'Akwa Ibom', areaKm2: 7081, zone: 'South South' },
  'Ekiti': { state: 'Ekiti', areaKm2: 6353, zone: 'South West' },
  'Abia': { state: 'Abia', areaKm2: 6320, zone: 'South East' },
  'Ebonyi': { state: 'Ebonyi', areaKm2: 5670, zone: 'South East' },
  'Imo': { state: 'Imo', areaKm2: 5530, zone: 'South East' },
  'Anambra': { state: 'Anambra', areaKm2: 4844, zone: 'South East' },
  'Lagos': { state: 'Lagos', areaKm2: 3577, zone: 'South West' },
};

export const TOTAL_NIGERIA_AREA_KM2 = Object.values(STATE_GEOGRAPHY).reduce(
  (acc, s) => acc + s.areaKm2,
  0
);
