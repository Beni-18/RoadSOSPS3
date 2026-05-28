'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';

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
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100dvh' }}>
      <div className="animate-spin-slow" style={{ width: 50, height: 50, border: '4px solid hsl(var(--primary-red) / 0.3)', borderTopColor: 'hsl(var(--primary-red))', borderRadius: '50%' }} />
      <p style={{ color: 'hsl(var(--text-muted))', marginTop: 24, fontSize: 16, fontWeight: 500 }}>Accessing emergency profile...</p>
    </div>
  );

  if (error) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100dvh', padding: 24 }}>
      <div style={{ fontSize: 64, marginBottom: 16 }}>⚠️</div>
      <h2 style={{ color: 'hsl(var(--primary-red))', marginBottom: 12, fontSize: 24, fontWeight: 800 }}>Invalid QR Code</h2>
      <p style={{ color: 'hsl(var(--text-muted))', textAlign: 'center', maxWidth: 300, marginBottom: 32 }}>{error}</p>
      <a href="tel:108" style={{ background: 'hsl(var(--primary-red))', color: 'white', padding: '16px 32px', borderRadius: 12, fontWeight: 700, textDecoration: 'none' }}>📞 Call 108 Immediately</a>
    </div>
  );

  if (!victim) return null;

  return (
    <main style={{ maxWidth: 500, margin: '0 auto', padding: '20px', minHeight: '100dvh', position: 'relative' }}>
      {/* Background glow effects */}
      <div style={{
        position: 'absolute',
        top: '5%',
        left: '50%',
        transform: 'translateX(-50%)',
        width: '100%',
        height: '300px',
        background: 'radial-gradient(circle, hsl(var(--primary-red) / 0.1) 0%, transparent 70%)',
        zIndex: 0,
        pointerEvents: 'none'
      }} />

      <div style={{ position: 'relative', zIndex: 10 }}>
        {/* Emergency Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '24px 0', borderBottom: '1px solid hsl(var(--glass-border))', marginBottom: 24 }}>
          <div className="animate-siren" style={{ fontSize: 32, background: 'hsl(var(--bg-darker))', padding: 12, borderRadius: 16, border: '1px solid hsl(var(--primary-red))' }}>🚨</div>
          <div>
            <h1 style={{ margin: 0, color: 'hsl(var(--primary-red))', fontSize: 28, fontWeight: 900, letterSpacing: 1 }}>EMERGENCY</h1>
            <p style={{ margin: '4px 0 0', color: 'hsl(var(--text-muted))', fontSize: 14 }}>Profile for <strong>{victim.victim_name}</strong></p>
          </div>
        </div>

        {/* BLOOD GROUP — Most critical */}
        <div className="glass-panel" style={{ 
          background: 'hsl(var(--bg-darker))', 
          border: '2px solid hsl(var(--primary-red))', 
          padding: '24px', 
          display: 'flex', 
          alignItems: 'center', 
          gap: 20,
          marginBottom: 16,
          boxShadow: '0 8px 24px hsl(var(--primary-red) / 0.15)'
        }}>
          <span style={{ fontSize: 48 }}>🩸</span>
          <div>
            <p style={{ margin: 0, color: 'hsl(var(--primary-red))', fontSize: 12, fontWeight: 800, letterSpacing: 2, textTransform: 'uppercase' }}>Blood Group</p>
            <p style={{ margin: '4px 0 0', color: 'white', fontSize: 48, fontWeight: 900, lineHeight: 1 }}>{victim.blood_group || 'UNKNOWN'}</p>
          </div>
        </div>

        {/* Allergies — Warning */}
        {victim.critical_allergies.length > 0 && (
          <div className="glass-panel" style={{ 
            background: 'hsl(var(--warning-orange-bg))', 
            border: '2px solid hsl(var(--warning-orange))', 
            padding: '20px 24px', 
            display: 'flex', 
            alignItems: 'flex-start', 
            gap: 16,
            marginBottom: 16 
          }}>
            <span style={{ fontSize: 32, marginTop: 4 }}>⚠️</span>
            <div>
              <p style={{ margin: 0, color: 'hsl(var(--warning-orange))', fontSize: 12, fontWeight: 800, letterSpacing: 1, textTransform: 'uppercase' }}>Critical Allergies</p>
              <p style={{ margin: '8px 0', color: 'white', fontSize: 20, fontWeight: 700 }}>{victim.critical_allergies.join(', ')}</p>
              <p style={{ margin: 0, color: 'hsl(var(--warning-orange))', fontSize: 13, fontWeight: 500 }}>DO NOT administer these substances</p>
            </div>
          </div>
        )}

        {/* Conditions */}
        {victim.conditions.length > 0 && (
          <div className="glass-panel" style={{ padding: '16px 20px', marginBottom: 16 }}>
            <p style={{ margin: '0 0 8px', color: 'hsl(var(--text-muted))', fontSize: 12, textTransform: 'uppercase', fontWeight: 700, letterSpacing: 1 }}>Medical Conditions</p>
            <p style={{ margin: 0, color: 'white', fontSize: 16, fontWeight: 600 }}>{victim.conditions.join(', ')}</p>
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, margin: '32px 0' }}>
          <a href={`tel:${victim.emergency_numbers.ambulance}`} className="glass-panel" style={{
            display: 'block', textAlign: 'center', background: 'hsl(var(--primary-red))', color: 'white',
            padding: '20px', borderRadius: 16, textDecoration: 'none', fontSize: 22, fontWeight: 900,
            border: 'none', boxShadow: '0 4px 16px hsl(var(--primary-red) / 0.4)'
          }}>
            📞 CALL {victim.emergency_numbers.ambulance} NOW
          </a>

          {sosState === 'sent' ? (
            <div className="glass-panel" style={{ background: 'hsl(var(--success-green) / 0.1)', border: '2px solid hsl(var(--success-green))', padding: 24, textAlign: 'center' }}>
              <p style={{ color: 'hsl(var(--success-green))', fontWeight: 900, fontSize: 18, margin: '0 0 8px' }}>✅ Emergency Alerted</p>
              <p style={{ color: 'white', fontSize: 14, margin: '4px 0' }}>Help is on the way. Stay with the victim.</p>
              <p style={{ color: 'hsl(var(--text-muted))', fontSize: 12, margin: '8px 0 0' }}>Incident ID: {incidentId}</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                onClick={handleTriggerSOS}
                disabled={sosState === 'sending'}
                style={{
                  width: '100%', 
                  background: sosState === 'confirming' ? 'hsl(var(--warning-orange))' : 'hsl(var(--bg-darker))',
                  border: `2px solid ${sosState === 'confirming' ? 'hsl(var(--warning-orange))' : 'hsl(var(--primary-red))'}`,
                  color: sosState === 'confirming' ? 'hsl(var(--bg-darker))' : 'hsl(var(--primary-red))', 
                  padding: '18px', 
                  borderRadius: 16,
                  fontSize: 18, 
                  fontWeight: 800,
                  transition: 'all 0.3s'
                }}
              >
                {sosState === 'sending' ? '⏳ SENDING ALERTS...' :
                 sosState === 'confirming' ? '⚠️ TAP AGAIN TO CONFIRM' :
                 sosState === 'error' ? '❌ FAILED — TAP TO RETRY' :
                 '🆘 ALERT CONTACTS & SERVICES'}
              </button>
              {sosState === 'confirming' && (
                <p style={{ color: 'hsl(var(--warning-orange))', textAlign: 'center', fontSize: 13, fontWeight: 600 }}>This will notify family & nearby responders</p>
              )}
            </div>
          )}

          <Link href="/first-aid" className="glass-panel" style={{
            display: 'block', textAlign: 'center', padding: '18px', textDecoration: 'none', 
            color: 'white', fontSize: 16, fontWeight: 700
          }}>
            🩹 VIEW FIRST AID GUIDE
          </Link>
        </div>

        {/* Emergency Contacts */}
        {victim.emergency_contacts.length > 0 && (
          <div className="glass-panel" style={{ padding: '16px 20px', marginBottom: 16 }}>
            <p style={{ margin: '0 0 12px', color: 'hsl(var(--text-muted))', fontSize: 12, textTransform: 'uppercase', fontWeight: 700, letterSpacing: 1 }}>Emergency Contacts</p>
            {victim.emergency_contacts.map((c, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: i !== victim.emergency_contacts.length - 1 ? '1px solid hsl(var(--glass-border))' : 'none', padding: '8px 0' }}>
                <span style={{ color: 'white', fontWeight: 600 }}>{c.name}</span>
                <span style={{ color: 'hsl(var(--text-muted))' }}>{c.phone_masked}</span>
              </div>
            ))}
          </div>
        )}

        <p style={{ textAlign: 'center', color: 'hsl(var(--text-muted))', fontSize: 12, marginTop: 40, fontWeight: 500 }}>
          RoadSOS Emergency System • {new Date().toLocaleTimeString()}
        </p>
      </div>
    </main>
  );
}
