import React, { useState } from 'react';

const StatRow = ({ icon, label, value }) => (
  <div style={{ 
    display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.75rem', 
    borderRadius: '12px', background: 'rgba(255,255,255,0.02)',
    border: '1px solid rgba(255,255,255,0.03)', transition: 'background 0.2s',
  }}
  onMouseOver={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}
  onMouseOut={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.02)'}
  >
    <div style={{ 
      width: '36px', height: '36px', borderRadius: '8px', 
      background: 'rgba(99, 102, 241, 0.1)', color: '#a5b4fc',
      display: 'flex', justifyContent: 'center', alignItems: 'center' 
    }}>
      {icon}
    </div>
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</span>
      <span style={{ fontWeight: '600', fontSize: '0.95rem', color: 'var(--text-main)' }}>{value || 'Not set'}</span>
    </div>
  </div>
);

const AccountBox = ({ profile, email, onLogout, subscriptionInfo, onNavigatePricing }) => {
  const [isOpen, setIsOpen] = useState(false);

  // Avatar using initials
  const initials = email ? email.substring(0, 2).toUpperCase() : 'U';

  const toggleDropdown = () => setIsOpen(!isOpen);

  // SVG Icons
  const IconClass = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>;
  const IconGoal = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><path d="M22 4L12 14.01l-3-3"></path></svg>;
  const IconExam = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="6"></circle><circle cx="12" cy="12" r="2"></circle></svg>;
  const IconHours = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"></circle><path d="M12 6v6l4 2"></path></svg>;
  const IconWeakness = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>;
  const IconLogout = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>;

  return (
    <div className="account-box-wrapper" style={{ position: 'absolute', top: '2rem', right: '2rem', zIndex: 1000 }}>
      <button 
        className="account-box-trigger"
        onClick={toggleDropdown}
        title="My Account"
        style={{
          width: '52px',
          height: '52px',
          borderRadius: '50%',
          background: 'linear-gradient(135deg, #6366f1, #ec4899)',
          border: '3px solid rgba(255,255,255,0.15)',
          color: 'white',
          fontWeight: '700',
          fontSize: '1.2rem',
          cursor: 'pointer',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          boxShadow: '0 4px 15px rgba(0,0,0,0.4)',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
        onMouseOver={(e) => { e.currentTarget.style.transform = 'scale(1.08)'; e.currentTarget.style.boxShadow = '0 6px 20px rgba(236, 72, 153, 0.6)'; }}
        onMouseOut={(e) => { e.currentTarget.style.transform = 'scale(1)'; e.currentTarget.style.boxShadow = '0 4px 15px rgba(0,0,0,0.4)'; }}
      >
        {initials}
      </button>

      {isOpen && (
        <div className="glass-card" style={{ 
          position: 'absolute', 
          top: '64px', 
          right: '0', 
          width: '340px', 
          padding: '0', 
          boxShadow: '0 15px 40px rgba(0,0,0,0.6)',
          animation: 'fadeIn 0.2s ease-out',
          border: '1px solid rgba(255,255,255,0.1)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}>
          {/* Header Banner */}
          <div style={{ 
            background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.15), rgba(236, 72, 153, 0.15))', 
            padding: '2rem 1.5rem 1.5rem', 
            position: 'relative',
            borderBottom: '1px solid rgba(255,255,255,0.05)'
          }}>
               <div style={{ position: 'relative', zIndex: 1, textAlign: 'center' }}>
               <div style={{ 
                 width: '74px', height: '74px', borderRadius: '50%', 
                 background: 'linear-gradient(135deg, #6366f1, #ec4899)',
                 margin: '0 auto 0.75rem', display: 'flex', justifyContent: 'center', 
                 alignItems: 'center', fontSize: '1.8rem', fontWeight: 'bold', color: 'white',
                 boxShadow: '0 8px 25px rgba(236, 72, 153, 0.4)',
                 border: '3px solid rgba(255,255,255,0.2)'
               }}>{initials}</div>
               <h3 style={{ fontSize: '1.2rem', fontWeight: '600', marginBottom: '0.5rem', color: '#f8fafc' }}>{email}</h3>
               {/* Plan Badge */}
               {subscriptionInfo && (
                 <span style={{
                   fontSize: '0.75rem',
                   fontWeight: '700',
                   textTransform: 'uppercase',
                   letterSpacing: '0.5px',
                   padding: '0.25rem 0.75rem',
                   borderRadius: '12px',
                   display: 'inline-flex',
                   alignItems: 'center',
                   gap: '0.35rem',
                   background: subscriptionInfo.plan === 'free' ? 'rgba(156, 163, 175, 0.15)' : subscriptionInfo.plan === 'basic' ? 'rgba(59, 130, 246, 0.15)' : subscriptionInfo.plan === 'pro' ? 'rgba(139, 92, 246, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                   color: subscriptionInfo.plan === 'free' ? '#9ca3af' : subscriptionInfo.plan === 'basic' ? '#60a5fa' : subscriptionInfo.plan === 'pro' ? '#a78bfa' : '#fbbf24',
                   border: `1px solid ${subscriptionInfo.plan === 'free' ? 'rgba(156,163,175,0.25)' : subscriptionInfo.plan === 'basic' ? 'rgba(59,130,246,0.3)' : subscriptionInfo.plan === 'pro' ? 'rgba(139,92,246,0.3)' : 'rgba(245,158,11,0.3)'}`,
                 }}>
                   {subscriptionInfo.plan === 'free' ? '⚡' : subscriptionInfo.plan === 'basic' ? '🔵' : subscriptionInfo.plan === 'pro' ? '💎' : '👑'}
                   {subscriptionInfo.plan} Plan
                   {subscriptionInfo.plan === 'free' && (
                     <button
                       onClick={onNavigatePricing}
                       style={{ background: 'rgba(99,102,241,0.3)', color: '#a5b4fc', border: '1px solid rgba(99,102,241,0.4)', padding: '1px 6px', borderRadius: '8px', fontSize: '0.65rem', cursor: 'pointer', fontWeight: '700', marginLeft: '2px', fontFamily: 'inherit' }}
                     >
                       Upgrade
                     </button>
                   )}
                 </span>
               )}
             </div>
          </div>
          
          {/* Body Content */}
          <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <StatRow icon={IconClass} label="Class / Grade" value={profile?.class_grade} />
            <StatRow icon={IconGoal} label="Learning Goal" value={profile?.learning_goal} />
            <StatRow icon={IconExam} label="Target Exam" value={profile?.target_exam} />
            <StatRow icon={IconHours} label="Study Hours" value={profile?.study_hours} />
            <StatRow icon={IconWeakness} label="Weakest Subject" value={profile?.weakest_subject} />
          </div>
          
          <div style={{ padding: '0 1.25rem 1.25rem' }}>
            <button 
              onClick={onLogout} 
              style={{ 
                width: '100%', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                gap: '0.5rem',
                padding: '0.875rem', 
                borderRadius: '12px',
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.2)',
                color: '#f87171', 
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'all 0.2s',
                fontFamily: 'inherit',
                fontSize: '0.95rem'
              }}
              onMouseOver={(e) => { e.currentTarget.style.background = 'rgba(239, 68, 68, 0.15)'; e.currentTarget.style.color = '#fff'; }}
              onMouseOut={(e) => { e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'; e.currentTarget.style.color = '#f87171'; }}
            >
              {IconLogout}
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountBox;
