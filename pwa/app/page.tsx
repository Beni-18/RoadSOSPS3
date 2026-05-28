import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'RoadSOS — Emergency Bystander Portal',
  description: 'Emergency response portal. Scan the QR code on a registered RoadSOS vehicle to access life-saving information.',
};

export default function HomePage() {
  return (
    <main style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100dvh',
      padding: '24px',
      position: 'relative',
      overflow: 'hidden'
    }}>
      {/* Background glow effects */}
      <div style={{
        position: 'absolute',
        top: '10%',
        left: '50%',
        transform: 'translateX(-50%)',
        width: '60vw',
        height: '60vw',
        background: 'radial-gradient(circle, hsl(var(--primary-red) / 0.15) 0%, transparent 70%)',
        zIndex: 0,
        pointerEvents: 'none'
      }} />

      <div className="glass-panel" style={{
        position: 'relative',
        zIndex: 10,
        maxWidth: '420px',
        width: '100%',
        padding: '40px 32px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center'
      }}>
        
        <div className="animate-siren" style={{
          background: 'hsl(var(--bg-darker))',
          borderRadius: '50%',
          width: '80px',
          height: '80px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '40px',
          marginBottom: '24px',
          border: '2px solid hsl(var(--primary-red))',
          boxShadow: '0 0 20px hsl(var(--primary-red) / 0.4)'
        }}>
          🚨
        </div>

        <h1 style={{
          fontSize: '32px',
          fontWeight: '900',
          background: 'linear-gradient(to right, #ff4b4b, #ff7a7a)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          marginBottom: '8px',
          letterSpacing: '-1px'
        }}>
          RoadSOS
        </h1>
        
        <p style={{
          fontSize: '18px',
          fontWeight: '600',
          color: 'hsl(var(--text-main))',
          marginBottom: '16px',
          letterSpacing: '2px',
          textTransform: 'uppercase'
        }}>
          Bystander Portal
        </p>

        <p style={{
          fontSize: '15px',
          color: 'hsl(var(--text-muted))',
          lineHeight: '1.6',
          marginBottom: '40px'
        }}>
          This system is designed to save lives. Scan the QR code on a registered vehicle to instantly access the victim's emergency medical profile and notify services.
        </p>

        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{
            background: 'hsl(var(--bg-darker))',
            border: '1px solid hsl(var(--primary-red) / 0.3)',
            borderRadius: '16px',
            padding: '24px',
            width: '100%'
          }}>
            <p style={{
              fontSize: '12px',
              fontWeight: '800',
              color: 'hsl(var(--primary-red))',
              textTransform: 'uppercase',
              letterSpacing: '1px',
              marginBottom: '12px'
            }}>
              If you witness an accident
            </p>
            <a href="tel:108" style={{
              display: 'block',
              background: 'hsl(var(--primary-red))',
              color: 'white',
              fontSize: '22px',
              fontWeight: '900',
              padding: '18px',
              borderRadius: '12px',
              transition: 'transform 0.2s',
              boxShadow: '0 4px 14px hsl(var(--primary-red) / 0.5)',
              textDecoration: 'none'
            }}>
              📞 CALL 108
            </a>
            <p style={{ fontSize: '13px', color: 'hsl(var(--text-muted))', marginTop: '12px' }}>
              National Emergency Ambulance Service
            </p>
          </div>

          <Link href="/first-aid" style={{
            display: 'block',
            padding: '16px',
            borderRadius: '12px',
            background: 'hsl(var(--glass-bg))',
            border: '1px solid hsl(var(--glass-border))',
            color: 'hsl(var(--text-main))',
            fontWeight: '600',
            fontSize: '15px',
            transition: 'background 0.2s',
            textDecoration: 'none'
          }}>
            🩹 View First Aid Guidelines
          </Link>
        </div>

      </div>
      
      <p style={{
        position: 'absolute',
        bottom: '24px',
        fontSize: '12px',
        color: 'hsl(var(--text-muted))',
        fontWeight: '500'
      }}>
        © 2026 RoadSOS Emergency Systems
      </p>
    </main>
  );
}
