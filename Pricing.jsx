import React, { useState } from 'react';
import UPIPaymentModal from './UPIPaymentModal';

const PLANS = [
  {
    name: 'Free Starter',
    price: 0,
    subtitle: 'Great for focused daily study.',
    features: [
      '1 AI Mock test / day',
      '10 Smart practice questions',
      '10 mins Daily AI Tutoring'
    ],
    tier: 'free',
    color: '#94a3b8'
  },
  {
    name: 'Essential',
    price: 49,
    subtitle: 'Better limits for more practice.',
    features: [
      '5 AI Mock tests / day',
      '15 Questions / custom test',
      '30 mins Daily AI Tutoring',
      'Performance analytics'
    ],
    tier: 'basic',
    color: '#6366f1'
  },
  {
    name: 'Professional',
    price: 99,
    subtitle: 'Maximize your preparation.',
    features: [
      '10 AI Mock tests / day',
      '20 Questions / test',
      '45 mins Daily AI Tutoring',
      'Smart Strategy Access',
      'Priority Support'
    ],
    tier: 'pro',
    recommended: true,
    color: '#8b5cf6'
  },
  {
    name: 'Premium',
    price: 149,
    subtitle: 'Total academic dominance.',
    features: [
      '20 AI Mock tests / day',
      '30 Questions / test',
      '90 mins Daily AI Tutoring',
      'Unlimited Strategy Revisions',
      'VIP Discord Access'
    ],
    tier: 'premium',
    color: '#f59e0b'
  }
];

const TIER_ICONS = { free: '⚡', basic: '🔵', pro: '💎', premium: '👑' };

const Pricing = ({ currentPlan, onUpgrade, userUsage, planLimits, pendingPayment }) => {
  const [paymentModal, setPaymentModal] = useState(null); // { tier, price }

  const handleUpgradeClick = (tier, price) => {
    // Free plan has no payment needed
    if (tier === 'free') return;
    setPaymentModal({ tier, price });
  };

  const handlePaymentSuccess = async (tier, utrNumber) => {
    // Delegate to App.jsx's handleUpgrade which calls the backend
    await onUpgrade(tier, utrNumber);
  };

  const handleModalClose = () => {
    setPaymentModal(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem', paddingBottom: '3rem', fontFamily: "'Outfit', sans-serif" }}>

      {/* UPI Payment Modal */}
      {paymentModal && (
        <UPIPaymentModal
          plan={paymentModal.tier}
          price={paymentModal.price}
          onClose={handleModalClose}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}

      {/* [NEW] Pending Verification Status Alert */}
      {pendingPayment && (
        <div style={{
          background: 'rgba(245, 158, 11, 0.1)',
          border: '1px solid rgba(245, 158, 11, 0.3)',
          borderRadius: '16px',
          padding: '1.5rem',
          display: 'flex',
          alignItems: 'center',
          gap: '1.25rem',
          animation: 'pulse 2s infinite ease-in-out'
        }}>
          <div style={{
            width: '48px', height: '48px', borderRadius: '50%', background: 'rgba(245, 158, 11, 0.2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem'
          }}>
            🕒
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#f59e0b' }}>Verification in Progress</h3>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.9rem', color: '#fbbf24', opacity: 0.9 }}>
              We are currently verifying your payment for the <strong>{pendingPayment.plan_type.toUpperCase()}</strong> plan (UTR: {pendingPayment.utr_number}).
              Your plan will be activated within few moments.
            </p>
          </div>
        </div>
      )}

      {/* Header section */}
      <div style={{ textAlign: 'center', margin: '1rem 0' }}>
        <h1 style={{ 
          fontSize: '3.5rem', 
          fontWeight: '900', 
          marginBottom: '1rem', 
          background: 'linear-gradient(135deg, #fff 0%, #cbd5e1 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          letterSpacing: '-1.5px'
        }}>Flexible pricing for every student.</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '1.2rem', maxWidth: '700px', margin: '0 auto', lineHeight: '1.6' }}>
          Stop worrying about study limits. Upgrade your plan and get unlimited AI-powered learning tools to ace your examinations.
        </p>
      </div>

      {/* Current Plan & Usage */}
      <div className="glass-card" style={{
        padding: '2rem', display: 'flex', flexWrap: 'wrap', gap: '2rem', alignItems: 'center', justifyContent: 'space-between',
        background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.8) 0%, rgba(30, 27, 75, 0.8) 100%)',
        boxShadow: '0 15px 35px rgba(0,0,0,0.4)',
        border: '1px solid rgba(255,255,255,0.08)'
      }}>
        <div style={{ flex: 1, minWidth: '280px' }}>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '2px', fontWeight: '700', marginBottom: '0.5rem' }}>Current Subscriptions</p>
          <h2 style={{ fontSize: '1.75rem', color: '#fff', marginBottom: '0.5rem', fontWeight: '800' }}>
            {TIER_ICONS[currentPlan]} <span style={{ background: 'linear-gradient(135deg, #fff, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>{currentPlan.toUpperCase()} Plan</span>
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
             <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981', boxShadow: '0 0 10px #10b981' }}></span>
             <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '0.9rem' }}>Active & Ready to study</p>
          </div>
        </div>

        {userUsage && planLimits && (
          <div style={{ display: 'flex', gap: '2.5rem', flexWrap: 'wrap', flex: 2 }}>
            <div style={{ flex: 1, minWidth: '180px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem', fontSize: '0.9rem', color: '#cbd5e1' }}>
                <span style={{ fontWeight: '500' }}>Mock Questions</span>
                <span style={{ fontWeight: '700' }}>{userUsage.mock_tests_used} / {planLimits.testsPerDay * planLimits.questionsPerTest}</span>
              </div>
              <div style={{ height: '10px', background: 'rgba(255,255,255,0.05)', borderRadius: '5px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.05)' }}>
                <div style={{
                  width: `${Math.min((userUsage.mock_tests_used / (planLimits.testsPerDay * planLimits.questionsPerTest)) * 100, 100)}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #6366f1, #8b5cf6)',
                  boxShadow: '0 0 15px rgba(99, 102, 241, 0.4)',
                  transition: 'width 1s cubic-bezier(0.34, 1.56, 0.64, 1)'
                }} />
              </div>
            </div>

            <div style={{ flex: 1, minWidth: '180px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem', fontSize: '0.9rem', color: '#cbd5e1' }}>
                <span style={{ fontWeight: '500' }}>AI Tutoring</span>
                <span style={{ fontWeight: '700' }}>{userUsage.chat_minutes_used} / {planLimits.chatMinutesPerDay}m</span>
              </div>
              <div style={{ height: '10px', background: 'rgba(255,255,255,0.05)', borderRadius: '5px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.05)' }}>
                <div style={{
                  width: `${Math.min((userUsage.chat_minutes_used / planLimits.chatMinutesPerDay) * 100, 100)}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #ec4899, #f43f5e)',
                  boxShadow: '0 0 15px rgba(236, 72, 153, 0.4)',
                  transition: 'width 1s cubic-bezier(0.34, 1.56, 0.64, 1)'
                }} />
              </div>
            </div>
          </div>
        )}
      </div>


      {/* Pricing Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '2rem', padding: '1rem 0' }}>
        {PLANS.map((plan) => (
          <div
            key={plan.tier}
            className="glass-card"
            style={{
              position: 'relative',
              padding: '3rem 2.25rem',
              border: plan.recommended ? '2px solid #6366f1' : '1px solid rgba(255,255,255,0.06)',
              transform: plan.recommended ? 'scale(1.05)' : 'scale(1)',
              background: plan.recommended 
                ? 'linear-gradient(180deg, rgba(99, 102, 241, 0.12) 0%, rgba(15, 23, 42, 0.95) 100%)' 
                : 'rgba(15, 23, 42, 0.7)',
              display: 'flex',
              flexDirection: 'column',
              height: '100%',
              boxShadow: plan.recommended ? '0 30px 60px rgba(0,0,0,0.6), 0 0 20px rgba(99,102,241,0.2)' : '0 15px 35px rgba(0,0,0,0.4)',
              borderRadius: '32px',
              transition: 'all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
              zIndex: plan.recommended ? 2 : 1,
              cursor: 'default'
            }}
            onMouseOver={(e) => {
               if (!plan.recommended) e.currentTarget.style.transform = 'translateY(-10px)';
               else e.currentTarget.style.transform = 'scale(1.07) translateY(-5px)';
            }}
            onMouseOut={(e) => {
               if (!plan.recommended) e.currentTarget.style.transform = 'scale(1) translateY(0)';
               else e.currentTarget.style.transform = 'scale(1.05) translateY(0)';
            }}
          >
            {plan.recommended && (
              <div style={{
                position: 'absolute',
                top: '-14px',
                left: '50%',
                transform: 'translateX(-50%)',
                background: 'linear-gradient(135deg, #6366f1, #ec4899)',
                color: 'white',
                padding: '6px 20px',
                borderRadius: '24px',
                fontSize: '0.8rem',
                fontWeight: '900',
                letterSpacing: '1px',
                textTransform: 'uppercase',
                boxShadow: '0 8px 15px rgba(236, 72, 153, 0.4)'
              }}>
                Best Value
              </div>
            )}

            <div style={{ textAlign: 'left', marginBottom: '2rem' }}>
              <div style={{ 
                width: '60px', height: '60px', borderRadius: '16px', background: 'rgba(255,255,255,0.04)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', marginBottom: '1.5rem',
                border: '1px solid rgba(255,255,255,0.08)', color: plan.color
              }}>
                {TIER_ICONS[plan.tier]}
              </div>
              <h3 style={{ fontSize: '1.5rem', color: '#fff', marginBottom: '0.25rem', fontWeight: '800' }}>
                {plan.name}
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>{plan.subtitle}</p>
              
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.25rem' }}>
                <span style={{ fontSize: '1.5rem', fontWeight: '700', color: '#fff', opacity: 0.8 }}>₹</span>
                <span style={{ fontSize: '3.5rem', fontWeight: '900', color: '#fff' }}>{plan.price}</span>
                <span style={{ fontSize: '1.1rem', color: 'var(--text-muted)', fontWeight: '500' }}>/mo</span>
              </div>
            </div>

            <ul style={{ listStyleType: 'none', padding: 0, margin: '0 0 2.5rem 0', flex: 1 }}>
              {plan.features.map((feature, idx) => (
                <li key={idx} style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem' }}>
                  <div style={{ 
                    flexShrink: 0, width: '22px', height: '22px', borderRadius: '50%', background: 'rgba(16,185,129,0.1)', 
                    color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}>
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M10 3L4.5 8.5L2 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                  <span style={{ color: '#cbd5e1', fontSize: '0.95rem', fontWeight: '500' }}>{feature}</span>
                </li>
              ))}
            </ul>

            <div style={{ marginTop: 'auto' }}>
              {currentPlan === plan.tier ? (
                <button
                  disabled
                  style={{ 
                    width: '100%', padding: '1.1rem', borderRadius: '16px', background: 'rgba(16,185,129,0.1)', 
                    color: '#10b981', border: '1px solid rgba(16,185,129,0.25)', fontWeight: '800', cursor: 'default'
                  }}
                >
                  ✓ Current Plan
                </button>
              ) : plan.tier === 'free' ? (
                <button
                  disabled
                  style={{ 
                    width: '100%', padding: '1.1rem', borderRadius: '16px', background: 'rgba(255,255,255,0.03)', 
                    color: '#64748b', border: '1px solid rgba(255,255,255,0.06)', fontWeight: '700', cursor: 'default' 
                  }}
                >
                  Activated by default
                </button>
              ) : (
                <button
                  onClick={() => handleUpgradeClick(plan.tier, plan.price)}
                  style={{ 
                    width: '100%', padding: '1.1rem', borderRadius: '16px', 
                    background: plan.recommended ? 'linear-gradient(135deg, #6366f1, #ec4899)' : 'rgba(255,255,255,0.05)', 
                    color: '#fff', border: 'none', fontWeight: '800', fontSize: '1rem', cursor: 'pointer',
                    boxShadow: plan.recommended ? '0 10px 25px rgba(99,102,241,0.4)' : 'none',
                    transition: 'all 0.3s'
                  }}
                  onMouseOver={(e) => {
                    if (plan.recommended) e.currentTarget.style.boxShadow = '0 15px 30px rgba(236,72,153,0.5)';
                    else e.currentTarget.style.background = 'rgba(255,255,255,0.1)';
                  }}
                  onMouseOut={(e) => {
                    if (plan.recommended) e.currentTarget.style.boxShadow = '0 10px 25px rgba(99,102,241,0.4)';
                    else e.currentTarget.style.background = 'rgba(255,255,255,0.05)';
                  }}
                >
                  Choose {plan.name}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Trust badges */}
      <div style={{ 
        marginTop: '2rem', 
        display: 'flex', 
        justifyContent: 'center', 
        gap: '3rem', 
        padding: '2rem', 
        borderTop: '1px solid rgba(255,255,255,0.05)',
        flexWrap: 'wrap'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: '#94a3b8', fontSize: '0.85rem' }}>
          <span style={{ fontSize: '1.25rem' }}>🔒</span> SSL Secure Payments
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: '#94a3b8', fontSize: '0.85rem' }}>
          <span style={{ fontSize: '1.25rem' }}>⚡</span> Manual Verification
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: '#94a3b8', fontSize: '0.85rem' }}>
          <span style={{ fontSize: '1.25rem' }}>💬</span> Priority AI Access
        </div>
      </div>
      
      <style>{`
        @keyframes pulse {
          0% { opacity: 0.9; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.005); }
          100% { opacity: 0.9; transform: scale(1); }
        }
      `}</style>
    </div>
  );
};

export default Pricing;
