'use client';

import type { VictimData } from '@/lib/types';

interface MedicalCardProps {
  victim: VictimData;
}

export default function MedicalCard({ victim }: MedicalCardProps) {
  const firstName = victim.victim_name?.split(' ')[0] || 'Victim';
  const hasAllergies = victim.critical_allergies && victim.critical_allergies.length > 0;
  const hasConditions = victim.conditions && victim.conditions.length > 0;
  const hasBloodGroup = !!victim.blood_group;

  return (
    <div
      style={{
        background: '#FFFFFF',
        borderRadius: '16px',
        overflow: 'hidden',
        boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
        margin: '0 0 16px 0',
      }}
    >
      {/* Header */}
      <div
        style={{
          background: '#111827',
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <span style={{ fontSize: '18px' }}>🪪</span>
        <span
          style={{
            color: '#F9FAFB',
            fontSize: '13px',
            fontWeight: '700',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
          }}
        >
          Medical ID — {firstName}
        </span>
      </div>

      {/* Blood Group — MOST PROMINENT */}
      <div
        style={{
          background: hasBloodGroup ? '#FEF2F2' : '#F3F4F6',
          padding: '20px 20px 16px',
          borderBottom: '2px solid #FCA5A5',
          display: 'flex',
          alignItems: 'center',
          gap: '16px',
        }}
      >
        <span style={{ fontSize: '36px' }}>🩸</span>
        <div>
          <p
            style={{
              fontSize: '12px',
              fontWeight: '700',
              color: '#991B1B',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              marginBottom: '2px',
            }}
          >
            Blood Group
          </p>
          <p
            style={{
              fontSize: '48px',
              fontWeight: '900',
              color: '#DC2626',
              lineHeight: '1',
              letterSpacing: '-1px',
            }}
          >
            {victim.blood_group || '—'}
          </p>
        </div>
      </div>

      {/* Allergies */}
      {hasAllergies && (
        <div
          style={{
            background: '#FFF7ED',
            borderBottom: '1px solid #FED7AA',
            padding: '14px 20px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '12px',
          }}
        >
          <span style={{ fontSize: '22px', marginTop: '2px' }}>⚠️</span>
          <div>
            <p
              style={{
                fontSize: '11px',
                fontWeight: '800',
                color: '#9A3412',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                marginBottom: '4px',
              }}
            >
              CRITICAL ALLERGIES
            </p>
            <p
              style={{
                fontSize: '18px',
                fontWeight: '800',
                color: '#EA580C',
                lineHeight: '1.3',
              }}
            >
              {victim.critical_allergies.join(', ')}
            </p>
          </div>
        </div>
      )}

      {/* Conditions */}
      {hasConditions && (
        <div
          style={{
            padding: '14px 20px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '12px',
            borderBottom: hasConditions ? '1px solid #E5E7EB' : 'none',
          }}
        >
          <span style={{ fontSize: '20px', marginTop: '2px' }}>🏥</span>
          <div>
            <p
              style={{
                fontSize: '11px',
                fontWeight: '700',
                color: '#374151',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                marginBottom: '4px',
              }}
            >
              Medical Conditions
            </p>
            <p
              style={{
                fontSize: '16px',
                fontWeight: '700',
                color: '#1F2937',
              }}
            >
              {victim.conditions.join(' · ')}
            </p>
          </div>
        </div>
      )}

      {/* No allergies / no conditions notice */}
      {!hasAllergies && !hasConditions && (
        <div
          style={{
            padding: '14px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span style={{ fontSize: '18px' }}>✅</span>
          <p
            style={{
              fontSize: '14px',
              color: '#16A34A',
              fontWeight: '600',
            }}
          >
            No critical allergies or conditions recorded
          </p>
        </div>
      )}
    </div>
  );
}
