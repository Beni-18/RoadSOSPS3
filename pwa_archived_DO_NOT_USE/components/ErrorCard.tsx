'use client';

interface ErrorCardProps {
  type: 'not_found' | 'expired' | 'generic';
  message?: string;
}

export default function ErrorCard({ type, message }: ErrorCardProps) {
  const configs = {
    not_found: {
      icon: '❓',
      title: 'QR Code Not Found',
      body: 'This QR code is not registered in the RoadSOS system. It may be invalid or removed.',
      action: null,
    },
    expired: {
      icon: '⏰',
      title: 'QR Code Expired',
      body: 'This emergency QR code has expired. Please call the ambulance directly.',
      action: { label: '📞 CALL 108 NOW', href: 'tel:108' },
    },
    generic: {
      icon: '⚠️',
      title: 'Something Went Wrong',
      body: message || 'Unable to load emergency information. Please call 108 directly.',
      action: { label: '📞 CALL 108 NOW', href: 'tel:108' },
    },
  };

  const config = configs[type];

  return (
    <div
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
      <div style={{ fontSize: '56px', marginBottom: '16px' }}>{config.icon}</div>
      <h1
        style={{
          fontSize: '22px',
          fontWeight: '800',
          color: '#F9FAFB',
          marginBottom: '12px',
        }}
      >
        {config.title}
      </h1>
      <p
        style={{
          fontSize: '15px',
          color: '#9CA3AF',
          maxWidth: '320px',
          lineHeight: '1.6',
          marginBottom: '32px',
        }}
      >
        {config.body}
      </p>

      {/* Always show call button */}
      <a
        href="tel:108"
        style={{
          display: 'block',
          width: '100%',
          maxWidth: '340px',
          background: '#DC2626',
          color: '#FFFFFF',
          fontSize: '20px',
          fontWeight: '800',
          textAlign: 'center',
          padding: '18px',
          borderRadius: '12px',
          textDecoration: 'none',
          marginBottom: '16px',
          boxShadow: '0 4px 20px rgba(220,38,38,0.4)',
        }}
      >
        📞 CALL 108 NOW
      </a>

      <a
        href="/first-aid"
        style={{
          display: 'block',
          width: '100%',
          maxWidth: '340px',
          background: '#1E40AF',
          color: '#FFFFFF',
          fontSize: '17px',
          fontWeight: '700',
          textAlign: 'center',
          padding: '16px',
          borderRadius: '12px',
          textDecoration: 'none',
        }}
      >
        🩺 Open First Aid Guide
      </a>
    </div>
  );
}
