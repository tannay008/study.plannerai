import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';

const PLAN_COLORS = {
  basic: { gradient: 'linear-gradient(135deg, #3b82f6, #6366f1)', glow: 'rgba(99, 102, 241, 0.4)', badge: '🔵', label: 'Essential' },
  pro:   { gradient: 'linear-gradient(135deg, #8b5cf6, #ec4899)', glow: 'rgba(139, 92, 246, 0.4)', badge: '💎', label: 'Professional' },
  premium: { gradient: 'linear-gradient(135deg, #f59e0b, #ef4444)', glow: 'rgba(245, 158, 11, 0.4)', badge: '👑', label: 'Premium' },
};

const UPIPaymentModal = ({ plan, price, onClose, onPaymentSuccess }) => {
  const [step, setStep] = useState(1); // 1 = show UPI, 2 = enter UTR, 3 = success
  const [utrNumber, setUtrNumber] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(null); // 'upi' or 'amount'
  const [upiId, setUpiId] = useState('loading...');

  const planStyle = PLAN_COLORS[plan] || PLAN_COLORS.basic;

  // Fetch UPI Config from Backend
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch('/api/payment/config', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setUpiId(data.upi_id);
        }
      } catch (err) {
        console.error('Failed to fetch payment config', err);
        setUpiId('7769923052@fam'); // Fallback
      }
    };
    fetchConfig();
  }, []);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  const copyToClipboard = (text, type) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(type);
      setTimeout(() => setCopied(null), 2000);
    });
  };

  const handleSubmitPayment = async () => {
    if (!utrNumber.trim() || utrNumber.trim().length < 6) {
      setError('Please enter a valid 12-digit UTR or Transaction ID.');
      return;
    }
    setError('');
    setIsSubmitting(true);
    try {
      await onPaymentSuccess(plan, utrNumber.trim());
      setStep(3);
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const QRCodeDisplay = () => {
    const upiUri = `upi://pay?pa=${upiId}&pn=StudyFlow&am=${price}&cu=INR`;
    return (
      <div style={{ 
        padding: '1.5rem', 
        background: 'white', 
        borderRadius: '24px', 
        boxShadow: `0 20px 50px ${planStyle.glow}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <QRCodeSVG
          value={upiUri}
          size={200}
          bgColor="white"
          fgColor="#0f172a"
          level="H"
          includeMargin={false}
        />
      </div>
    );
  };

  return (
    <div
      onClick={(e) => e.target === e.currentTarget && onClose()}
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        background: 'rgba(2, 6, 23, 0.85)', backdropFilter: 'blur(12px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '1rem', animation: 'fadeIn 0.3s ease-out',
        fontFamily: "'Outfit', sans-serif"
      }}
    >
      <div
        style={{
          width: '100%', maxWidth: '540px',
          background: '#0f172a',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '32px',
          boxShadow: `0 40px 100px rgba(0,0,0,0.9)`,
          overflow: 'hidden',
          animation: 'slideUp 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)'
        }}
      >
        <div style={{ height: '6px', background: planStyle.gradient }} />

        {/* Inner Header */}
        <div style={{ padding: '2rem 2.5rem 1.5rem', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ fontSize: '2rem' }}>{planStyle.badge}</div>
              <div>
                <h2 style={{ fontSize: '1.5rem', fontWeight: '800', color: '#fff', margin: 0 }}>{planStyle.label} Upgrade</h2>
                <p style={{ color: '#94a3b8', fontSize: '0.9rem', margin: '0.2rem 0 0' }}>Secure manual UPI verification</p>
              </div>
            </div>
            <button onClick={onClose} style={{ background: 'rgba(255,255,255,0.05)', border: 'none', color: '#64748b', padding: '0.5rem', borderRadius: '50%', cursor: 'pointer', display: 'flex' }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div style={{ padding: '2.5rem', maxHeight: '80vh', overflowY: 'auto' }}>

          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              
              {/* Payment Info Box - HIGH VISIBILITY */}
              <div style={{ 
                background: 'linear-gradient(135deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01))',
                borderRadius: '24px', padding: '2rem', textAlign: 'center', border: '1px solid rgba(255,255,255,0.08)'
              }}>
                <span style={{ color: '#94a3b8', fontSize: '0.8rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '2px' }}>Amount Due</span>
                <div style={{ fontSize: '4.5rem', fontWeight: '900', color: '#fff', lineHeight: 1, margin: '0.5rem 0' }}>
                  <span style={{ fontSize: '2rem', verticalAlign: 'top', opacity: 0.6 }}>₹</span>{price}
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem', background: 'rgba(16,185,129,0.1)', color: '#10b981', borderRadius: '12px', fontSize: '0.85rem', fontWeight: '700' }}>
                  <span>✓</span> Final Price (GST Incl.)
                </div>
              </div>

              {/* QR Code */}
              <QRCodeDisplay />

              <button 
                onClick={() => setStep(2)}
                style={{ 
                  width: '100%', padding: '1.25rem', borderRadius: '18px', background: planStyle.gradient,
                  color: '#fff', border: 'none', fontWeight: '900', fontSize: '1.1rem', cursor: 'pointer',
                  boxShadow: `0 15px 30px ${planStyle.glow}`, transition: 'all 0.3s'
                }}
                onMouseOver={e => e.currentTarget.style.transform = 'translateY(-2px)'}
                onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}
              >
                I have already paid → Submit UTR
              </button>
            </div>
          )}

          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              <div style={{ textAlign: 'center' }}>
                <h3 style={{ color: '#fff', fontSize: '1.75rem', fontWeight: '800', marginBottom: '0.5rem' }}>Submission</h3>
                <p style={{ color: '#94a3b8' }}>Provide your payment reference to unlock your plan</p>
              </div>

              <div style={{ background: 'rgba(255,255,255,0.02)', borderRadius: '24px', padding: '2rem', border: '1px solid rgba(255,255,255,0.06)' }}>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '0.85rem', fontWeight: '800', textTransform: 'uppercase', marginBottom: '0.75rem' }}>
                  12-Digit UTR / Transaction ID
                </label>
                <input 
                  type="text" 
                  value={utrNumber}
                  onChange={e => { setUtrNumber(e.target.value); setError(''); }}
                  placeholder="e.g. 123456789012"
                  style={{ 
                    width: '100%', padding: '1.25rem', borderRadius: '16px', background: '#020617',
                    border: `2px solid ${error ? '#ef4444' : 'rgba(255,255,255,0.1)'}`, color: '#fff',
                    fontSize: '1.25rem', fontWeight: '700', fontFamily: 'monospace', outline: 'none'
                  }}
                  autoFocus
                />
                {error && <p style={{ color: '#f87171', fontSize: '0.9rem', marginTop: '0.5rem' }}>{error}</p>}
                <p style={{ color: '#64748b', fontSize: '0.85rem', marginTop: '1rem' }}>
                  💡 This ID can be found in your UPI app's transaction history or receipt.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '1rem' }}>
                <button onClick={() => setStep(1)} style={{ flex: 1, padding: '1.1rem', borderRadius: '16px', background: 'rgba(255,255,255,0.05)', color: '#94a3b8', border: 'none', fontWeight: '800', cursor: 'pointer' }}>Back</button>
                <button 
                  onClick={handleSubmitPayment}
                  disabled={isSubmitting}
                  style={{ 
                    flex: 2, padding: '1.1rem', borderRadius: '16px', background: planStyle.gradient,
                    color: '#fff', border: 'none', fontWeight: '900', cursor: isSubmitting ? 'not-allowed' : 'pointer',
                    boxShadow: isSubmitting ? 'none' : `0 10px 20px ${planStyle.glow}`
                  }}
                >
                  {isSubmitting ? 'Submitting...' : 'Submit Verification ✓'}
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2rem', textAlign: 'center', padding: '1rem 0' }}>
              <div style={{ 
                width: '100px', height: '100px', borderRadius: '50%', background: 'rgba(16,185,129,0.1)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '3rem', color: '#10b981',
                border: '4px solid #10b981', animation: 'successPop 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
              }}>
                ✓
              </div>
              <div>
                <h3 style={{ fontSize: '2rem', fontWeight: '900', color: '#fff', marginBottom: '0.5rem' }}>Sent for Verification!</h3>
                <p style={{ color: '#94a3b8', fontSize: '1.15rem', lineHeight: '1.6', maxWidth: '380px' }}>
                  We have received your payment proof for the <strong>{planStyle.label}</strong> plan.
                  Our system will verify it and activate your account shortly.
                </p>
              </div>
              <div style={{ width: '100%', padding: '1.5rem', background: 'rgba(16,185,129,0.05)', borderRadius: '24px', border: '1px solid rgba(16,185,129,0.2)' }}>
                <p style={{ color: '#34d399', fontSize: '0.9rem', margin: 0 }}>
                  Ref Token: <strong style={{ fontFamily: 'monospace' }}>{utrNumber}</strong>
                </p>
              </div>
              <button onClick={onClose} style={{ 
                width: '100%', padding: '1.25rem', borderRadius: '18px', background: '#fff', color: '#0f172a',
                border: 'none', fontWeight: '900', fontSize: '1.1rem', cursor: 'pointer',
                boxShadow: '0 10px 30px rgba(255,255,255,0.1)'
              }}>
                Got it, Take me back
              </button>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes slideUp { from { opacity: 0; transform: translateY(40px) scale(0.9); } to { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes successPop { 0% { transform: scale(0.5); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
      `}</style>
    </div>
  );
};

export default UPIPaymentModal;
