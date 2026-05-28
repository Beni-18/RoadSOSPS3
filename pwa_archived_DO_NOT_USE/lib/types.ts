export interface VictimData {
  victim_name: string;
  blood_group: string | null;
  critical_allergies: string[];
  conditions: string[];
  emergency_contacts: Array<{ name: string; phone_masked: string }>;
  emergency_numbers: { ambulance: string; police: string };
  first_aid_guide: string;
  bystander_sos_token: string;
}

export interface SOSResponse {
  incident_id: string;
  dispatched: boolean;
}

export interface SOSLocation {
  lat: number;
  lng: number;
}

export type QRStatus = 'loading' | 'found' | 'not_found' | 'expired' | 'error';
