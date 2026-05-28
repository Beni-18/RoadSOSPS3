'use client';

import { useState } from 'react';

interface Step {
  id: string;
  emoji: string;
  title: string;
  content: React.ReactNode;
}

const steps: Step[] = [
  {
    id: 'scene-safety',
    emoji: '👁️',
    title: '1. Scene Safety',
    content: (
      <ul style={{ paddingLeft: '20px', lineHeight: '1.8', color: '#374151', fontSize: '15px' }}>
        <li>Stop your vehicle safely — do not block traffic.</li>
        <li>Turn on hazard lights of nearby vehicles if possible.</li>
        <li>Look for fuel leaks, fire, electrical hazards, or unstable vehicles.</li>
        <li><strong>Do NOT approach if unsafe.</strong> Call 108 and wait for professionals.</li>
        <li>Keep bystanders back — 10 metres minimum from the scene.</li>
      </ul>
    ),
  },
  {
    id: 'responsiveness',
    emoji: '🤚',
    title: '2. Check Responsiveness',
    content: (
      <div style={{ color: '#374151', fontSize: '15px', lineHeight: '1.8' }}>
        <p style={{ marginBottom: '10px' }}>Approach calmly and safely. Do not move the victim unless in immediate danger.</p>
        <ol style={{ paddingLeft: '20px' }}>
          <li>Tap the shoulders firmly.</li>
          <li>Shout loudly: <strong>"CAN YOU HEAR ME?"</strong></li>
          <li>Check if eyes open, victim responds, or limbs move.</li>
          <li>If no response → they are unconscious. Proceed to next steps.</li>
        </ol>
      </div>
    ),
  },
  {
    id: 'call-help',
    emoji: '📞',
    title: '3. Call for Help',
    content: (
      <div style={{ color: '#374151', fontSize: '15px', lineHeight: '1.8' }}>
        <p style={{ marginBottom: '12px' }}>
          <strong>If you are alone — call 108 FIRST, then provide first aid.</strong>
        </p>
        <p style={{ marginBottom: '10px' }}>When calling, tell them:</p>
        <ul style={{ paddingLeft: '20px' }}>
          <li>Your exact location (landmark, road name, GPS if available)</li>
          <li>Number of victims</li>
          <li>Nature of injuries (bleeding, unconscious, trapped)</li>
          <li>Type of accident (car crash, motorcycle, fall)</li>
        </ul>
        <div style={{ marginTop: '14px' }}>
          <a
            href="tel:108"
            style={{
              display: 'inline-block',
              background: '#DC2626',
              color: '#FFFFFF',
              padding: '14px 28px',
              borderRadius: '10px',
              fontSize: '18px',
              fontWeight: '800',
              textDecoration: 'none',
            }}
          >
            📞 CALL 108
          </a>
        </div>
      </div>
    ),
  },
  {
    id: 'recovery-position',
    emoji: '↩️',
    title: '4. Recovery Position',
    content: (
      <div style={{ color: '#374151', fontSize: '15px', lineHeight: '1.8' }}>
        <p style={{ marginBottom: '10px' }}>
          Use if the victim is <strong>breathing but unconscious</strong> (not if spinal injury suspected).
        </p>
        <ol style={{ paddingLeft: '20px' }}>
          <li>Kneel beside the victim.</li>
          <li>Place nearest arm at right angle, palm facing up.</li>
          <li>Bring far arm across, back of hand against nearest cheek.</li>
          <li>Pull far knee up, foot flat on ground.</li>
          <li>Roll victim toward you, supporting head.</li>
          <li>Tilt head back slightly to keep airway open.</li>
          <li>Monitor breathing until help arrives.</li>
        </ol>
      </div>
    ),
  },
  {
    id: 'cpr',
    emoji: '❤️',
    title: '5. CPR (No Breathing, No Pulse)',
    content: (
      <div style={{ color: '#374151', fontSize: '15px', lineHeight: '1.8' }}>
        <p style={{ marginBottom: '10px' }}>
          Start CPR if the victim is <strong>not breathing normally</strong> and <strong>unresponsive</strong>.
        </p>

        <div
          style={{
            background: '#FEF2F2',
            borderRadius: '10px',
            padding: '14px',
            marginBottom: '14px',
            border: '1px solid #FCA5A5',
          }}
        >
          <p style={{ fontWeight: '800', color: '#DC2626', fontSize: '16px', marginBottom: '8px' }}>
            🔁 Cycle: 30 compressions + 2 breaths
          </p>
          <p style={{ color: '#374151' }}>Repeat until breathing returns or help arrives.</p>
        </div>

        <p style={{ fontWeight: '700', marginBottom: '6px' }}>Chest Compressions:</p>
        <ol style={{ paddingLeft: '20px', marginBottom: '14px' }}>
          <li>Place heel of hand on centre of chest (lower half of breastbone).</li>
          <li>Place other hand on top, interlock fingers.</li>
          <li>Arms straight, push <strong>hard and fast</strong> — 5–6 cm deep.</li>
          <li>Rate: <strong>100–120 per minute</strong> (think: Stayin&apos; Alive beat).</li>
          <li>Let chest fully recoil between compressions.</li>
          <li>Do <strong>30 compressions</strong>.</li>
        </ol>

        <p style={{ fontWeight: '700', marginBottom: '6px' }}>Rescue Breaths:</p>
        <ol style={{ paddingLeft: '20px' }}>
          <li>Tilt head back, lift chin up.</li>
          <li>Pinch the nose closed.</li>
          <li>Give 2 steady breaths (1 second each), watch chest rise.</li>
          <li>Continue 30:2 cycle.</li>
        </ol>

        <p style={{ marginTop: '12px', color: '#6B7280', fontSize: '13px', fontStyle: 'italic' }}>
          If you cannot do rescue breaths, hands-only CPR (continuous compressions) is still effective.
        </p>
      </div>
    ),
  },
  {
    id: 'bleeding',
    emoji: '🩹',
    title: '6. Bleeding Control',
    content: (
      <div style={{ color: '#374151', fontSize: '15px', lineHeight: '1.8' }}>
        <div
          style={{
            background: '#FFF7ED',
            borderRadius: '10px',
            padding: '12px 14px',
            marginBottom: '14px',
            border: '1px solid #FED7AA',
          }}
        >
          <p style={{ fontWeight: '700', color: '#C2410C' }}>⚠️ Heavy bleeding is life-threatening — act immediately.</p>
        </div>
        <ol style={{ paddingLeft: '20px' }}>
          <li>Put on gloves if available (or use a plastic bag).</li>
          <li><strong>Apply firm, direct pressure</strong> to the wound with a clean cloth or clothing.</li>
          <li>Do NOT lift the cloth — add more material on top if it soaks through.</li>
          <li>Elevate the injured limb above heart level if possible.</li>
          <li>Keep pressure for at least 10 minutes without lifting.</li>
          <li>For life-threatening limb bleeding: apply tourniquet 5–7 cm above wound. Note the time.</li>
          <li>Do NOT remove embedded objects — pack around them.</li>
        </ol>
      </div>
    ),
  },
  {
    id: 'shock',
    emoji: '🛌',
    title: '7. Shock Management',
    content: (
      <div style={{ color: '#374151', fontSize: '15px', lineHeight: '1.8' }}>
        <p style={{ marginBottom: '10px' }}>
          Signs of shock: pale/clammy skin, rapid weak pulse, confusion, faintness.
        </p>
        <ol style={{ paddingLeft: '20px' }}>
          <li><strong>Lay the victim flat</strong> on their back.</li>
          <li>Elevate legs 30 cm (about a foot) if no spinal, head, or chest injury.</li>
          <li>Keep them warm with a blanket or jacket.</li>
          <li>Do NOT give food or water.</li>
          <li>Talk to them calmly to reassure: <em>&quot;Help is coming, stay still.&quot;</em></li>
          <li>Loosen tight clothing (collar, belt, bra).</li>
          <li>Monitor breathing and pulse constantly.</li>
        </ol>
      </div>
    ),
  },
];

export default function FirstAidGuide() {
  const [openStep, setOpenStep] = useState<string | null>('cpr');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {steps.map((step) => {
        const isOpen = openStep === step.id;
        return (
          <div
            key={step.id}
            style={{
              background: '#FFFFFF',
              borderRadius: '12px',
              overflow: 'hidden',
              boxShadow: '0 1px 4px rgba(0,0,0,0.1)',
              border: isOpen ? '2px solid #2563EB' : '2px solid transparent',
              transition: 'border-color 0.2s',
            }}
          >
            <button
              onClick={() => setOpenStep(isOpen ? null : step.id)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '16px',
                background: isOpen ? '#EFF6FF' : '#FFFFFF',
                border: 'none',
                cursor: 'pointer',
                textAlign: 'left',
                transition: 'background 0.2s',
              }}
            >
              <span style={{ fontSize: '24px', flexShrink: 0 }}>{step.emoji}</span>
              <span
                style={{
                  fontSize: '16px',
                  fontWeight: '700',
                  color: isOpen ? '#1D4ED8' : '#111827',
                  flex: 1,
                }}
              >
                {step.title}
              </span>
              <span
                style={{
                  fontSize: '18px',
                  color: '#9CA3AF',
                  transform: isOpen ? 'rotate(180deg)' : 'none',
                  transition: 'transform 0.2s',
                  flexShrink: 0,
                }}
              >
                ▾
              </span>
            </button>

            {isOpen && (
              <div style={{ padding: '0 16px 20px' }}>
                <div style={{ borderTop: '1px solid #E5E7EB', paddingTop: '16px' }}>
                  {step.content}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
