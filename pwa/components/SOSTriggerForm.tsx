'use client';

import { useState, useCallback } from 'react';
import type { SOSLocation } from '@/lib/types';
import { triggerBystanderSOS } from '@/lib/api';

interface SOSTriggerFormProps {
  qrCode: string;
  token: string;
  onClose: () => void;
  onSuccess: (incidentId: string) => void;
}

type FormState = 'idle' | 'locating' | 'ready' | 'submitting' | 'success' | 'error';

export default function SOSTriggerForm({
  qrCode,
  token,
  onClose,
  onSuccess,
}: SOSTriggerFormProps) {
  const [formState, setFormState] = useState<FormState>('idle');
  const [location, setLocation] = useState<SOSLocation | null>(null);
  const [locationLabel, setLocationLabel] = useState<string>('');
  const [description, setDescription] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const getLocation = useCallback(async () => {
    setFormState('locating');
    if (!navigator.geolocation) {
      setLocationLabel('GPS not available');
      setFormState('ready');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLocation(loc);
        setLocationLabel(`${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)}`);
        setFormState('ready');
      },
      () => {
        setLocationLabel('Location unavailable — SOS will still be sent');
        setFormState('ready');
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  }, []);

  const handleSubmit = async () => {
    setFormState('submitting');
    setErrorMsg('');
    try {
      const result = await triggerBystanderSOS(qrCode, token, location, description);
      setFormState('success');
      onSuccess(result.incident_id);
    } catch (err) {
      setErrorMsg('Failed to send SOS. Please call 108 directly.');
      setFormState('error');
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.75)',
          zIndex: 100,
        }}
      />

      {/* Modal */}
      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          background: '#FFFFFF',
          borderRadius: '20px 20px 0 0',
          zIndex: 101,
          padding: '0 0 env(safe-area-inset-bottom)',
          maxHeight: '90dvh',
          overflowY: 'auto',
          boxShadow: '0 -8px 32px rgba(0,0,0,0.4)',
        }}
      >
        {/* Handle */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            paddingTop: '12px',
            paddingBottom: '4px',
          }}
        >
          <div
            style={{
              width: '40px',
              height: '4px',
              background: '#D1D5DB',
              borderRadius: '2px',
            }}
          />
        </div>

        <div style={{ padding: '16px 20px 28px' }}>
          {/* Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '20px',
            }}
          >
            <div>
              <h2
                style={{
                  fontSize: '20px',
                  fontWeight: '800',
                  color: '#111827',
                }}
              >
                🆘 Send SOS Alert
              </h2>
              <p style={{ fontSize: '13px', color: '#6B7280', marginTop: '2px' }}>
                Emergency responders will be dispatched
              </p>
            </div>
            <button
              onClick={onClose}
              style={{
                background: '#F3F4F6',
                border: 'none',
                borderRadius: '50%',
                width: '36px',
                height: '36px',
                fontSize: '18px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              ×
            </button>
          </div>

          {/* Location Step */}
          {formState === 'idle' && (
            <div>
              <p
                style={{
                  fontSize: '15px',
                  color: '#374151',
                  marginBottom: '20px',
                  lineHeight: '1.5',
                }}
              >
                Share your location so responders can find you faster.
              </p>
              <button
                onClick={getLocation}
                style={{
                  width: '100%',
                  background: '#16A34A',
                  color: '#FFFFFF',
                  fontSize: '17px',
                  fontWeight: '800',
                  padding: '18px',
                  borderRadius: '12px',
                  border: 'none',
                  cursor: 'pointer',
                  minHeight: '58px',
                  marginBottom: '12px',
                }}
              >
                📍 Share My Location
              </button>
              <button
                onClick={() => setFormState('ready')}
                style={{
                  width: '100%',
                  background: '#F3F4F6',
                  color: '#374151',
                  fontSize: '15px',
                  fontWeight: '600',
                  padding: '14px',
                  borderRadius: '12px',
                  border: 'none',
                  cursor: 'pointer',
                  minHeight: '48px',
                }}
              >
                Skip — Continue Without Location
              </button>
            </div>
          )}

          {/* Locating */}
          {formState === 'locating' && (
            <div style={{ textAlign: 'center', padding: '24px 0' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  border: '4px solid #D1D5DB',
                  borderTop: '4px solid #16A34A',
                  borderRadius: '50%',
                  animation: 'spin 0.8s linear infinite',
                  margin: '0 auto 12px',
                }}
              />
              <p style={{ color: '#6B7280', fontSize: '15px' }}>Getting your location…</p>
              <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
          )}

          {/* Ready — Description + Confirm */}
          {(formState === 'ready' || formState === 'error') && (
            <div>
              {/* Location display */}
              <div
                style={{
                  background: location ? '#F0FDF4' : '#FFF7ED',
                  border: `1px solid ${location ? '#86EFAC' : '#FED7AA'}`,
                  borderRadius: '10px',
                  padding: '10px 14px',
                  marginBottom: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <span style={{ fontSize: '18px' }}>{location ? '📍' : '⚠️'}</span>
                <span
                  style={{
                    fontSize: '13px',
                    color: location ? '#15803D' : '#92400E',
                    fontWeight: '600',
                  }}
                >
                  {locationLabel || 'Location not shared'}
                </span>
              </div>

              {/* Description */}
              <label
                style={{
                  display: 'block',
                  fontSize: '13px',
                  fontWeight: '700',
                  color: '#374151',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  marginBottom: '8px',
                }}
              >
                What do you see? (optional)
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Car accident, person unconscious, truck collision..."
                rows={3}
                style={{
                  width: '100%',
                  padding: '12px',
                  borderRadius: '10px',
                  border: '2px solid #D1D5DB',
                  fontSize: '15px',
                  color: '#111827',
                  background: '#FAFAFA',
                  resize: 'none',
                  marginBottom: '16px',
                  outline: 'none',
                  lineHeight: '1.5',
                }}
                onFocus={(e) => {
                  e.target.style.border = '2px solid #2563EB';
                }}
                onBlur={(e) => {
                  e.target.style.border = '2px solid #D1D5DB';
                }}
              />

              {errorMsg && (
                <div
                  style={{
                    background: '#FEF2F2',
                    border: '1px solid #FCA5A5',
                    borderRadius: '8px',
                    padding: '10px 12px',
                    marginBottom: '12px',
                    color: '#DC2626',
                    fontSize: '14px',
                    fontWeight: '600',
                  }}
                >
                  ⚠️ {errorMsg}
                </div>
              )}

              <button
                onClick={handleSubmit}
                style={{
                  width: '100%',
                  background: '#EA580C',
                  color: '#FFFFFF',
                  fontSize: '19px',
                  fontWeight: '900',
                  padding: '18px',
                  borderRadius: '12px',
                  border: 'none',
                  cursor: 'pointer',
                  minHeight: '60px',
                  boxShadow: '0 4px 16px rgba(234,88,12,0.4)',
                  letterSpacing: '0.5px',
                }}
              >
                🆘 CONFIRM — SEND SOS NOW
              </button>
            </div>
          )}

          {/* Submitting */}
          {formState === 'submitting' && (
            <div style={{ textAlign: 'center', padding: '24px 0' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  border: '4px solid #FED7AA',
                  borderTop: '4px solid #EA580C',
                  borderRadius: '50%',
                  animation: 'spin 0.8s linear infinite',
                  margin: '0 auto 12px',
                }}
              />
              <p style={{ color: '#374151', fontSize: '15px', fontWeight: '600' }}>
                Sending emergency alert…
              </p>
              <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
