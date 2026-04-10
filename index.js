const express = require('express');
const cors = require('cors');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const { open } = require('sqlite');
const Groq = require('groq-sdk');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { createProxyMiddleware } = require('http-proxy-middleware');

const PLAN_LIMITS = {
  free: { price: 0, testsPerDay: 1, questionsPerTest: 10, chatMinutesPerDay: 10 },
  basic: { price: 49, testsPerDay: 5, questionsPerTest: 15, chatMinutesPerDay: 30 },
  pro: { price: 99, testsPerDay: 10, questionsPerTest: 20, chatMinutesPerDay: 45 },
  premium: { price: 149, testsPerDay: 20, questionsPerTest: 30, chatMinutesPerDay: 90 }
};

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_study_key_123';

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const UPI_ID = process.env.UPI_ID || '7769923052@fam'; // Default placeholder

app.use(cors());
app.use(express.json());

// 1. DEVELOPMENT PROXY (Must be BEFORE everything else)
const frontendDistPath = path.join(__dirname, '..', 'frontend', 'dist');
const isDev = process.env.NODE_ENV === 'development' || !process.env.NODE_ENV;

if (isDev) {
  console.log('[Dev Mode] Transparent Proxy to Vite (5173)...');
  const proxy = createProxyMiddleware({
    target: 'http://localhost:5173', 
    changeOrigin: true,
    ws: true,
    // By using app.use(proxy) without a path, but with a pathFilter,
    // the path is NOT stripped. This ensures Vite's 'base: /app/' is perfectly satisfied.
    pathFilter: ['/app'],
    onError: (err, req, res) => {
      console.warn('[Proxy Warning] Vite not ready or down. Falling back to static assets...');
      const indexPath = path.join(frontendDistPath, 'index.html');
      if (require('fs').existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(503).send('<h1>StudyFlow System Initializing...</h1><script>setTimeout(() => location.reload(), 5000);</script>');
      }
    }
  });
  app.use(proxy);
}

// 2. ALL API ROUTES FIRST
// ... existing API routes are defined below ...

// --- DATABASE AVAILABILITY MIDDLEWARE ---
const ensureDb = (req, res, next) => {
  if (!db) return res.status(503).json({ error: 'Database initializing. Please try again in 5 seconds.' });
  next();
};

// 2. FRONTEND PERSISTENCE LAYER
// 3. FRONTEND PERSISTENCE LAYER (PROD MODE)
if (!isDev) {
  console.log('[Prod Mode] Serving Dashboard from static assets.');
  app.use('/app', express.static(frontendDistPath));
}

// 3. LANDING PAGE ASSETS
app.use(express.static(path.join(__dirname, '..')));

// 4. FRONTEND SPA ROUTING (Redirect all /app variations to our dashboard)
app.get(/^\/app($|\/.*)/, (req, res) => {
  const indexPath = path.join(frontendDistPath, 'index.html');
  if (require('fs').existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).send('Dashboard assets not found. Run "npm run build" in frontend folder.');
  }
});

let db;

// Initialize database
async function initDB() {
  db = await open({
    filename: './database.sqlite',
    driver: sqlite3.Database
  });

  // Create Users table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Create Tasks table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      title TEXT NOT NULL,
      desc TEXT,
      priority TEXT,
      due TEXT,
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);

  try {
    await db.get('SELECT user_id FROM tasks LIMIT 1');
  } catch (err) {
    if (err.message.includes('no such column')) {
      console.log('Migrating tasks table to include user_id');
      await db.exec('ALTER TABLE tasks ADD COLUMN user_id INTEGER');
    }
  }

  // Create Actions table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS user_actions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action_type TEXT NOT NULL,
      details TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);

  // Create User Profiles table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS user_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE,
      class_grade TEXT,
      learning_goal TEXT,
      study_hours TEXT,
      target_exam TEXT,
      weakest_subject TEXT,
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);

  // Create User Subscriptions table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS user_subscriptions (
      user_id INTEGER PRIMARY KEY,
      plan_type TEXT DEFAULT 'free',
      start_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      expiry_date DATETIME NULL,
      last_reset_date DATE DEFAULT CURRENT_DATE,
      mock_tests_used INTEGER DEFAULT 0,
      chat_minutes_used INTEGER DEFAULT 0,
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);

  // Create Payment Requests table (manual UPI logs)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS payment_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      plan_type TEXT NOT NULL,
      amount INTEGER NOT NULL,
      utr_number TEXT NOT NULL,
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);
}

initDB().catch(console.error);

// Health check endpoint for launcher
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Auth Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (token == null) return res.status(401).json({ error: 'Unauthorized' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Forbidden' });
    req.user = user;
    next();
  });
};

// --- AUTH ROUTES ---
app.post('/api/auth/register', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await db.run(
      'INSERT INTO users (email, password_hash) VALUES (?, ?)',
      [email, hashedPassword]
    );

    await db.run('INSERT INTO user_subscriptions (user_id) VALUES (?)', [result.lastID]);
    
    const token = jwt.sign({ id: result.lastID, email }, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, email });
  } catch (err) {
    if (err.message.includes('UNIQUE constraint failed')) {
      res.status(400).json({ error: 'Email already exists' });
    } else {
      res.status(500).json({ error: err.message });
    }
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await db.get('SELECT * FROM users WHERE email = ?', [email]);
    if (!user) return res.status(400).json({ error: 'User not found' });

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) return res.status(400).json({ error: 'Invalid password' });

    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, email: user.email });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- SUBSCRIPTION MIDDLEWARE ---
const checkSubscription = async (req, res, next) => {
  try {
    let sub = await db.get('SELECT * FROM user_subscriptions WHERE user_id = ?', [req.user.id]);
    if (!sub) {
      await db.run('INSERT INTO user_subscriptions (user_id) VALUES (?)', [req.user.id]);
      sub = await db.get('SELECT * FROM user_subscriptions WHERE user_id = ?', [req.user.id]);
    }

    const today = new Date().toISOString().split('T')[0];
    
    // Check if expired
    if (sub.plan_type !== 'free' && sub.expiry_date) {
      if (new Date() > new Date(sub.expiry_date)) {
        await db.run('UPDATE user_subscriptions SET plan_type = "free", expiry_date = NULL WHERE user_id = ?', [req.user.id]);
        sub.plan_type = 'free';
        sub.expiry_date = null;
      }
    }

    // Reset daily limits
    if (sub.last_reset_date !== today) {
      await db.run('UPDATE user_subscriptions SET last_reset_date = ?, mock_tests_used = 0, chat_minutes_used = 0 WHERE user_id = ?', [today, req.user.id]);
      sub.last_reset_date = today;
      sub.mock_tests_used = 0;
      sub.chat_minutes_used = 0;
    }

    req.subscription = sub;
    req.planLimits = PLAN_LIMITS[sub.plan_type] || PLAN_LIMITS['free'];
    next();
  } catch (err) {
    res.status(500).json({ error: 'Subscription check failed', details: err.message });
  }
};

// --- SUBSCRIPTION ROUTES ---
app.get('/api/subscription', authenticateToken, checkSubscription, async (req, res) => {
  // Check for any pending payments for this user
  const pendingPayment = await db.get('SELECT * FROM payment_requests WHERE user_id = ? AND status = "pending" ORDER BY created_at DESC LIMIT 1', [req.user.id]);

  res.json({
    subscription: req.subscription,
    limits: req.planLimits,
    pending_payment: pendingPayment || null
  });
});

app.post('/api/subscription/upgrade', authenticateToken, checkSubscription, async (req, res) => {
  const { plan } = req.body;
  if (!['free', 'basic', 'pro', 'premium'].includes(plan)) {
    return res.status(400).json({ error: 'Invalid plan selected' });
  }

  const expiryDate = new Date();
  expiryDate.setDate(expiryDate.getDate() + 30); // 30 days validity

  try {
    await db.run(
      'UPDATE user_subscriptions SET plan_type = ?, expiry_date = ? WHERE user_id = ?',
      [plan, plan === 'free' ? null : expiryDate.toISOString(), req.user.id]
    );

    const updatedSub = await db.get('SELECT * FROM user_subscriptions WHERE user_id = ?', [req.user.id]);
    res.json({ message: `Successfully upgraded to ${plan.toUpperCase()}`, subscription: updatedSub, limits: PLAN_LIMITS[plan] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- PAYMENT CONFIG ---
app.get('/api/payment/config', authenticateToken, (req, res) => {
  res.json({ upi_id: UPI_ID });
});

// --- UPI PAYMENT ROUTE ---
app.post('/api/payment/initiate', authenticateToken, checkSubscription, async (req, res) => {
  const { plan, utrNumber } = req.body;

  if (!['basic', 'pro', 'premium'].includes(plan)) {
    return res.status(400).json({ error: 'Invalid plan. Only Basic, Pro, and Premium plans require payment.' });
  }
  if (!utrNumber || utrNumber.trim().length < 6) {
    return res.status(400).json({ error: 'A valid UTR / Transaction ID is required (min 6 characters).' });
  }

  const planInfo = PLAN_LIMITS[plan];
  const expiryDate = new Date();
  expiryDate.setDate(expiryDate.getDate() + 30);

  try {
    // Log the payment request (Pending status)
    await db.run(
      'INSERT INTO payment_requests (user_id, plan_type, amount, utr_number, status) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, plan, planInfo.price, utrNumber.trim(), 'pending']
    );

    // [MODIFIED] Do not activate the plan immediately.
    // The admin will verify the UTR and activate it manually via the new verify route.

    console.log(`[Payment Requested] User ${req.user.email} requested ${plan.toUpperCase()} | UTR: ${utrNumber.trim()} | Status: Pending`);

    res.json({
      message: `Payment request submitted! Your ${plan.toUpperCase()} plan will be activated after verification.`,
      status: 'pending'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- TASKS ROUTES (Protected) ---
app.get('/api/tasks', authenticateToken, async (req, res) => {
  try {
    const tasks = await db.all('SELECT * FROM tasks WHERE user_id = ?', [req.user.id]);
    res.json(tasks);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/tasks', authenticateToken, async (req, res) => {
  const { title, desc, priority, due } = req.body;
  try {
    const result = await db.run(
      'INSERT INTO tasks (user_id, title, desc, priority, due) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, title, desc, priority, due]
    );
    const newTask = await db.get('SELECT * FROM tasks WHERE id = ?', result.lastID);
    
    // Log action
    await db.run('INSERT INTO user_actions (user_id, action_type, details) VALUES (?, ?, ?)', 
      [req.user.id, 'ADD_TASK', JSON.stringify({ title: newTask.title })]);

    res.status(201).json(newTask);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/tasks/:id', authenticateToken, async (req, res) => {
  const { title, desc, priority, due } = req.body;
  try {
    await db.run(
      'UPDATE tasks SET title = ?, desc = ?, priority = ?, due = ? WHERE id = ? AND user_id = ?',
      [title, desc, priority, due, req.params.id, req.user.id]
    );
    const updatedTask = await db.get('SELECT * FROM tasks WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    res.json(updatedTask);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/tasks/:id', authenticateToken, async (req, res) => {
  try {
    await db.run('DELETE FROM tasks WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    res.json({ message: 'Task deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- ACTIONS ROUTES (Protected) ---
app.get('/api/actions', authenticateToken, async (req, res) => {
  try {
    const actions = await db.all('SELECT * FROM user_actions WHERE user_id = ? ORDER BY timestamp DESC LIMIT 50', [req.user.id]);
    res.json(actions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/actions', authenticateToken, async (req, res) => {
  const { action_type, details } = req.body;
  try {
    const result = await db.run(
      'INSERT INTO user_actions (user_id, action_type, details) VALUES (?, ?, ?)',
      [req.user.id, action_type, JSON.stringify(details || {})]
    );
    res.status(201).json({ id: result.lastID });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/profile', authenticateToken, async (req, res) => {
  try {
    const profile = await db.get('SELECT * FROM user_profiles WHERE user_id = ?', [req.user.id]);
    if (!profile) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    res.json(profile);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- ADMIN ROUTES (For Mock Verification) ---
app.get('/api/admin/payments', authenticateToken, async (req, res) => {
  // Simple check: only allow if user is you (Admin)
  // For now, we allow the logged-in user to see all pending payments for demo purposes
  try {
    const pending = await db.all('SELECT pr.*, u.email FROM payment_requests pr JOIN users u ON pr.user_id = u.id WHERE status = "pending"');
    res.json(pending);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/verify', authenticateToken, async (req, res) => {
  const { paymentId, action } = req.body; // action: 'approve' or 'reject'
  
  try {
    const payment = await db.get('SELECT * FROM payment_requests WHERE id = ?', [paymentId]);
    if (!payment) return res.status(404).json({ error: 'Payment record not found' });
    if (payment.status !== 'pending') return res.status(400).json({ error: 'Payment already processed' });

    if (action === 'approve') {
       const expiryDate = new Date();
       expiryDate.setDate(expiryDate.getDate() + 30);

       await db.run('UPDATE payment_requests SET status = "confirmed" WHERE id = ?', [paymentId]);
       await db.run(
         'UPDATE user_subscriptions SET plan_type = ?, start_date = CURRENT_TIMESTAMP, expiry_date = ? WHERE user_id = ?',
         [payment.plan_type, expiryDate.toISOString(), payment.user_id]
       );
       res.json({ message: 'Payment approved. User plan upgraded.' });
    } else {
       await db.run('UPDATE payment_requests SET status = "rejected" WHERE id = ?', [paymentId]);
       res.json({ message: 'Payment rejected.' });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/profile', authenticateToken, async (req, res) => {
  const { class_grade, learning_goal, study_hours, target_exam, weakest_subject } = req.body;
  try {
    const existing = await db.get('SELECT id FROM user_profiles WHERE user_id = ?', [req.user.id]);
    if (existing) {
      await db.run(
        'UPDATE user_profiles SET class_grade = ?, learning_goal = ?, study_hours = ?, target_exam = ?, weakest_subject = ? WHERE user_id = ?',
        [class_grade, learning_goal, study_hours, target_exam, weakest_subject, req.user.id]
      );
    } else {
      await db.run(
        'INSERT INTO user_profiles (user_id, class_grade, learning_goal, study_hours, target_exam, weakest_subject) VALUES (?, ?, ?, ?, ?, ?)',
        [req.user.id, class_grade, learning_goal, study_hours, target_exam, weakest_subject]
      );
    }
    const updatedProfile = await db.get('SELECT * FROM user_profiles WHERE user_id = ?', [req.user.id]);
    res.status(200).json(updatedProfile);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- GROQ AI ROUTES (Protected) ---
app.post('/api/chat', authenticateToken, checkSubscription, async (req, res) => {
  const { messages } = req.body;

  if (req.subscription.chat_minutes_used >= req.planLimits.chatMinutesPerDay) {
    return res.status(403).json({ error: `Daily limit reached. Your plan allows ${req.planLimits.chatMinutesPerDay} mins/day. Upgrade to access more.` });
  }

  const lastUserMsg = messages[messages.length - 1].content;
  console.log(`\n[AI Chat (Groq)] ${new Date().toISOString()}`);
  console.log(`User: ${lastUserMsg.substring(0, 50)}...`);
  
  try {
    await db.run('UPDATE user_subscriptions SET chat_minutes_used = chat_minutes_used + 1 WHERE user_id = ?', [req.user.id]);

    const systemPrompt = {
      role: 'system',
      content: 'You are an AI Study Tutor. Keep your answers SHORT, ACCURATE, and LOGICAL. Do not write long essays. Break down the answer into concise bullet points. You MUST mark out (bold) the most important parts of your explanation so the student can grasp the key concept at a glance.'
    };

    const stream = await groq.chat.completions.create({
      messages: [systemPrompt, ...messages],
      model: 'llama-3.1-8b-instant',
      stream: true,
    });

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    let fullContent = '';

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) {
        fullContent += content;
        // Normalize for frontend parser which expects {"message": {"content": "..."}}
        res.write(JSON.stringify({ message: { content: content } }) + '\n');
      }
    }
    
    // Log action after stream completes
    await db.run('INSERT INTO user_actions (user_id, action_type, details) VALUES (?, ?, ?)', 
      [req.user.id, 'AI_TUTOR_CHAT', JSON.stringify({ query: lastUserMsg.substring(0, 100) })]);

    console.log(`[Groq Response Finished] length: ${fullContent.length} chars`);
    res.end();
  } catch (err) {
    console.error('Chat error:', err);
    res.status(500).json({ error: 'GroqCloud connection error.', details: err.message });
  }
});

// Dedicated Mock Test Generation Endpoint
app.post('/api/mocktest', authenticateToken, checkSubscription, async (req, res) => {
  const { examType, subject, chapterName, difficulty, count = 10, questionType = 'theoretical' } = req.body;

  // Track based on total permitted questions per day instead of 'tests' per day to allow parallel batching
  const qAllowedPerDay = req.planLimits.testsPerDay * req.planLimits.questionsPerTest;
  if (req.subscription.mock_tests_used >= qAllowedPerDay) {
    // Note: mock_tests_used effectively counts generated questions here for accurate daily tracking
    return res.status(403).json({ error: 'Daily mock test limit reached. Please upgrade your plan.' });
  }
  
  const typeInstruction = questionType === 'numerical' 
    ? "This must be a NUMERICAL/CALCULATION-based question requiring formula application or mathematical solving." 
    : "This must be a THEORETICAL/CONCEPTUAL question focusing on facts, definitions, and logic without heavy math.";

  const prompt = `Generate ONE unique ${questionType} MCQ for ${examType} ${subject ? `- Subject: ${subject}` : ''} ${chapterName ? `- Chapter: ${chapterName}` : ''}.
Difficulty Level: ${difficulty}.
${typeInstruction}

CRITICAL FORMATTING RULES:
1. USE CLEAN PLAIN TEXT ONLY.
2. ABSOLUTELY NO LaTeX notation: No "$", no "\\textbf{}", no "\\times", no "\\phi", no "\\Delta".
3. Use "*" for multiplication, "/" for division, "^" for powers.
4. YOU MUST SOLVE THE PROBLEM INTERNALLY FIRST.
5. In the JSON, put the "solution" BEFORE "options" and "answer". This is CRITICAL for reasoning.
6. The "answer" field MUST be a single uppercase letter "A", "B", "C", or "D" corresponding to the correct option.
7. Ensure that the correct answer is actually present in the "options" array.
8. DOUBLE-CHECK: Before finalizing, verify that the 'answer' letter (A/B/C/D) correctly points to the truly accurate option.
9. ONLY ONE CORRECT ANSWER: Ensure there is exactly one correct option among the four.

EXAMPLE JSON FORMAT (RETURN ONLY THIS):
{
  "question": "What is 2 + 2?",
  "solution": "2 + 2 equals 4. This is a basic addition. 4 is the first option.",
  "options": ["4", "5", "6", "7"],
  "answer": "A"
}

Return EXACTLY one JSON object.`;

  console.log(`\n[Mock Test Request (Groq)] ${new Date().toISOString()}`);
  console.log(`Config: ${examType}, ${subject}, ${chapterName}, ${difficulty}, Type: ${questionType}`);

  try {
    let stream;
    try {
      // Primary model: Llama 8B (Faster, higher rate limits, very reliable)
      stream = await groq.chat.completions.create({
          messages: [
            { role: 'system', content: 'You are an elite academic expert and exam paper generator. Your absolute priority is CORRECTNESS. You must solve every problem step-by-step internally. You output ONLY valid JSON objects. NO conversational text. NO markdown code blocks. NO LaTeX. If the answer you provide is factually incorrect, the student fails. DOUBLE-CHECK YOUR FINAL ANSWER.' },
            { role: 'user', content: prompt }
          ],
          model: 'llama-3.1-8b-instant',
          stream: true,
          response_format: { type: "json_object" }
      });
    } catch (modelErr) {
      console.warn('Primary model (8B) failed, falling back to 70B or backup:', modelErr.message);
      // Fallback to 70B if 8B fails (unlikely, but safe to have)
      stream = await groq.chat.completions.create({
          messages: [
            { role: 'system', content: 'You are an elite academic expert and exam paper generator. Your absolute priority is CORRECTNESS. You must solve every problem step-by-step internally. You output ONLY valid JSON objects. NO conversational text. NO markdown code blocks. NO LaTeX. If the answer you provide is factually incorrect, the student fails. DOUBLE-CHECK YOUR FINAL ANSWER.' },
            { role: 'user', content: prompt }
          ],
          model: 'llama3-70b-8192',
          stream: true,
          response_format: { type: "json_object" }
      });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || '';
        if (content) {
            // Send raw content tokens. Frontend regex will extract the JSON object.
            res.write(content);
        }
    }

    // Note: increment mock_tests_used representing questions generated for max accuracy
    await db.run('UPDATE user_subscriptions SET mock_tests_used = mock_tests_used + 1 WHERE user_id = ?', [req.user.id]);

    // Log action
    await db.run('INSERT INTO user_actions (user_id, action_type, details) VALUES (?, ?, ?)', 
      [req.user.id, 'GENERATE_MOCK_TEST', JSON.stringify({ subject, chapterName, difficulty })]);

    res.end();
  } catch (err) {
    console.error('Mocktest error:', err);
    res.status(500).json({ error: 'GroqCloud Connection Failed.', details: err.message });
  }
});

// --- GLOBAL ERROR HANDLER ---
app.use((err, req, res, next) => {
  console.error('[Global Error Handler]', err);
  res.status(500).json({ 
    error: 'Internal Server Error', 
    details: err.message,
    type: err.constructor.name 
  });
});

async function startServer() {
  try {
    console.log('[Backend] Initializing Database...');
    await initDB();
    console.log('[Backend] Database Ready.');

    app.listen(PORT, () => {
      console.log(`\n========================================================`);
      console.log(`StudyFlow Backend running on http://localhost:${PORT}`);
      console.log(`========================================================\n`);
      console.log(`[Backend] API and Landing Page are active.`);
    });
  } catch (err) {
    console.error('[Backend] Failed to start server:', err);
    process.exit(1);
  }
}

startServer();

// Avoid crashes due to unhandled promise rejections (like DB or AI issues)
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
