import React, { useState } from 'react';

const Onboarding = ({ onComplete, token }) => {
  const [formData, setFormData] = useState({
    class_grade: '',
    learning_goal: '',
    study_hours: '',
    target_exam: '',
    weakest_subject: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const predefinedExams = [
    "JEE (Main & Advanced)", "NEET (UG & PG)", "MHT-CET", "UPSC Civil Services",
    "SSC CGL / CHSL", "GATE", "CAT", "CLAT", "Bank PO / Clerk", "NDA / CDS",
    "Class 12 Boards", "CUET", "CA Foundation", "Other"
  ];

  const predefinedClasses = [
    "Class 9", "Class 10", "Class 11", "Class 12", "Dropper/Repeater", "Undergraduate", "Postgraduate", "Working Professional"
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (Object.values(formData).some(val => !val.trim())) {
      setError('Please answer all questions to proceed.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });
      
      let data;
      const contentType = res.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        data = await res.json();
      } else {
        const text = await res.text();
        console.error('Non-JSON response:', text);
        throw new Error(`Profile save failed: Server returned non-JSON response: ${text.substring(0, 100)}...`);
      }

      if (!res.ok) {
        throw new Error(data.error || 'Failed to save profile');
      }

      onComplete(data);
    } catch (err) {
      console.error('Onboarding Error:', err);
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', padding: '2rem', background: 'var(--bg-dark)' }}>
      <div className="glass-card" style={{ width: '100%', maxWidth: '600px', padding: '2.5rem' }}>
        <h2 style={{ fontSize: '2rem', marginBottom: '1rem', background: 'linear-gradient(135deg, #6366f1, #ec4899)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', textAlign: 'center' }}>
          Welcome to StudyFlow!
        </h2>
        <p style={{ textAlign: 'center', color: 'var(--text-muted)', marginBottom: '2rem' }}>
          Before we begin, help us personalize your learning experience by answering a few quick questions.
        </p>

        {error && <div style={{ color: '#ef4444', marginBottom: '1.5rem', textAlign: 'center', background: 'rgba(239, 68, 68, 0.1)', padding: '0.75rem', borderRadius: '4px' }}>{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="form-group">
            <label>1. In which class/grade do you study?</label>
            <select className="input-field" value={formData.class_grade} onChange={e => setFormData({ ...formData, class_grade: e.target.value })} required>
              <option value="">Select Class...</option>
              {predefinedClasses.map((cls, i) => <option key={i} value={cls}>{cls}</option>)}
            </select>
          </div>

          <div className="form-group">
            <label>2. What is your primary learning goal?</label>
            <input 
              type="text" 
              className="input-field" 
              placeholder="e.g. Score 90%+ in Boards, Crack JEE..." 
              value={formData.learning_goal} 
              onChange={e => setFormData({ ...formData, learning_goal: e.target.value })} 
              required 
            />
          </div>

          <div className="form-group">
            <label>3. How many hours do you plan to study daily?</label>
            <select className="input-field" value={formData.study_hours} onChange={e => setFormData({ ...formData, study_hours: e.target.value })} required>
              <option value="">Select Hours...</option>
              <option value="1-2 hours">1-2 hours</option>
              <option value="3-4 hours">3-4 hours</option>
              <option value="5-6 hours">5-6 hours</option>
              <option value="7-8 hours">7-8 hours</option>
              <option value="8+ hours">8+ hours</option>
            </select>
          </div>

          <div className="form-group">
            <label>4. What is your target exam?</label>
            <select className="input-field" value={formData.target_exam} onChange={e => setFormData({ ...formData, target_exam: e.target.value })} required>
              <option value="">Select Target Exam...</option>
              {predefinedExams.map((exam, i) => <option key={i} value={exam}>{exam}</option>)}
            </select>
          </div>

          <div className="form-group">
            <label>5. What is your weakest subject that needs improvement?</label>
            <input 
              type="text" 
              className="input-field" 
              placeholder="e.g. Organic Chemistry, Mathematics..." 
              value={formData.weakest_subject} 
              onChange={e => setFormData({ ...formData, weakest_subject: e.target.value })} 
              required 
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ marginTop: '1rem', width: '100%', padding: '0.8rem', fontSize: '1.1rem' }} disabled={loading}>
            {loading ? 'Saving...' : 'Complete Profile & Enter Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Onboarding;
