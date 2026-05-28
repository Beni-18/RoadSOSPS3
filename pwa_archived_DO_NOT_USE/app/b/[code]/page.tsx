'use client';

import { useState, useEffect, use } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

interface VictimData {
  victim_name: string;
  blood_group: string | null;
  critical_allergies: string[];
  conditions: string[];
  medications: string[];
  emergency_contacts: Array<{ name: string; phone_masked: string }>;
  emergency_numbers: { ambulance: string; police: string };
  bystander_sos_token: string;
}

interface PageProps {
  params: Promise<{ code: string }>;
}

export default function BystanderPortal({ params }: PageProps) {
  const { code } = use(params);
  const [victim, setVictim] = useState<VictimData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sosState, setSosState] = useState<'idle' | 'confirming' | 'sending' | 'sent' | 'error'>('idle');
  const [incidentId, setIncidentId] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    fetch(`${API_URL}/v1/bystander/${code}`)
      .then(r => {
        if (!r.ok) throw new Error(r.status === 404 ? 'QR code not found' : 'Failed to load emergency data');
        return r.json();
      })
      .then(setVictim)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));

    // Pre-fetch GPS
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => {}
      );
    }
  }, [code]);

  const handleTriggerSOS = async () => {
    if (sosState === 'confirming') {
      setSosState('sending');
      try {
        const resp = await fetch(`${API_URL}/v1/bystander/${code}/sos`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bystander_sos_token: victim!.bystander_sos_token,
            bystander_location: userLocation,
            description: 'Triggered by bystander via QR code',
          }),
        });
        if (!resp.ok) throw new Error('Dispatch failed');
        const data = await resp.json();
        setIncidentId(data.incident_id);
        setSosState('sent');
      } catch (e) {
        setSosState('error');
      }
    } else {
      setSosState('confirming');
    }
  };

  if (loading) return (
    <div style={styles.center}>
      <div style={styles.spinner} />
      <p style={{ color: '#94A3B8', marginTop: 16 }}>Loading emergency data...</p>
    </div>
  );

  if (error) return (
    <div style={styles.center}>
      <div style={styles.errorIcon}>⚠️</div>
      <h2 style={{ color: '#F87171', marginBottom: 8 }}>QR Code Invalid</h2>
      <p style={{ color: '#94A3B8', textAlign: 'center', maxWidth: 280 }}>{error}</p>
      <a href="tel:108" style={styles.callButton}>📞 Call 108 Immediately</a>
    </div>
  );

  if (!victim) return null;

  return (
    <div style={styles.container}>
      {/* Emergency Header */}
      <div style={styles.header}>
        <span style={styles.headerIcon}>🚨</span>
        <div>
          <h1 style={styles.headerTitle}>EMERGENCY</h1>
          <p style={styles.headerSub}>Medical info for {victim.victim_name}</p>
        </div>
      </div>

      {/* BLOOD GROUP — Most critical, always first */}
      <div style={styles.bloodGroupCard}>
        <span style={styles.bloodIcon}>🩸</span>
        <div>
          <p style={styles.bloodLabel}>BLOOD GROUP</p>
          <p style={styles.bloodValue}>{victim.blood_group || 'NOT ON FILE'}</p>
        </div>
      </div>

      {/* Allergies — Orange warning */}
      {victim.critical_allergies.length > 0 && (
        <div style={styles.allergyCard}>
          <span style={styles.allergyIcon}>⚠️</span>
          <div>
            <p style={styles.allergyLabel}>CRITICAL ALLERGIES</p>
            <p style={styles.allergyValue}>{victim.critical_allergies.join(', ')}</p>
            <p style={styles.allergyNote}>DO NOT administer these substances</p>
          </div>
        </div>
      )}

      {/* Conditions */}
      {victim.conditions.length > 0 && (
        <div style={styles.card}>
          <p style={styles.cardLabel}>Medical Conditions</p>
          <p style={styles.cardValue}>{victim.conditions.join(', ')}</p>
        </div>
      )}

      {/* Emergency Actions */}
      <div style={styles.actionsSection}>
        <a href={`tel:${victim.emergency_numbers.ambulance}`} style={styles.callBigButton}>
          📞 CALL {victim.emergency_numbers.ambulance} NOW
        </a>

        {sosState === 'sent' ? (
          <div style={styles.successCard}>
            <p style={styles.successTitle}>✅ Emergency Services Alerted</p>
            <p style={styles.successSub}>Incident ID: {incidentId}</p>
            <p style={styles.successSub}>Help is on the way. Stay with the victim.</p>
          </div>
        ) : (
          <button
            onClick={handleTriggerSOS}
            disabled={sosState === 'sending'}
            style={{
              ...styles.sosButton,
              backgroundColor: sosState === 'confirming' ? '#B45309' : '#EA580C',
              cursor: sosState === 'sending' ? 'not-allowed' : 'pointer',
            }}
          >
            {sosState === 'sending' ? '⏳ Sending...' :
             sosState === 'confirming' ? '⚠️ TAP AGAIN TO CONFIRM SOS' :
             sosState === 'error' ? '❌ Failed — Tap to retry' :
             '🆘 TRIGGER EMERGENCY SOS'}
          </button>
        )}

        {sosState === 'confirming' && (
          <p style={styles.confirmNote}>
            This will alert all emergency contacts and dispatch services
          </p>
        )}

        <a href="/first-aid" style={styles.firstAidButton}>
          🩹 FIRST AID GUIDE
        </a>
      </div>

      {/* Emergency contacts */}
      {victim.emergency_contacts.length > 0 && (
        <div style={styles.card}>
          <p style={styles.cardLabel}>Emergency Contacts</p>
          {victim.emergency_contacts.map((c, i) => (
            <p key={i} style={styles.contactLine}>
              {c.name} — {c.phone_masked}
            </p>
          ))}
        </div>
      )}

      {/* Location info */}
      {userLocation && (
        <div style={styles.card}>
          <p style={styles.cardLabel}>Your Location (shared with services)</p>
          <p style={styles.cardValue}>
            {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
          </p>
          <a
            href={`https://maps.google.com/?q=${userLocation.lat},${userLocation.lng}`}
            target="_blank"
            rel="noreferrer"
            style={{ color: '#60A5FA', fontSize: 13 }}
          >
            Open in Google Maps →
          </a>
        </div>
      )}

      <p style={styles.footer}>RoadSOS Emergency System • {new Date().toLocaleTimeString()}</p>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: { maxWidth: 480, margin: '0 auto', padding: '16px', paddingBottom: 48 },
  center: {
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    justifyContent: 'center', minHeight: '100vh', padding: 24,
  },
  spinner: {
    width: 48, height: 48, border: '4px solid #1E293B',
    borderTop: '4px solid #DC2626', borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  errorIcon: { fontSize: 64, marginBottom: 16 },
  header: {
    display: 'flex', alignItems: 'center', gap: 12, padding: '20px 0 16px',
    borderBottom: '1px solid #1E293B', marginBottom: 20,
  },
  headerIcon: { fontSize: 40 },
  headerTitle: { margin: 0, color: '#EF4444', fontSize: 28, fontWeight: 900, letterSpacing: 2 },
  headerSub: { margin: '4px 0 0', color: '#94A3B8', fontSize: 14 },
  bloodGroupCard: {
    backgroundColor: '#1C1917', border: '2px solid #DC2626', borderRadius: 16,
    padding: '20px 24px', display: 'flex', alignItems: 'center', gap: 16,
    marginBottom: 12,
  },
  bloodIcon: { fontSize: 40 },
  bloodLabel: { margin: 0, color: '#F87171', fontSize: 11, fontWeight: 700, letterSpacing: 2, textTransform: 'uppercase' },
  bloodValue: { margin: '4px 0 0', color: '#FFFFFF', fontSize: 44, fontWeight: 900, lineHeight: 1 },
  allergyCard: {
    backgroundColor: '#1C0A00', border: '2px solid #EA580C', borderRadius: 16,
    padding: '16px 24px', display: 'flex', alignItems: 'flex-start', gap: 12,
    marginBottom: 12,
  },
  allergyIcon: { fontSize: 28, marginTop: 4 },
  allergyLabel: { margin: 0, color: '#FB923C', fontSize: 11, fontWeight: 700, letterSpacing: 2, textTransform: 'uppercase' },
  allergyValue: { margin: '4px 0', color: '#FED7AA', fontSize: 20, fontWeight: 800 },
  allergyNote: { margin: 0, color: '#9A3412', fontSize: 12 },
  card: {
    backgroundColor: '#1E293B', borderRadius: 14, padding: '14px 18px', marginBottom: 12,
  },
  cardLabel: { margin: '0 0 6px', color: '#64748B', fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', fontWeight: 700 },
  cardValue: { margin: 0, color: '#E2E8F0', fontSize: 16, fontWeight: 600, lineHeight: 1.5 },
  actionsSection: { display: 'flex', flexDirection: 'column', gap: 12, margin: '20px 0' },
  callBigButton: {
    display: 'block', textAlign: 'center', backgroundColor: '#DC2626', color: '#FFFFFF',
    padding: '20px', borderRadius: 16, textDecoration: 'none', fontSize: 20, fontWeight: 900,
    letterSpacing: 0.5,
  },
  callButton: {
    display: 'block', textAlign: 'center', backgroundColor: '#DC2626', color: '#FFFFFF',
    padding: '16px 32px', borderRadius: 12, textDecoration: 'none', fontSize: 18, fontWeight: 800,
    marginTop: 16,
  },
  sosButton: {
    width: '100%', border: 'none', color: '#FFFFFF', padding: '20px', borderRadius: 16,
    fontSize: 18, fontWeight: 900, letterSpacing: 0.5,
  },
  confirmNote: { color: '#F97316', textAlign: 'center', fontSize: 13, margin: '-4px 0 0' },
  firstAidButton: {
    display: 'block', textAlign: 'center', backgroundColor: '#1E40AF', color: '#FFFFFF',
    padding: '16px', borderRadius: 16, textDecoration: 'none', fontSize: 17, fontWeight: 700,
  },
  successCard: {
    backgroundColor: '#052E16', border: '2px solid #16A34A', borderRadius: 16, padding: 20,
  },
  successTitle: { color: '#4ADE80', fontWeight: 900, fontSize: 18, margin: '0 0 8px' },
  successSub: { color: '#86EFAC', fontSize: 14, margin: '4px 0' },
  contactLine: { color: '#CBD5E1', fontSize: 15, margin: '4px 0' },
  footer: { textAlign: 'center', color: '#334155', fontSize: 12, marginTop: 32 },
};
