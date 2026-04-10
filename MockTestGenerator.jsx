import React, { useState, useEffect } from 'react';

const MOTIVATIONAL_QUOTES = [
  "Believe in yourself and all that you are.",
  "The secret to getting ahead is getting started.",
  "Success is the sum of small efforts, repeated day in and day out.",
  "Focus on your goals, not your obstacles.",
  "Your hard work will pay off. Stay consistent!",
  "Don't stop until you're proud.",
  "You are capable of amazing things.",
  "Dream big, work hard, stay focused.",
  "The only way to do great work is to love what you do.",
  "Mistakes are proof that you are trying."
];

const MockTestGenerator = ({ token, onLogout, planLimits, onNavigatePricing }) => {
  const [testStatus, setTestStatus] = useState('setup'); // setup, generating, ongoing, finished
  const [config, setConfig] = useState({
    examType: '',
    subject: '',
    chapterName: '',
    difficulty: 'Moderate',
    questionCount: 10
  });
  const [questions, setQuestions] = useState([]);
  const [userAnswers, setUserAnswers] = useState({});
  const [error, setError] = useState('');
  const [showSolutions, setShowSolutions] = useState(false);
  const [currentContentLength, setCurrentContentLength] = useState(0);
  const [batchProgress, setBatchProgress] = useState(0); 
  const [limitError, setLimitError] = useState(''); 
  const [quoteIndex, setQuoteIndex] = useState(0);

  useEffect(() => {
    let interval;
    if (testStatus === 'generating') {
      interval = setInterval(() => {
        setQuoteIndex((prev) => (prev + 1) % MOTIVATIONAL_QUOTES.length);
      }, 5000);
    }
    return () => clearInterval(interval);
  }, [testStatus]);

  const cleanText = (text) => {
    if (!text || typeof text !== 'string') return text;
    return text
      .replace(/\$(.*?)\$/g, '$1')      // Remove $ around math
      .replace(/\\textbf\{(.*?)\}/g, '$1') // Handle \textbf{}
      .replace(/\\extbf\{(.*?)\}/g, '$1')  // Handle escaped \textbf
      .replace(/extbf\{(.*?)\}/g, '$1')   // Handle corrupted extbf seen in UI
      .replace(/\\times/g, '*')
      .replace(/\\phi/g, 'phi')
      .replace(/\\Delta/g, 'Delta')
      .replace(/\\([a-zA-Z]+)/g, '$1')    // Remove other backslashed commands
      .replace(/\\/g, '')                 // Remove stray backslashes
      .trim();
  };

  const fetchOneQuestion = async (index, type = 'theoretical') => {
    const apiBase = ''; // Current domain
    try {
      const response = await fetch(`${apiBase}/api/mocktest`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          examType: config.examType,
          subject: config.subject,
          chapterName: config.chapterName,
          difficulty: config.difficulty,
          questionType: type,
          count: 1
        })
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          if (response.status === 403) {
            const errData = await response.json();
            throw new Error(`LIMIT_REACHED:${errData.error}`);
          }
          onLogout && onLogout();
        }
        throw new Error(`Server returned ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullContent = '';

      // Standard streaming logic: accumulate all tokens
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        fullContent += chunk;
        setCurrentContentLength(prev => prev + chunk.length);
      }

      // Robust JSON Extraction: Find the outermost { }
      let jsonString = '';
      const match = fullContent.match(/\{[\s\S]*\}/);
      if (match) {
        jsonString = match[0];
      } else {
        console.error('Raw content received:', fullContent);
        throw new Error("AI returned malformed data. Please try again.");
      }

      // Clean up common model errors
      jsonString = jsonString
        .replace(/```json/g, '')
        .replace(/```/g, '')
        .trim();

      const item = JSON.parse(jsonString);
      
      const findKey = (obj, aliases) => {
        const keys = Object.keys(obj);
        for (const alias of aliases) {
          const found = keys.find(k => k.toLowerCase() === alias.toLowerCase());
          if (found) return obj[found];
        }
        return null;
      };

      const rawQuestion = findKey(item, ['question', 'q', 'text', 'body']) || 'Question data missing.';
      const rawAnswer = findKey(item, ['answer', 'ans', 'correct', 'correctOption', 'rightOption']) || 'A';
      const rawSolution = findKey(item, ['solution', 'sol', 'explanation', 'exp']) || 'No explanation provided.';
      
      let rawOptions = findKey(item, ['options', 'o', 'choices', 'answers']);
      let optionsArray = [];

      if (Array.isArray(rawOptions)) {
        optionsArray = rawOptions;
      } else if (rawOptions && typeof rawOptions === 'object') {
        optionsArray = [rawOptions.A || rawOptions.a, rawOptions.B || rawOptions.b, rawOptions.C || rawOptions.c, rawOptions.D || rawOptions.d].filter(Boolean);
      }

      if (optionsArray.length < 4) {
        optionsArray = ['Option A', 'Option B', 'Option C', 'Option D'];
      }

      const question = cleanText(rawQuestion);
      const solution = cleanText(rawSolution);
      const cleanedOptions = optionsArray.map(opt => cleanText(String(opt)));
      
      let parsedAnswer = String(rawAnswer).trim().toUpperCase();
      let finalCorrectOption = 'A';

      // 1. Direct Letter Match: "A", "B", "C", "D"
      if (['A', 'B', 'C', 'D'].includes(parsedAnswer)) {
        finalCorrectOption = parsedAnswer;
      } 
      // 2. Starts with Letter Match: "A) ...", "Choice B"
      else if (parsedAnswer.length > 0 && ['A', 'B', 'C', 'D'].includes(parsedAnswer.charAt(0))) {
        finalCorrectOption = parsedAnswer.charAt(0);
      }
      // 3. Match by Content: "answer": "The text of the option"
      else {
        const cleanedAnswer = cleanText(String(rawAnswer)).toLowerCase();
        const matchIndex = cleanedOptions.findIndex(
          opt => opt.toLowerCase() === cleanedAnswer || String(rawAnswer).trim().toLowerCase() === opt.toLowerCase()
        );
        if (matchIndex >= 0 && matchIndex < 4) {
          finalCorrectOption = String.fromCharCode(65 + matchIndex);
        } else {
          // 4. Default to first option if total failure, but track it
          console.warn('Could not determine correct option reliably, defaulted to A');
          finalCorrectOption = 'A';
        }
      }

      return {
        id: Date.now() + index + Math.random(),
        subject: config.subject || 'General',
        question,
        options: {
          A: cleanedOptions[0] || 'N/A',
          B: cleanedOptions[1] || 'N/A',
          C: cleanedOptions[2] || 'N/A',
          D: cleanedOptions[3] || 'N/A'
        },
        correctOption: finalCorrectOption,
        solution
      };
    } catch (e) {
      console.error(`Fetch error for question ${index}:`, e);
      throw e;
    }
  };

  const handleGenerate = async () => {
    if (!config.subject.trim() || !config.chapterName.trim()) {
      setError('Subject and Chapter Name are required.');
      return;
    }

    setTestStatus('generating');
    setCurrentContentLength(0);
    setError('');
    setLimitError('');
    setQuestions([]);
    
    try {
      const startTime = Date.now();
      const numQuestionsTotal = parseInt(config.questionCount, 10);
      let finalQuestions = [];
      
      // SEQUENTIAL LOADING: Fetch questions one-by-one for 100% reliability
      for (let i = 0; i < numQuestionsTotal; i++) {
        setBatchProgress(i);
        const type = i % 2 === 0 ? 'theoretical' : 'numerical';
        
        let attempts = 0;
        let success = false;
        
        while (attempts < 3 && !success) {
          try {
            attempts++;
            const q = await fetchOneQuestion(i, type);
            if (q) {
              finalQuestions.push(q);
              setQuestions([...finalQuestions]);
              success = true;
            }
          } catch (err) {
            console.warn(`Attempt ${attempts} failed for question ${i}.`);
            if (attempts >= 3) throw err; // Final fail
            await new Promise(r => setTimeout(r, 1000));
          }
        }
        
        // Small delay between questions to avoid any rate limit triggers
        if (i < numQuestionsTotal - 1) {
          await new Promise(r => setTimeout(r, 300));
        }
      }

      setTestStatus('ongoing');
      setUserAnswers({});
      console.log(`Generation took ${(Date.now() - startTime) / 1000}s`);
    } catch (err) {
      console.error('Generation Error:', err);
      if (err.message.includes('LIMIT_REACHED:')) {
        setLimitError(err.message.split('LIMIT_REACHED:')[1]);
      } else {
        setError(`Generation failed: ${err.message}. Try again or check your GroqCloud connection.`);
      }
      setTestStatus('setup');
    } finally {
      setBatchProgress(0);
    }
  };

  const handleOptionChange = (questionId, option) => {
    setUserAnswers(prev => ({
      ...prev,
      [questionId]: option
    }));
  };

  const handleSubmit = () => {
    setTestStatus('finished');
    setShowSolutions(false);
  };

  const calculateScore = () => {
    let score = 0;
    questions.forEach(q => {
      if (userAnswers[q.id] === q.correctOption) {
        score++;
      }
    });
    return score;
  };

  if (testStatus === 'generating') {
    return (
      <div className="glass-card" style={{ padding: '4rem 3rem', textAlign: 'center', minHeight: '400px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
        <div style={{ marginBottom: '2rem' }}>
          <div className="loading-dots" style={{ fontSize: '1.75rem', fontWeight: '800', color: '#fff', marginBottom: '0.5rem' }}>
            Preparing Your Test
          </div>
          <p style={{ color: 'var(--primary)', fontSize: '1.1rem', fontWeight: '600' }}>
            Ready: {questions.length} / {config.questionCount} Questions
          </p>
        </div>

        <div style={{ width: '100%', maxWidth: '500px', height: '10px', background: 'rgba(255,255,255,0.05)', borderRadius: '10px', marginBottom: '3rem', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)' }}>
          <div style={{ 
            width: `${(questions.length / config.questionCount) * 100}%`, 
            height: '100%', 
            background: 'linear-gradient(90deg, var(--primary), var(--accent))', 
            transition: 'width 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
            boxShadow: '0 0 20px var(--primary)'
          }}></div>
        </div>

        <div style={{ 
          padding: '2rem', 
          background: 'rgba(99, 102, 241, 0.05)', 
          borderRadius: '24px', 
          border: '1px solid rgba(99, 102, 241, 0.1)',
          maxWidth: '600px',
          width: '100%',
          animation: 'fadeIn 0.5s ease-out'
        }} key={quoteIndex}>
          <p style={{ fontStyle: 'italic', fontSize: '1.25rem', color: '#e0e7ff', lineHeight: '1.6', margin: 0 }}>
            "{MOTIVATIONAL_QUOTES[quoteIndex]}"
          </p>
        </div>
      </div>
    );
  }

  if (testStatus === 'setup') {
    return (
      <div className="glass-card" style={{ padding: '2rem' }}>
        <h2 style={{ fontSize: '1.25rem', marginBottom: '1.5rem', color: 'var(--accent)' }}>Configure Mock Test</h2>
        
        {limitError && (
          <div style={{ background: 'rgba(236, 72, 153, 0.1)', border: '1px solid var(--accent)', padding: '1.5rem', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <p style={{ color: 'var(--text-main)', fontSize: '1.1rem', fontWeight: '600' }}>{limitError}</p>
              <p style={{ fontSize: '0.9rem', marginTop: '0.5rem', color: 'var(--text-muted)' }}>You have reached your current plan's limits.</p>
            </div>
            <button className="btn btn-primary" onClick={onNavigatePricing}>View Upgrade Plans</button>
          </div>
        )}

        {error && (
          <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid #ef4444', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem' }}>
            <p style={{ color: '#ef4444', fontSize: '0.9rem' }}><strong>Error:</strong> {error}</p>
            <p style={{ fontSize: '0.8rem', marginTop: '0.5rem', opacity: 0.8 }}>Tip: Using GroqCloud for high-speed generation. If it fails, check your API key or internet connection.</p>
          </div>
        )}
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="form-group">
            <label>Examination Type</label>
            <select 
              className="input-field" 
              value={config.examType} 
              onChange={e => setConfig({ ...config, examType: e.target.value })}
            >
              <option value="">Select Exam (or leave empty if entering chapter)...</option>
              <option value="JEE (Main & Advanced)">JEE (Main & Advanced)</option>
              <option value="NEET">NEET</option>
              <option value="UPSC">UPSC</option>
              <option value="SSC">SSC</option>
              <option value="Boards Class 12">Boards Class 12</option>
              <option value="Custom">Other / Custom</option>
            </select>
          </div>

          <div className="form-group">
            <label>
              Subject
              <span style={{ color: '#ef4444', marginLeft: '4px' }}>*</span>
            </label>
            <input 
              type="text" 
              className="input-field" 
              placeholder="e.g. Physics, History, Biology" 
              value={config.subject}
              onChange={e => setConfig({ ...config, subject: e.target.value })}
              style={{ borderColor: !config.subject.trim() && error ? '#ef4444' : '' }}
            />
          </div>

          <div className="form-group">
            <label>
              Chapter Name
              <span style={{ color: '#ef4444', marginLeft: '4px' }}>*</span>
            </label>
            <input 
              type="text" 
              className="input-field" 
              placeholder="e.g. Thermodynamics, Trigonometry" 
              value={config.chapterName}
              onChange={e => setConfig({ ...config, chapterName: e.target.value })}
              style={{ borderColor: !config.chapterName.trim() && error ? '#ef4444' : '' }}
            />
          </div>

          <div className="form-group">
            <label>Difficulty Level</label>
            <div style={{ display: 'flex', gap: '1rem' }}>
              {['Easy', 'Moderate', 'Tough'].map(level => (
                <button
                  key={level}
                  className={`btn ${config.difficulty === level ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ flex: 1 }}
                  onClick={() => setConfig({ ...config, difficulty: level })}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label>Number of Questions</label>
            <div style={{ display: 'flex', gap: '1rem' }}>
              {[10, 15, 20, 30].map(count => {
                const isAllowed = planLimits ? count <= planLimits.questionsPerTest : count === 10;
                return (
                  <button
                    key={count}
                    className={`btn ${config.questionCount === count ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ 
                      flex: 1, 
                      opacity: isAllowed ? 1 : 0.5,
                      cursor: isAllowed ? 'pointer' : 'not-allowed',
                      border: isAllowed ? '' : '1px dashed var(--border-color)',
                      display: 'flex',
                      flexDirection: 'column',
                      lineHeight: '1.2'
                    }}
                    onClick={() => {
                      if (isAllowed) setConfig({ ...config, questionCount: count });
                    }}
                    disabled={!isAllowed}
                  >
                    <span>{count}</span>
                    {!isAllowed && <span style={{ fontSize: '0.65rem', color: 'var(--accent)', marginTop: '4px' }}>Upgrade to unlock</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ marginTop: '1rem' }}>
            <button className="btn btn-primary" style={{ width: '100%', height: '50px', fontSize: '1.1rem' }} onClick={handleGenerate}>
              Generate {config.questionCount} Question Set &rarr;
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (testStatus === 'ongoing') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div className="glass-card" style={{ padding: '1rem', position: 'sticky', top: '2rem', zIndex: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <span style={{ fontWeight: '600', color: 'var(--accent)' }}>Mock Test:</span> {config.examType || config.chapterName}
            <span style={{ marginLeft: '1rem', padding: '0.2rem 0.5rem', background: 'rgba(255,255,255,0.1)', borderRadius: '4px', fontSize: '0.8rem' }}>{config.difficulty}</span>
          </div>
          <div>
            Progress: {Object.keys(userAnswers).length} / {questions.length}
          </div>
          <button className="btn btn-primary" onClick={handleSubmit}>Submit Test</button>
        </div>

        {questions.map((q, idx) => (
          <div key={q.id} id={`q-${q.id}`} className="glass-card" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: '700', textTransform: 'uppercase', color: 'var(--primary)', background: 'rgba(99, 102, 241, 0.1)', padding: '2px 8px', borderRadius: '4px' }}>
                {q.subject || 'General'}
              </span>
            </div>
            <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
              <span style={{ fontWeight: '700', color: 'var(--primary)', minWidth: '30px' }}>Q{idx + 1}.</span>
              <p style={{ fontSize: '1.1rem', lineHeight: '1.5' }}>{q.question}</p>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginLeft: '2.5rem' }}>
              {Object.entries(q.options).map(([key, value]) => (
                <label 
                  key={key} 
                  style={{ 
                    padding: '1rem', 
                    borderRadius: '8px', 
                    background: userAnswers[q.id] === key ? 'rgba(99, 102, 241, 0.2)' : 'rgba(255,255,255,0.05)',
                    border: userAnswers[q.id] === key ? '1px solid #6366f1' : '1px solid transparent',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  <input 
                    type="radio" 
                    name={`q-${q.id}`} 
                    value={key} 
                    checked={userAnswers[q.id] === key}
                    onChange={() => handleOptionChange(q.id, key)}
                    style={{ marginRight: '0.5rem' }}
                  />
                  <strong>{key}:</strong> {value}
                </label>
              ))}
            </div>
          </div>
        ))}

        <div style={{ padding: '2rem', textAlign: 'center' }}>
          <button className="btn btn-primary" style={{ padding: '1rem 3rem' }} onClick={handleSubmit}>Submit Test</button>
        </div>
      </div>
    );
  }

  if (testStatus === 'finished') {
    const score = calculateScore();
    const total = questions.length;
    const percentage = (score / total) * 100;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        <div className="glass-card" style={{ padding: '3rem', textAlign: 'center' }}>
          <h2 style={{ fontSize: '2rem', marginBottom: '1rem' }}>Test Result</h2>
          <div style={{ fontSize: '4rem', fontWeight: '800', margin: '1.5rem 0', color: percentage >= 50 ? 'var(--success)' : 'var(--accent)' }}>
            {score} / {total}
          </div>
          <p style={{ fontSize: '1.2rem', color: 'var(--text-muted)' }}>
            Your Score: <strong>{percentage.toFixed(1)}%</strong>
          </p>
          <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem', justifyContent: 'center' }}>
            <button className="btn btn-primary" onClick={() => setShowSolutions(!showSolutions)}>
              {showSolutions ? 'Hide Solutions' : 'View Solutions & Explanations'}
            </button>
            <button className="btn btn-secondary" onClick={() => setTestStatus('setup')}>
              Take New Test
            </button>
          </div>
        </div>

        {showSolutions && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <h3 style={{ fontSize: '1.5rem', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.5rem' }}>Detailed Solutions</h3>
            {questions.map((q, idx) => {
              const userAns = userAnswers[q.id];
              const isCorrect = userAns === q.correctOption;
              
              return (
                <div key={q.id} className="glass-card" style={{ padding: '1.5rem', borderLeft: `6px solid ${isCorrect ? 'var(--success)' : '#ef4444'}` }}>
                  <p style={{ marginBottom: '1rem', fontWeight: '600' }}>Q{idx + 1}. {q.question}</p>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem', marginBottom: '1rem' }}>
                    {Object.entries(q.options).map(([key, value]) => (
                      <div key={key} style={{ 
                        padding: '0.5rem', 
                        opacity: q.correctOption === key ? 1 : 0.6,
                        color: q.correctOption === key ? 'var(--success)' : userAns === key ? '#ef4444' : 'inherit',
                        fontWeight: q.correctOption === key ? '700' : 'normal'
                      }}>
                        {key}: {value} {q.correctOption === key && '✓'} {userAns === key && !isCorrect && '✗'}
                      </div>
                    ))}
                  </div>

                  <div style={{ padding: '1rem', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', fontSize: '0.9rem' }}>
                    <p style={{ color: 'var(--primary)', fontWeight: '700', marginBottom: '0.5rem' }}>Solution Explanation:</p>
                    <p>{q.solution}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return null;
};

export default MockTestGenerator;
