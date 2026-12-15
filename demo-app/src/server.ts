import Fastify from 'fastify';

const app = Fastify({ logger: false });

interface DemoUser {
  name: string;
  email: string;
  password: string;
  role: string;
}

const users: DemoUser[] = [
  {
    name: 'Alex Morgan',
    email: 'student@campus.edu',
    password: 'Password123!',
    role: 'Student',
  },
];

function layout(title: string, body: string) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} — Student Attendance Portal (Demo)</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0f172a; color: #f8fafc; margin: 0; }
    header { background: #1e293b; border-bottom: 1px solid #334155; padding: 14px 24px; display: flex; justify-content: space-between; align-items: center; }
    nav a { color: #cbd5e1; text-decoration: none; margin-left: 18px; font-size: 14px; }
    nav a:hover { color: #ffffff; text-decoration: underline; }
    main { max-width: 820px; margin: 36px auto; padding: 0 20px; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 10px; padding: 24px; margin-bottom: 20px; }
    h1, h2 { margin-top: 0; }
    label { display: block; font-size: 13px; color: #cbd5e1; margin-bottom: 6px; margin-top: 14px; }
    input, select { width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 6px; border: 1px solid #475569; background: #0f172a; color: #f8fafc; font-size: 14px; }
    button { margin-top: 16px; background: #6366f1; color: #ffffff; border: none; border-radius: 6px; padding: 10px 16px; font-size: 14px; font-weight: 600; cursor: pointer; }
    button:hover { background: #4f46e5; }
    .error { color: #f87171; background: rgba(239,68,68,0.1); border: 1px solid rgba(239,68,68,0.3); padding: 10px 12px; border-radius: 6px; margin-top: 12px; font-size: 13px; }
    .success { color: #4ade80; background: rgba(34,197,94,0.1); border: 1px solid rgba(34,197,94,0.3); padding: 10px 12px; border-radius: 6px; margin-top: 12px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th, td { text-align: left; padding: 10px; border-bottom: 1px solid #334155; font-size: 14px; }
  </style>
</head>
<body>
  <header>
    <strong>Student Attendance Portal (Demo Target)</strong>
    <nav>
      <a href="/">Home</a>
      <a href="/login">Login</a>
      <a href="/register">Register</a>
      <a href="/dashboard">Dashboard</a>
      <a href="/profile">Profile</a>
    </nav>
  </header>
  <main>${body}</main>
</body>
</html>`;
}

app.get('/health', async () => ({ status: 'ok', service: 'demo-app' }));

app.get('/', async (_req, reply) => {
  reply.type('text/html; charset=utf-8').send(
    layout(
      'Home',
      `<div class="card">
        <h1>Student Attendance Portal</h1>
        <p>Demo target application for verifying the Autonomous AI QA Engineer platform.</p>
        <p>Use the navigation links above to test login, registration, attendance dashboard, profile validation, and report export.</p>
        <a href="/login"><button type="button">Go to Login</button></a>
      </div>`
    )
  );
});

app.get('/login', async (_req, reply) => {
  reply.type('text/html; charset=utf-8').send(
    layout(
      'Login',
      `<div class="card">
        <h1>Sign In</h1>
        <p>Demo credentials: <code>student@campus.edu</code> / <code>Password123!</code></p>
        <form id="loginForm" novalidate>
          <label for="login-email">Email</label>
          <input id="login-email" name="email" type="email" placeholder="student@campus.edu" />
          <label for="login-password">Password</label>
          <input id="login-password" name="password" type="password" placeholder="Enter password" />
          <button type="submit">Login</button>
        </form>
        <div id="login-feedback"></div>
      </div>
      <script>
        document.getElementById('loginForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const email = document.getElementById('login-email').value.trim();
          const password = document.getElementById('login-password').value;
          const fb = document.getElementById('login-feedback');
          if (!email || !password) {
            fb.className = 'error';
            fb.textContent = 'Email and password are required.';
            return;
          }
          const res = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
          });
          const data = await res.json();
          if (!res.ok) {
            fb.className = 'error';
            fb.textContent = data.error || 'Login failed.';
            return;
          }
          window.location.href = '/dashboard';
        });
      </script>`
    )
  );
});

app.post('/api/login', async (req, reply) => {
  const body = (req.body || {}) as { email?: string; password?: string };
  if (!body.email || !body.password) {
    return reply.status(400).send({ error: 'Email and password are required.' });
  }
  const match = users.find(
    (u) => u.email.toLowerCase() === body.email!.toLowerCase() && u.password === body.password
  );
  if (!match) {
    return reply.status(401).send({ error: 'Invalid email or password.' });
  }
  return reply.send({ ok: true, user: { name: match.name, email: match.email, role: match.role } });
});

app.get('/register', async (_req, reply) => {
  reply.type('text/html; charset=utf-8').send(
    layout(
      'Register',
      `<div class="card">
        <h1>Create Student Account</h1>
        <form id="registerForm" novalidate>
          <label for="reg-name">Full Name</label>
          <input id="reg-name" name="name" type="text" placeholder="Jane Doe" />
          <label for="reg-email">University Email</label>
          <input id="reg-email" name="email" type="email" placeholder="jane@campus.edu" />
          <label for="reg-password">Password</label>
          <input id="reg-password" name="password" type="password" placeholder="Minimum 6 characters" />
          <label for="reg-role">Role</label>
          <select id="reg-role" name="role">
            <option value="Student">Student</option>
            <option value="Instructor">Instructor</option>
          </select>
          <button type="submit">Register</button>
        </form>
        <div id="register-feedback"></div>
      </div>
      <script>
        document.getElementById('registerForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const name = document.getElementById('reg-name').value.trim();
          const email = document.getElementById('reg-email').value.trim();
          const password = document.getElementById('reg-password').value;
          const role = document.getElementById('reg-role').value;
          const fb = document.getElementById('register-feedback');
          if (!name || !email || !email.includes('@') || password.length < 6) {
            fb.className = 'error';
            fb.textContent = 'Please provide a name, valid email, and password of at least 6 characters.';
            return;
          }
          const res = await fetch('/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password, role })
          });
          const data = await res.json();
          if (!res.ok) {
            fb.className = 'error';
            fb.textContent = data.error || 'Registration failed.';
            return;
          }
          fb.className = 'success';
          fb.textContent = 'Account created successfully for ' + name + '.';
        });
      </script>`
    )
  );
});

app.post('/api/register', async (req, reply) => {
  const body = (req.body || {}) as {
    name?: string;
    email?: string;
    password?: string;
    role?: string;
  };
  if (!body.name || !body.email || !body.password || body.password.length < 6) {
    return reply.status(400).send({ error: 'Invalid registration details.' });
  }
  const exists = users.some((u) => u.email.toLowerCase() === body.email!.toLowerCase());
  if (!exists) {
    users.push({
      name: body.name,
      email: body.email,
      password: body.password,
      role: body.role || 'Student',
    });
  }
  return reply.status(201).send({ ok: true });
});

app.get('/dashboard', async (_req, reply) => {
  reply.type('text/html; charset=utf-8').send(
    layout(
      'Dashboard',
      `<div class="card">
        <h1>Attendance Dashboard</h1>
        <p>Current Semester Attendance Summary</p>
        <table>
          <thead>
            <tr><th>Course</th><th>Attended</th><th>Total</th><th>Percentage</th></tr>
          </thead>
          <tbody>
            <tr><td>CS301 Software Engineering</td><td>28</td><td>30</td><td>93%</td></tr>
            <tr><td>CS305 Distributed Systems</td><td>24</td><td>28</td><td>86%</td></tr>
          </tbody>
        </table>
        <button id="download-report-btn" type="button">Download Attendance Report</button>
        <div id="export-status"></div>
      </div>
      <script>
        // Intentionally broken interaction for QA defect detection verification
        document.getElementById('download-report-btn').addEventListener('click', async () => {
          const res = await fetch('/api/reports/export');
          if (!res.ok) {
            const errPayload = await res.json();
            throw new Error('Attendance export failed: ' + errPayload.error);
          }
          document.getElementById('export-status').textContent = 'Report downloaded successfully';
        });
      </script>`
    )
  );
});

app.get('/api/reports/export', async (_req, reply) => {
  return reply.status(500).send({ error: 'PDF generator service unavailable' });
});

app.get('/profile', async (_req, reply) => {
  reply.type('text/html; charset=utf-8').send(
    layout(
      'Profile Validation',
      `<div class="card">
        <h1>Student Profile Settings</h1>
        <form id="profileForm" novalidate>
          <label for="prof-name">Display Name</label>
          <input id="prof-name" name="displayName" type="text" placeholder="Alex Morgan" />
          <label for="prof-id">Student ID</label>
          <input id="prof-id" name="studentId" type="text" placeholder="STU-1042" />
          <label for="prof-dept">Department</label>
          <select id="prof-dept" name="department">
            <option value="">Select department</option>
            <option value="CS">Computer Science</option>
            <option value="EE">Electrical Engineering</option>
          </select>
          <button type="submit">Save Profile</button>
        </form>
        <div id="profile-feedback"></div>
      </div>
      <script>
        document.getElementById('profileForm').addEventListener('submit', (e) => {
          e.preventDefault();
          const name = document.getElementById('prof-name').value.trim();
          const studentId = document.getElementById('prof-id').value.trim();
          const dept = document.getElementById('prof-dept').value;
          const fb = document.getElementById('profile-feedback');
          if (!name || !/^STU-\\d{4}$/.test(studentId) || !dept) {
            fb.className = 'error';
            fb.textContent = 'Valid display name, Student ID (STU-XXXX), and department are required.';
            return;
          }
          fb.className = 'success';
          fb.textContent = 'Profile saved for ' + studentId + '.';
        });
      </script>`
    )
  );
});

const port = Number(process.env.PORT || process.env.DEMO_PORT || 4100);
const host = process.env.HOST || '0.0.0.0';
app.listen({ port, host }).then(() => {
  console.log(`Student Attendance Portal (Demo App) running at http://${host}:${port}`);
});
