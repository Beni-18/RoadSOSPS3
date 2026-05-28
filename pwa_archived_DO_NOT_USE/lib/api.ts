import type { VictimData, SOSResponse, SOSLocation } from './types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export async function getVictimData(qrCode: string): Promise<VictimData> {
  const response = await fetch(`${API_URL}/v1/bystander/${qrCode}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    cache: 'no-store',
  });

  if (response.status === 404) {
    throw new Error('NOT_FOUND');
  }
  if (response.status === 410) {
    throw new Error('EXPIRED');
  }
  if (!response.ok) {
    throw new Error(`HTTP_ERROR_${response.status}`);
  }

  const data = await response.json();
  return data as VictimData;
}

export async function triggerBystanderSOS(
  qrCode: string,
  token: string,
  location: SOSLocation | null,
  description: string
): Promise<SOSResponse> {
  const body: Record<string, unknown> = {
    token,
    description: description.trim() || null,
  };

  if (location) {
    body.location = {
      lat: location.lat,
      lng: location.lng,
    };
  }

  const response = await fetch(`${API_URL}/v1/bystander/${qrCode}/sos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (response.status === 404) {
    throw new Error('NOT_FOUND');
  }
  if (response.status === 410) {
    throw new Error('EXPIRED');
  }
  if (!response.ok) {
    throw new Error(`HTTP_ERROR_${response.status}`);
  }

  const data = await response.json();
  return data as SOSResponse;
}
