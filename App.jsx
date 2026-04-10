import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import './index.css';
import { STUDY_RESOURCES } from './data/resources';
import { FREE_CLASSES } from './data/freeClasses';
import { generateTimetable } from './utils/timetableGenerator';
import MockTestGenerator from './components/MockTestGenerator';
import Auth from './components/Auth';
import ActivityHistory from './components/ActivityHistory';
import Onboarding from './components/Onboarding';
import AccountBox from './components/AccountBox';
import Pricing from './components/Pricing';

function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [userEmail, setUserEmail] = useState(localStorage.getItem('userEmail') || '');
  const [userProfile, setUserProfile] = useState(null);
  const [subscriptionInfo, setSubscriptionInfo] = useState({ plan: 'free', usage: {}, limits: {} });
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);

  const [activeTab, setActiveTab] = useState('history');
  const [tasks, setTasks] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [newTask, setNewTask] = useState({ title: '', desc: '', priority: 'Medium', due: '' });

  // AI Strategy settings
  const [targetExam, setTargetExam] = useState('');
  const [examDate, setExamDate] = useState('');
  const [subjects, setSubjects] = useState([]);
  const [newSubject, setNewSubject] = useState({ name: '', strength: 'Medium' });
  const [pastPerformance, setPastPerformance] = useState('');
  const [targetChapters, setTargetChapters] = useState([]);
  const [newChapterName, setNewChapterName] = useState('');
  const [generatedStrategy, setGeneratedStrategy] = useState(null);
  const [strategyError, setStrategyError] = useState('');

  // Free Classes search state
  const [selectedExam, setSelectedExam] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [filteredClasses, setFilteredClasses] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);

  // Chat AI state
  const [chatMessages, setChatMessages] = useState([
    { role: 'assistant', content: 'Hello! I am your AI Tutor. How can I help you with your studies today?' }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    if (token) {
      fetchTasks();
      fetchProfile();
      fetchSubscription();
    }
  }, [token]);

  const fetchSubscription = async () => {
    try {
      const res = await fetch('/api/subscription', { headers: getHeaders() });
      if (res.ok) {
        const contentType = res.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const data = await res.json();
          setSubscriptionInfo({
            plan: data.subscription.plan_type,
            usage: data.subscription,
            limits: data.limits,
            pending_payment: data.pending_payment
          });
        }
      }
    } catch (err) {
      console.error('Failed to fetch subscription', err);
    }
  };

  const fetchProfile = async () => {
    setIsLoadingProfile(true);
    try {
      const res = await fetch('/api/profile', {
        headers: getHeaders()
      });
      if (res.ok) {
        const contentType = res.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const data = await res.json();
          setUserProfile(data);
        } else {
          setUserProfile(null);
        }
      } else {
        setUserProfile(null);
      }
    } catch (err) {
      console.error('Failed to fetch profile', err);
      setUserProfile(null);
    } finally {
      setIsLoadingProfile(false);
    }
  };

  const handleLogin = (newToken, email) => {
    localStorage.setItem('token', newToken);
    localStorage.setItem('userEmail', email);
    setToken(newToken);
    setUserEmail(email);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('userEmail');
    setToken(null);
    setUserEmail('');
    setUserProfile(null);
  };

  const getHeaders = () => ({
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  });

  const logAction = async (actionType, details) => {
    try {
      await fetch('/api/actions', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ action_type: actionType, details })
      });
    } catch (err) {
      console.error("Failed to log action", err);
    }
  };

  const handleUpgrade = async (plan, utrNumber) => {
    const res = await fetch('/api/payment/initiate', {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ plan, utrNumber })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Submission failed. Please try again.');
    }
    // Refresh subscription to show pending status
    fetchSubscription();
    await logAction('PLAN_UPGRADE_REQUESTED', { plan, utrNumber });
  };

  const fetchTasks = () => {
    fetch('/api/tasks', { headers: getHeaders() })
      .then(async res => {
        if (!res.ok) {
          if (res.status === 401 || res.status === 403) throw new Error("Unauthorized");
          throw new Error(`Server returned ${res.status}`);
        }
        const contentType = res.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          return res.json();
        }
        throw new Error('Server returned non-JSON response');
      })
      .then(data => setTasks(data))
      .catch(err => {
        console.error('Task Fetch Error:', err);
        if (err.message === "Unauthorized") handleLogout();
      });
  };

  const handleAddTask = (e) => {
    e.preventDefault();
    fetch('/api/tasks', {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(newTask)
    })
      .then(res => res.json())
      .then(() => {
        fetchTasks();
        setShowModal(false);
        setNewTask({ title: '', desc: '', priority: 'Medium', due: '' });
      })
      .catch(err => console.error(err));
  };

  const handleDeleteTask = (id) => {
    fetch(`/api/tasks/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    })
      .then(() => fetchTasks())
      .catch(err => console.error(err));
  };

  const handleAddSubject = () => {
    if (newSubject.name.trim()) {
      setSubjects([...subjects, { ...newSubject, name: newSubject.name.trim() }]);
      setNewSubject({ name: '', strength: 'Medium' });
    }
  };

  const handleRemoveSubject = (index) => {
    setSubjects(subjects.filter((_, i) => i !== index));
  };

  const handleAddChapter = (e) => {
    e?.preventDefault();
    if (newChapterName.trim()) {
      setTargetChapters([...targetChapters, newChapterName.trim()]);
      setNewChapterName('');
    }
  };

  const handleRemoveChapter = (index) => {
    setTargetChapters(targetChapters.filter((_, i) => i !== index));
  };

  const handleGenerateStrategy = () => {
    try {
      setStrategyError('');
      if (!targetExam) throw new Error("Please select your target examination.");
      if (!examDate) throw new Error("Please select an exam date.");
      if (targetChapters.length === 0) throw new Error("Please add at least one chapter you want to learn or revise.");
      if (subjects.length === 0) {
        throw new Error("Please add at least one subject.");
      }

      const result = generateTimetable({
        targetExam,
        examDate,
        subjects,
        pastPerformance,
        targetChapters
      });

      setGeneratedStrategy({
        examDate,
        schedule: result.strategySchedule,
        focusMessage: result.focusMessage
      });

      // Log action
      logAction('GENERATE_STRATEGY', { targetExam, date: examDate, chapters: targetChapters.length });

    } catch (err) {
      setStrategyError(err.message);
    }
  };

  const handleSearchClasses = () => {
    setHasSearched(true);
    if (selectedExam && selectedSubject) {
      const results = FREE_CLASSES.filter(item => {
        if (item.exam !== selectedExam) return false;
        
        const searchTerms = selectedSubject.toLowerCase().trim().split(/\s+/);
        const subjectTarget = item.subject.toLowerCase();
        const playlistTarget = item.playlistName.toLowerCase();
        
        return searchTerms.some(term => subjectTarget.includes(term) || playlistTarget.includes(term));
      });
      setFilteredClasses(results);
      
      // Log action
      logAction('SEARCH_CLASSES', { exam: selectedExam, subject: selectedSubject, found: results.length });
    } else {
      setFilteredClasses([]);
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const userMessage = { role: 'user', content: chatInput };
    const newMessages = [...chatMessages, userMessage];
    setChatMessages(newMessages);
    setChatInput('');
    setIsTyping(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ messages: newMessages })
      });

      if (!response.ok) {
        if (response.status === 401) {
           handleLogout();
           return;
        }
        if (response.status === 403) {
           const errData = await response.json();
           throw new Error(`LIMIT_REACHED:${errData.error}`);
        }
        throw new Error('Failed to connect to AI server');
      }

      const assistantMessage = { role: 'assistant', content: '' };
      setChatMessages(prev => [...prev, assistantMessage]);
      setIsTyping(false); 

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantContent = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const data = JSON.parse(line);
            if (data.message && data.message.content) {
              assistantContent += data.message.content;
              setChatMessages(prev => {
                const updated = [...prev];
                updated[updated.length - 1] = { ...assistantMessage, content: assistantContent };
                return updated;
              });
            }
          } catch (e) {
            console.error('Error parsing stream line:', e);
          }
        }
      }
    } catch (err) {
      const errMsg = err.message.includes('LIMIT_REACHED:') 
        ? err.message.split('LIMIT_REACHED:')[1] 
        : `Error: ${err.message}`;
      setChatMessages(prev => [...prev, { role: 'assistant', content: errMsg }]);
    } finally {
      setIsTyping(false);
    }
  };

  if (!token) {
    return <Auth onLogin={handleLogin} />;
  }

  if (isLoadingProfile) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}><h2>Loading your profile...</h2></div>;
  }

  if (!userProfile) {
    return <Onboarding token={token} onComplete={(profile) => setUserProfile(profile)} />;
  }

  return (
    <div className="app-container" style={{ position: 'relative' }}>
      <AccountBox profile={userProfile} email={userEmail} onLogout={handleLogout} subscriptionInfo={subscriptionInfo} onNavigatePricing={() => setActiveTab('pricing')} />
      <nav className="glass-card" style={{ margin: '2rem 0 2rem 2rem', padding: '1.5rem', width: '280px', minWidth: '280px', display: 'flex', flexDirection: 'column', gap: '0.75rem', borderTopRightRadius: 0, borderBottomRightRadius: 0, height: 'calc(100vh - 4rem)', position: 'sticky', top: '2rem', overflowY: 'auto' }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: '700', marginBottom: '1.5rem', background: 'linear-gradient(135deg, #6366f1, #ec4899)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          StudyFlow.
        </h2>


        <button className={activeTab === 'history' ? 'btn btn-primary' : 'btn btn-secondary'} style={{ width: '100%', justifyContent: 'flex-start' }} onClick={() => setActiveTab('history')}>
          Activity Feed
        </button>
        <button className={activeTab === 'planner' ? 'btn btn-primary' : 'btn btn-secondary'} style={{ width: '100%', justifyContent: 'flex-start' }} onClick={() => setActiveTab('planner')}>
          Task Manager
        </button>
        <button className={activeTab === 'timetable' ? 'btn btn-primary' : 'btn btn-secondary'} style={{ width: '100%', justifyContent: 'flex-start' }} onClick={() => setActiveTab('timetable')}>
          Strategy Lab
        </button>
        <button className={activeTab === 'resources' ? 'btn btn-primary' : 'btn btn-secondary'} style={{ width: '100%', justifyContent: 'flex-start' }} onClick={() => setActiveTab('resources')}>
          Learning Hub
        </button>
        <button className={activeTab === 'free-classes' ? 'btn btn-primary' : 'btn btn-secondary'} style={{ width: '100%', justifyContent: 'flex-start' }} onClick={() => setActiveTab('free-classes')}>
          Open Classes
        </button>
        <button className={activeTab === 'ai-tutor' ? 'btn btn-primary' : 'btn btn-secondary'} style={{ width: '100%', justifyContent: 'flex-start' }} onClick={() => setActiveTab('ai-tutor')}>
          Your Mentor
        </button>
        <button className={activeTab === 'mock-test' ? 'btn btn-primary' : 'btn btn-secondary'} style={{ width: '100%', justifyContent: 'flex-start' }} onClick={() => setActiveTab('mock-test')}>
          DPP Generator
        </button>
        <div style={{ height: '1px', background: 'rgba(255,255,255,0.15)', margin: '0.5rem 0', width: '100%' }}></div>
        <button className={activeTab === 'pricing' ? 'btn btn-primary' : 'btn btn-secondary'} style={{ width: '100%', justifyContent: 'flex-start', marginTop: 'auto' }} onClick={() => setActiveTab('pricing')}>
          Plans & Pricing
        </button>
      </nav>

      <main className="main-content">
        <header className="header" style={{ marginBottom: '2rem' }}>
          <h1 className="title">
            {activeTab === 'history' && 'Activity Feed'}
            {activeTab === 'planner' && 'Task Manager'}
            {activeTab === 'timetable' && 'Strategy Lab'}
            {activeTab === 'resources' && 'Learning Hub'}
            {activeTab === 'free-classes' && 'Open Classes'}
            {activeTab === 'ai-tutor' && 'Your Mentor'}
            {activeTab === 'mock-test' && 'DPP Generator'}
            {activeTab === 'pricing' && 'Subscription Plans'}
          </h1>
          {activeTab === 'planner' && <button className="btn btn-primary" onClick={() => setShowModal(true)}>+ New Task</button>}
        </header>

        {activeTab === 'history' && <ActivityHistory token={token} />}

        {activeTab === 'planner' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
            {tasks.length > 0 ? tasks.map(task => (
              <div key={task.id} className="glass-card" style={{ position: 'relative' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <h3 style={{ marginBottom: '0.5rem', fontSize: '1.25rem', paddingRight: '2rem' }}>{task.title}</h3>
                  <button className="icon-btn" onClick={() => handleDeleteTask(task.id)} title="Delete Task" style={{ position: 'absolute', top: '1rem', right: '1rem' }}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
                <p style={{ color: 'var(--text-muted)', marginBottom: '1rem', fontSize: '0.9rem' }}>{task.desc}</p>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.8rem', background: task.priority === 'High' ? 'rgba(236, 72, 153, 0.2)' : 'rgba(16, 185, 129, 0.2)', color: task.priority === 'High' ? 'var(--accent)' : 'var(--success)', padding: '0.2rem 0.6rem', borderRadius: '12px' }}>{task.priority} Priority</span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Due {task.due}</span>
                </div>
              </div>
            )) : <p>Loading tasks or no tasks available...</p>}
          </div>
        )}

        {activeTab === 'timetable' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            {!generatedStrategy ? (
              <div className="glass-card" style={{ padding: '2rem' }}>
                <h2 style={{ fontSize: '1.25rem', marginBottom: '1.5rem', color: 'var(--accent)' }}>Generate AI Strategy</h2>

                {strategyError && <p style={{ color: '#ef4444', marginBottom: '1rem' }}>{strategyError}</p>}

                <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
                  <div className="form-group" style={{ flex: 1, minWidth: '200px' }}>
                    <label>Target Exam</label>
                    <select className="input-field" value={targetExam} onChange={e => setTargetExam(e.target.value)}>
                      <option value="">Select Exam...</option>
                      <option value="JEE (Main & Advanced)">JEE (Main & Advanced)</option>
                      <option value="NEET (UG & PG)">NEET (UG & PG)</option>
                      <option value="MHT-CET">MHT-CET</option>
                      <option value="UPSC Civil Services">UPSC Civil Services</option>
                      <option value="SSC CGL / CHSL">SSC CGL / CHSL</option>
                      <option value="GATE">GATE</option>
                      <option value="CAT">CAT</option>
                      <option value="CLAT">CLAT</option>
                      <option value="Bank PO / Clerk">Bank PO / Clerk</option>
                      <option value="NDA / CDS">NDA / CDS</option>
                      <option value="CUET">CUET</option>
                      <option value="Class 12 Boards">Class 12 Boards</option>
                      <option value="CA Foundation">CA Foundation</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div className="form-group" style={{ flex: 1, minWidth: '150px' }}>
                    <label>Exam Date</label>
                    <input type="date" className="input-field" value={examDate} onChange={e => setExamDate(e.target.value)} />
                  </div>
                  <div className="form-group" style={{ flex: 1, minWidth: '200px' }}>
                    <label>Target Chapters (Required)</label>
                    <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <input 
                        type="text" 
                        className="input-field" 
                        value={newChapterName} 
                        onChange={e => setNewChapterName(e.target.value)} 
                        placeholder="e.g. Thermodynamics" 
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddChapter(); } }}
                      />
                      <button className="btn btn-secondary" onClick={handleAddChapter} type="button">Add</button>
                    </div>
                    {targetChapters.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                        {targetChapters.map((chap, i) => (
                          <span key={i} style={{ padding: '0.3rem 0.6rem', background: 'rgba(99, 102, 241, 0.2)', color: '#a5b4fc', borderRadius: '4px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.3rem', border: '1px solid rgba(99, 102, 241, 0.5)' }}>
                            {chap}
                            <button onClick={() => handleRemoveChapter(i)} type="button" style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '1.2rem', lineHeight: 1, padding: 0 }}>&times;</button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="form-group" style={{ flex: 2, minWidth: '250px' }}>
                    <label>Past Performance Analysis (Optional)</label>
                    <input type="text" className="input-field" value={pastPerformance} onChange={e => setPastPerformance(e.target.value)} placeholder="e.g. Scored 60% in midterms" />
                  </div>
                </div>

                <div>
                  <h3 style={{ fontSize: '1.1rem', marginBottom: '0.5rem', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.5rem' }}>Subjects (Rate your strength)</h3>
                  <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                    <input type="text" className="input-field" placeholder="e.g. Mathematics" value={newSubject.name} onChange={e => setNewSubject({ ...newSubject, name: e.target.value })} style={{ flex: 2 }} />
                    <select className="input-field" value={newSubject.strength} onChange={e => setNewSubject({ ...newSubject, strength: e.target.value })} style={{ flex: 1 }}>
                      <option value="Strong">Strong</option>
                      <option value="Medium">Medium</option>
                      <option value="Weak">Weak</option>
                    </select>
                    <button className="btn btn-secondary" onClick={handleAddSubject}>Add</button>
                  </div>
                  <ul style={{ listStyleType: 'none', padding: 0 }}>
                    {subjects.map((sub, i) => (
                      <li key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', marginBottom: '0.5rem' }}>
                        <span>{sub.name} <span style={{ fontSize: '0.8rem', opacity: 0.7 }}>({sub.strength})</span></span>
                        <button onClick={() => handleRemoveSubject(i)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}>x</button>
                      </li>
                    ))}
                  </ul>
                </div>

                <div style={{ marginTop: '2rem', display: 'flex', justifyContent: 'flex-end' }}>
                  <button className="btn btn-primary" onClick={handleGenerateStrategy} style={{ width: '250px' }}>Generate Smart Strategy &rarr;</button>
                </div>
              </div>
            ) : (
              <div className="glass-card" style={{ padding: '2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <h2 style={{ fontSize: '1.5rem', color: 'var(--accent)' }}>Your Smart Study Strategy</h2>
                  <button className="btn btn-secondary" onClick={() => setGeneratedStrategy(null)}>Modify Strategy</button>
                </div>

                {generatedStrategy.focusMessage && (
                  <div style={{ padding: '1rem', background: 'rgba(99, 102, 241, 0.1)', borderLeft: '4px solid #6366f1', marginBottom: '2rem', borderRadius: '4px' }}>
                    <p style={{ color: '#e0e7ff', fontSize: '0.95rem' }}>🤖 <strong>AI Deep Analysis:</strong> {generatedStrategy.focusMessage}</p>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.5rem' }}>
                  {generatedStrategy.schedule.map((day, idx) => (
                    <div key={idx} style={{ background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
                      <h4 style={{ marginBottom: '0.5rem', color: 'var(--primary)' }}>{day.date}</h4>
                      <ul style={{ paddingLeft: '1.2rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                        {day.tasks.map((task, tIdx) => (
                          <li key={tIdx} style={{ marginBottom: '0.4rem', lineHeight: '1.4' }}>{task}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'resources' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.5rem' }}>
            {STUDY_RESOURCES.map((resource, i) => (
              <a key={i} href={resource.url} target="_blank" rel="noreferrer" className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <h3 style={{ fontSize: '1.25rem' }}>{resource.name}</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', flex: 1 }}>{resource.desc}</p>
                <span style={{ marginTop: '1rem', color: 'var(--primary)', fontSize: '0.9rem', fontWeight: '500' }}>Visit website &rarr;</span>
              </a>
            ))}
          </div>
        )}

        {activeTab === 'free-classes' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <div className="glass-card" style={{ padding: '2rem' }}>
              <h2 style={{ fontSize: '1.25rem', marginBottom: '1.5rem', color: 'var(--accent)' }}>Find Full Syllabus Playlists</h2>
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div className="form-group" style={{ flex: 1, minWidth: '200px' }}>
                  <label>Select Examination</label>
                  <select className="input-field" value={selectedExam} onChange={e => setSelectedExam(e.target.value)}>
                    <option value="">Select Exam...</option>
                    <option value="JEE (Main & Advanced)">JEE (Main & Advanced)</option>
                    <option value="NEET (UG & PG)">NEET (UG & PG)</option>
                    <option value="MHT-CET">MHT-CET</option>
                    <option value="UPSC Civil Services">UPSC Civil Services</option>
                    <option value="SSC CGL / CHSL">SSC CGL / CHSL</option>
                    <option value="GATE">GATE</option>
                    <option value="CAT">CAT</option>
                    <option value="CLAT">CLAT</option>
                    <option value="Bank PO / Clerk">Bank PO / Clerk</option>
                    <option value="NDA / CDS">NDA / CDS</option>
                    <option value="Class 12 Boards">Class 12 Boards</option>
                    <option value="CUET">CUET</option>
                    <option value="CA Foundation">CA Foundation</option>
                  </select>
                </div>
                <div className="form-group" style={{ flex: 1, minWidth: '200px' }}>
                  <label>Subject You Want to Study</label>
                  <input 
                    type="text" 
                    className="input-field" 
                    placeholder="e.g. Physics, History" 
                    value={selectedSubject} 
                    onChange={e => setSelectedSubject(e.target.value)} 
                  />
                </div>
                <button className="btn btn-primary" onClick={handleSearchClasses} style={{ height: '42px', marginBottom: '1.5rem' }}>Find Playlists &rarr;</button>
              </div>
            </div>

            {hasSearched && (
              <div className="glass-card" style={{ padding: '2rem' }}>
                <h2 style={{ fontSize: '1.5rem', color: 'var(--accent)', marginBottom: '1.5rem' }}>
                  {filteredClasses.length > 0 ? `Best Playlists for ${selectedSubject}` : 'No Playlists Found'}
                </h2>
                
                {filteredClasses.length > 0 ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
                    {filteredClasses.map((item, idx) => (
                      <div key={idx} className="glass-card" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', display: 'flex', flexDirection: 'column' }}>
                        <div style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: '600', textTransform: 'uppercase', marginBottom: '0.5rem' }}>{item.channel}</div>
                        <h3 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>{item.playlistName}</h3>
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', flex: 1, marginBottom: '1rem' }}>
                          <span style={{ color: 'var(--primary)', fontWeight: '600', display: 'block', marginBottom: '0.2rem', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Expert Analysis</span>
                          {item.analysis}
                        </p>
                        <a href={item.url} target="_blank" rel="noreferrer" className="btn btn-secondary" style={{ width: '100%', textAlign: 'center' }}>
                          Watch Playlist Now
                        </a>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                    <p>We couldn't find a high-ranked playlist for "{selectedSubject}" in "{selectedExam}".</p>
                    <p style={{ fontSize: '0.9rem', marginTop: '0.5rem' }}>Try searching for common subjects like Physics, Math, Chemistry, History, or Biology.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'ai-tutor' && (
          <div className="glass-card chat-window">
            <div className="chat-messages">
              {chatMessages.map((msg, i) => (
                <div key={i} className={`chat-message ${msg.role}`}>
                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                </div>
              ))}
              {isTyping && <div className="chat-message ai loading-dots">Thinking</div>}
            </div>
            <form className="chat-input-container" onSubmit={handleSendChat}>
              <input
                type="text"
                className="input-field"
                placeholder="Ask anything about your subjects..."
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                disabled={isTyping}
              />
              <button className="btn btn-primary" type="submit" disabled={isTyping}>Send</button>
            </form>
          </div>
        )}

        {activeTab === 'mock-test' && (
          <MockTestGenerator 
            token={token} 
            onLogout={handleLogout} 
            planLimits={subscriptionInfo.limits} 
            onNavigatePricing={() => setActiveTab('pricing')} 
          />
        )}
        
        {activeTab === 'pricing' && (
          <Pricing 
            currentPlan={subscriptionInfo.plan} 
            userUsage={subscriptionInfo.usage} 
            planLimits={subscriptionInfo.limits} 
            pendingPayment={subscriptionInfo.pending_payment}
            onUpgrade={handleUpgrade} 
          />
        )}
      </main>

      {/* Add Task Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="glass-card modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: '1.5rem', fontSize: '1.5rem' }}>Add New Task</h2>
            <form onSubmit={handleAddTask}>
              <div className="form-group">
                <label>Title</label>
                <input required type="text" className="input-field" value={newTask.title} onChange={e => setNewTask({ ...newTask, title: e.target.value })} placeholder="e.g. Math Homework" />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea className="input-field" value={newTask.desc} onChange={e => setNewTask({ ...newTask, desc: e.target.value })} placeholder="Details..." rows="3" style={{ resize: 'vertical' }}></textarea>
              </div>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Priority</label>
                  <select className="input-field" value={newTask.priority} onChange={e => setNewTask({ ...newTask, priority: e.target.value })}>
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label>Due Date</label>
                  <input type="text" className="input-field" value={newTask.due} onChange={e => setNewTask({ ...newTask, due: e.target.value })} placeholder="e.g. Tomorrow" />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Task</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
