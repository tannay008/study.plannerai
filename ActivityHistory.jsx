import React, { useEffect, useState } from 'react';

const ActivityHistory = ({ token }) => {
  const [actions, setActions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchActions();
  }, [token]);

  const fetchActions = async () => {
    try {
      const res = await fetch('/api/actions', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      // Deduplicate: keep only the first occurrence of each unique action_type + minute
      const seen = new Set();
      const unique = data.filter(action => {
        const minute = new Date(action.timestamp).toISOString().slice(0, 16); // "YYYY-MM-DDTHH:MM"
        const key = `${action.action_type}__${minute}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      setActions(unique);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const getActionTitle = (type) => {
    switch(type) {
      case 'ADD_TASK': return 'Added a New Task';
      case 'AI_TUTOR_CHAT': return 'Studied with AI Tutor';
      case 'GENERATE_MOCK_TEST': return 'Generated a Mock Test';
      case 'GENERATE_STRATEGY': return 'Generated Study Strategy';
      case 'SEARCH_CLASSES': return 'Searched for Free Classes';
      default: return type.replace(/_/g, ' ');
    }
  }

  const formatDetails = (detailsStr) => {
    if (!detailsStr || detailsStr === '{}') return 'No additional details.';
    try {
      const details = JSON.parse(detailsStr);
      return Object.entries(details).map(([k, v]) => `${k.charAt(0).toUpperCase() + k.slice(1)}: ${v}`).join(' | ');
    } catch(e) {
      return detailsStr;
    }
  };

  if (loading) return <div style={{ textAlign: 'center', padding: '2rem' }}>Loading your history...</div>;
  if (error) return <div style={{ color: '#ef4444', textAlign: 'center', padding: '2rem' }}>Error loading history: {error}</div>;

  return (
    <div className="glass-card" style={{ padding: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h2 style={{ fontSize: '1.5rem', color: 'var(--accent)' }}>Your Activity History</h2>
        <button className="btn btn-secondary" onClick={fetchActions}>Refresh</button>
      </div>
      
      {actions.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '2rem' }}>You haven't performed any logged actions yet. Explore the tool!</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {actions.map(action => (
            <div key={action.id} style={{ background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)', display: 'flex', gap: '1rem', alignItems: 'center' }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <h3 style={{ fontSize: '1.1rem', color: 'var(--primary)' }}>{getActionTitle(action.action_type)}</h3>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{new Date(action.timestamp).toLocaleString()}</span>
                </div>
                <p style={{ color: '#e2e8f0', fontSize: '0.9rem' }}>{formatDetails(action.details)}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ActivityHistory;
