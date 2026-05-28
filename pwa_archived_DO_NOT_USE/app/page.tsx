import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'RoadSOS — Scan QR Code on Vehicle',
  description: 'This portal is accessed by scanning a QR code on a registered RoadSOS vehicle.',
};

export default function HomePage() {
  return (
    <main
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        background: '#111827',
        color: '#F9FAFB',
        textAlign: 'center',
      }}
    >
      <div style={{ fontSize: '64px', marginBottom: '16px' }}>🚨</div>
      <h1
        style={{
          fontSize: '28px',
          fontWeight: '800',
          color: '#DC2626',
          marginBottom: '12px',
          letterSpacing: '-0.5px',
        }}
      >
        RoadSOS
      </h1>
      <p
        style={{
          fontSize: '18px',
          fontWeight: '600',
          color: '#F9FAFB',
          marginBottom: '8px',
        }}
      >
        Emergency Bystander Portal
      </p>
      <p
        style={{
          fontSize: '15px',
          color: '#9CA3AF',
          maxWidth: '320px',
          lineHeight: '1.6',
          marginBottom: '32px',
        }}
      >
        This portal is accessed by scanning the QR code on a registered RoadSOS vehicle.
      </p>

      <div
        style={{
          background: '#1F2937',
          border: '1px solid #374151',
          borderRadius: '12px',
          padding: '20px',
          maxWidth: '340px',
          width: '100%',
          marginBottom: '24px',
        }}
      >
        <p
          style={{
            fontSize: '13px',
            color: '#9CA3AF',
            fontWeight: '600',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            marginBottom: '12px',
          }}
        >
          If you see an accident
        </p>
        <a
          href="tel:108"
          style={{
            display: 'block',
            background: '#DC2626',
            color: '#FFFFFF',
            fontSize: '20px',
            fontWeight: '800',
            textAlign: 'center',
            padding: '16px',
            borderRadius: '10px',
            textDecoration: 'none',
          }}
        >
          📞 CALL 108 NOW
        </a>
        <p
          style={{
            fontSize: '12px',
            color: '#6B7280',
            marginTop: '10px',
          }}
        >
          National Emergency Ambulance Service — India
        </p>
      </div>

      <a
        href="/first-aid"
        style={{
          color: '#60A5FA',
          fontSize: '15px',
          fontWeight: '600',
          textDecoration: 'underline',
        }}
      >
        🩺 View First Aid Guide
      </a>
    </main>
  );
}
