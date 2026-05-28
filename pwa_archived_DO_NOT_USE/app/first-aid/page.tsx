import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'First Aid Guide | RoadSOS',
  description: 'Step-by-step first aid for road accident victims',
};

const STEPS = [
  {
    icon: '🔍',
    title: 'Scene Safety',
    color: '#1D4ED8',
    steps: [
      'Do NOT rush in — check for hazards first',
      'Look for leaking fuel, oncoming traffic, unstable vehicles',
      'Turn on hazard lights of nearby vehicles',
      'Stand at least 10 meters from the accident',
    ],
  },
  {
    icon: '👋',
    title: 'Check Responsiveness',
    color: '#7C3AED',
    steps: [
      'Approach carefully and tap their shoulder firmly',
      'Shout: "Can you hear me? Are you OK?"',
      'If no response: they are unconscious',
      'Do NOT move them unless they are in immediate danger',
    ],
  },
  {
    icon: '📞',
    title: 'Call for Help',
    color: '#DC2626',
    steps: [
      'Call 108 (ambulance) immediately',
      'Give your exact location',
      'State: number of victims, condition, crash type',
      'Stay on the line with the operator',
    ],
  },
  {
    icon: '🫁',
    title: 'CPR (if not breathing)',
    color: '#059669',
    steps: [
      '1. Tilt head back, lift chin to open airway',
      '2. Check for breathing — look, listen, feel for 10 seconds',
      '3. Kneel beside victim, interlock hands on center of chest',
      '4. Push HARD and FAST: 30 compressions at 100-120/min',
      '5. Give 2 rescue breaths: pinch nose, seal mouth, blow until chest rises',
      '6. Repeat 30:2 until help arrives or victim breathes',
    ],
  },
  {
    icon: '🩸',
    title: 'Bleeding Control',
    color: '#B91C1C',
    steps: [
      'Apply DIRECT pressure with cloth/clothing',
      'Press HARD without lifting — for at least 10 minutes',
      'If cloth soaks through, add more — do not remove',
      'Elevate the injured limb above heart level',
      'Do NOT apply a tourniquet unless bleeding is life-threatening',
    ],
  },
  {
    icon: '🔄',
    title: 'Recovery Position',
    color: '#B45309',
    steps: [
      'Only if victim is unconscious but breathing',
      'Kneel beside them, nearest arm at right angle',
      'Place far hand against their near cheek',
      'Pull up far knee, gently roll onto their side',
      'Ensure airway is open and they cannot roll further',
    ],
  },
  {
    icon: '🫀',
    title: 'Shock Management',
    color: '#6D28D9',
    steps: [
      'Lay the victim flat on their back',
      'Elevate legs 20-30 cm (unless head, neck, or spine injury)',
      'Keep them warm with a blanket or jacket',
      'Do NOT give food or water',
      'Talk calmly and reassure them help is coming',
    ],
  },
];

export default function FirstAidPage() {
  return (
    <div style={{ maxWidth: 480, margin: '0 auto', padding: 16, paddingBottom: 48 }}>
      <div style={{
        background: 'linear-gradient(135deg, #7C3AED, #1D4ED8)',
        borderRadius: 20, padding: '24px 20px', marginBottom: 20, textAlign: 'center',
      }}>
        <div style={{ fontSize: 48, marginBottom: 8 }}>🩺</div>
        <h1 style={{ color: '#FFFFFF', fontSize: 22, fontWeight: 900, margin: '0 0 8px' }}>
          FIRST AID GUIDE
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14, margin: 0 }}>
          Road accident emergency response • Offline available
        </p>
      </div>

      <div style={{
        backgroundColor: '#7C3AED', borderRadius: 14, padding: '14px 18px', marginBottom: 20,
        display: 'flex', alignItems: 'center', gap: 12,
      }}>
        <span style={{ fontSize: 24 }}>⚡</span>
        <p style={{ color: '#FFFFFF', fontWeight: 700, fontSize: 15, margin: 0, lineHeight: 1.4 }}>
          If victim is not breathing: START CPR NOW — do not wait
        </p>
      </div>

      <a href="tel:108" style={{
        display: 'block', textAlign: 'center', backgroundColor: '#DC2626',
        color: '#FFFFFF', padding: 18, borderRadius: 16, textDecoration: 'none',
        fontSize: 20, fontWeight: 900, marginBottom: 20,
      }}>
        📞 CALL 108 — AMBULANCE
      </a>

      {STEPS.map((section, i) => (
        <details key={i} style={{ marginBottom: 12 }} open={i < 2}>
          <summary style={{
            backgroundColor: '#1E293B', borderRadius: 14, padding: '16px 20px',
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12,
            listStyle: 'none', userSelect: 'none',
          }}>
            <span style={{ fontSize: 28 }}>{section.icon}</span>
            <span style={{ color: '#F1F5F9', fontWeight: 700, fontSize: 17, flex: 1 }}>
              {i + 1}. {section.title}
            </span>
            <span style={{ color: '#64748B', fontSize: 18 }}>▾</span>
          </summary>
          <div style={{
            backgroundColor: '#0F172A', borderRadius: '0 0 14px 14px',
            padding: '12px 20px 16px', marginTop: -4,
            borderLeft: `3px solid ${section.color}`,
          }}>
            {section.steps.map((step, j) => (
              <div key={j} style={{
                display: 'flex', gap: 12, padding: '8px 0',
                borderBottom: j < section.steps.length - 1 ? '1px solid #1E293B' : 'none',
              }}>
                <span style={{
                  backgroundColor: section.color, color: '#FFFFFF',
                  borderRadius: '50%', width: 24, height: 24,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 12, fontWeight: 700, flexShrink: 0, marginTop: 2,
                }}>
                  {j + 1}
                </span>
                <p style={{ color: '#CBD5E1', fontSize: 15, margin: 0, lineHeight: 1.5 }}>
                  {step}
                </p>
              </div>
            ))}
          </div>
        </details>
      ))}

      <div style={{
        backgroundColor: '#0F172A', border: '1px solid #1E293B', borderRadius: 14,
        padding: 16, marginTop: 20, textAlign: 'center',
      }}>
        <p style={{ color: '#64748B', fontSize: 12, margin: 0, lineHeight: 1.6 }}>
          This guide is for first responder reference. Not a substitute for professional medical care.
          Always call 108 first. RoadSOS Emergency System.
        </p>
      </div>
    </div>
  );
}
