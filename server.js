const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..')));

// Helper
function readData(cb) {
  fs.readFile(DATA_FILE, 'utf8', (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') return cb(null, {});
      return cb(err);
    }
    try {
      cb(null, JSON.parse(data));
    } catch (e) {
      cb(e);
    }
  });
}
function writeData(data, cb) {
  fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2), cb);
}

// Login or Auto-Register
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Missing fields' });
  
  readData((err, db) => {
    if (err) return res.status(500).json({ error: 'DB read error' });
    
    // Auto-create user if they don't exist
    if (!db[username]) {
      db[username] = { password, data: null };
      return writeData(db, (wErr) => {
        if (wErr) return res.status(500).json({ error: 'DB write error' });
        res.json({ success: true, message: 'Account created & Logged in' });
      });
    }
    
    // Validate password if they DO exist
    if (db[username].password !== password) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    res.json({ success: true, message: 'Logged in' });
  });
});

// Load user data
app.get('/api/load', (req, res) => {
  const { userId } = req.query;
  if (!userId) return res.status(400).json({ error: 'Missing userId' });
  
  readData((err, db) => {
    if (err) return res.status(500).json({ error: 'DB read error' });
    const user = db[userId];
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user.data || null);
  });
});

// Save user data
app.post('/api/save', (req, res) => {
  const { userId, data } = req.body;
  if (!userId || !data) return res.status(400).json({ error: 'Missing userId or data' });
  
  readData((err, db) => {
    if (err) return res.status(500).json({ error: 'DB read error' });
    if (!db[userId]) return res.status(404).json({ error: 'User not found' });
    
    db[userId].data = data;
    writeData(db, (wErr) => {
      if (wErr) return res.status(500).json({ error: 'DB write error' });
      res.json({ success: true });
    });
  });
});

app.listen(PORT, () => {
  console.log(`WealthQuest Backend running on http://localhost:${PORT}`);
});
