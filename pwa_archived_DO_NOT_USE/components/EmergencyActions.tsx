'use client';

interface EmergencyActionsProps {
  ambulanceNumber: string;
  onSOSTrigger: () => void;
  sosTriggered: boolean;
}

export default function EmergencyActions({
  ambulanceNumber,
  onSOSTrigger,
  sosTriggered,
}: EmergencyActionsProps) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        margin: '0 0 16px 0',
      }}
    >
      {/* CALL 108 — Primary Action */}
      <a
        href={`tel:${ambulanceNumber}`}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '10px',
          background: '#DC2626',
          color: '#FFFFFF',
          fontSize: '22px',
          fontWeight: '900',
          textAlign: 'center',
          padding: '20px',
          borderRadius: '14px',
          textDecoration: 'none',
          minHeight: '68px',
          boxShadow: '0 4px 20px rgba(220,38,38,0.45)',
          letterSpacing: '0.5px',
          WebkitTapHighlightColor: 'transparent',
          transition: 'transform 0.1s',
        }}
        onTouchStart={(e) => {
          (e.currentTarget as HTMLElement).style.transform = 'scale(0.97)';
        }}
        onTouchEnd={(e) => {
          (e.currentTarget as HTMLElement).style.transform = 'scale(1)';
        }}
      >
        <span>📞</span>
        <span>CALL {ambulanceNumber} NOW</span>
      </a>

      {/* TRIGGER SOS */}
      <button
        onClick={onSOSTrigger}
        disabled={sosTriggered}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '10px',
          background: sosTriggered ? '#78350F' : '#EA580C',
          color: '#FFFFFF',
          fontSize: '19px',
          fontWeight: '800',
          textAlign: 'center',
          padding: '18px',
          borderRadius: '14px',
          minHeight: '64px',
          border: 'none',
          cursor: sosTriggered ? 'not-allowed' : 'pointer',
          opacity: sosTriggered ? 0.7 : 1,
          boxShadow: sosTriggered ? 'none' : '0 4px 16px rgba(234,88,12,0.4)',
          transition: 'all 0.2s',
          WebkitTapHighlightColor: 'transparent',
        }}
      >
        <span>{sosTriggered ? '✅' : '🆘'}</span>
        <span>{sosTriggered ? 'SOS TRIGGERED' : 'TRIGGER SOS'}</span>
      </button>

      {/* First Aid Guide */}
      <a
        href="/first-aid"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '10px',
          background: '#1D4ED8',
          color: '#FFFFFF',
          fontSize: '17px',
          fontWeight: '700',
          textAlign: 'center',
          padding: '16px',
          borderRadius: '14px',
          textDecoration: 'none',
          minHeight: '58px',
          boxShadow: '0 4px 16px rgba(29,78,216,0.35)',
          WebkitTapHighlightColor: 'transparent',
        }}
      >
        <span>🩺</span>
        <span>FIRST AID GUIDE</span>
      </a>
    </div>
  );
}
