/* ================================================
   WEALTHQUEST — script.js
   Complete app logic — state, gamification,
   chart, expenses, badges, streaks, XP system
================================================ */

// ── CONSTANTS ──────────────────────────────────
const STORAGE_KEY = 'wealthquest_v5';

// Default state shape
const DEFAULT = {
  user: {
    name:        'Traveller',
    age:         22,
    currency:    '₹',
    avatar:      '🦋',
    budget:      10000,
    xp:          0,
    streak:      0,
    lastLog:     '',
    badges: {
      firstsave:    false,
      nospend:      false,
      budgetmaster: false,
      streak7:      false,
      moneymaster:  false,
      saver100:     false
    }
  },
  expenses:  [],
  onboarded: false
};

// Category colours — warm earthy palette
const CAT_COLORS = {
  Food:     '#C4714A',
  Travel:   '#7A9E83',
  Shopping: '#C9A45C',
  Bills:    '#A67B5B',
  Health:   '#8FBC8B',
  Fun:      '#D4A5A0',
  Study:    '#B0A090',
  Other:    '#C8B09A'
};

// Category icons
const CAT_ICONS = {
  Food:     '🍛',
  Travel:   '🚗',
  Shopping: '🛍',
  Bills:    '⚡',
  Health:   '💊',
  Fun:      '🎲',
  Study:    '📖',
  Other:    '📦'
};

// ── APP STATE ───────────────────────────────────
let currentUser = localStorage.getItem('wq_user') || null;
let S           = JSON.parse(JSON.stringify(DEFAULT));
let pieChart    = null;
let lineChart   = null;
let selCatV     = 'Food';   // currently selected category
let selAvV      = '🦋';    // currently selected avatar

// ── AUTHENTICATION ────────────────────────────────
async function handleLogin() {
  const u = document.getElementById('login-user').value.trim();
  const p = document.getElementById('login-pass').value.trim();
  const err = document.getElementById('login-err');
  if(!u || !p) { err.textContent = 'Please enter both fields'; return; }
  
  try {
    const res = await fetch('http://localhost:3000/api/login', {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({username: u, password: p})
    });
    const data = await res.json();
    if(!res.ok) throw new Error(data.error);
    
    currentUser = u;
    localStorage.setItem('wq_user', u);
    document.getElementById('login-screen').classList.remove('active');
    load();
  } catch(e) {
    err.textContent = e.message;
  }
}

function handleLogout(e) {
  if (e) e.preventDefault();
  currentUser = null;
  localStorage.removeItem('wq_user');
  location.reload();
}

// ── PERSISTENCE ─────────────────────────────────
async function load() {
  if (!currentUser) return;
  try {
    const response = await fetch(`http://localhost:3000/api/load?userId=${currentUser}`);
    const data = await response.json();
    if (response.ok && data && data.user) {
      S = data;
    } else {
      S = JSON.parse(JSON.stringify(DEFAULT));
    }
  } catch (err) {
    S = JSON.parse(JSON.stringify(DEFAULT));
  }
  
  if (S.onboarded) {
    document.getElementById('ob').style.display = 'none';
    initApp();
  } else {
    document.getElementById('ob').style.display = 'block';
    setTimeout(() => { document.getElementById('ob').classList.add('active'); }, 50);
  }
}

async function save() {
  if (!currentUser) return;
  try {
    await fetch('http://localhost:3000/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: currentUser, data: S })
    });
  } catch (err) {
    console.error('Save failed', err);
  }
}

// ── HELPER FUNCTIONS ─────────────────────────────

/** Format large numbers compactly (₹12,500 → ₹12.5K) */
function fmt(n) {
  if (n >= 100000) return (n / 100000).toFixed(1) + 'L';
  if (n >= 10000)  return (n / 1000).toFixed(1) + 'K';
  return n.toFixed(n % 1 === 0 ? 0 : 2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Get level object based on current XP */
function getLvl(xp) {
  if (xp < 200) return { name: 'Beginner Saver', min: 0,   max: 200,      ico: '🌱' };
  if (xp < 500) return { name: 'Smart Spender',  min: 200, max: 500,      ico: '✦'  };
  return           { name: 'Money Master',       min: 500, max: Infinity,  ico: '👑' };
}

/** Sum all expense amounts */
function getTotal() {
  return S.expenses.reduce((sum, e) => sum + e.amount, 0);
}

/** Build category → total spent map */
function getCats() {
  const t = {};
  S.expenses.forEach(e => { t[e.cat] = (t[e.cat] || 0) + e.amount; });
  return t;
}

/** Shake an input to signal validation error */
function shakeEl(id) {
  const el = document.getElementById(id);
  el.style.animation = 'none';
  el.offsetHeight; // force reflow
  el.style.animation = 'shake .4s ease';
}

// ── ONBOARDING ───────────────────────────────────

/** Step 1: Collect name & age */
function obStep1() {
  const name = document.getElementById('ob-name').value.trim();
  if (!name) { shakeEl('ob-name'); return; }
  S.user.name = name;
  S.user.age  = parseInt(document.getElementById('ob-age').value) || 22;
  document.getElementById('ob-s1').style.display = 'none';
  document.getElementById('ob-s2').style.display = 'block';
}

/** Step 2: Collect budget & currency */
function obStep2() {
  const budget = parseFloat(document.getElementById('ob-budget').value);
  if (!budget || budget < 100) { shakeEl('ob-budget'); return; }
  S.user.budget   = budget;
  S.user.currency = document.getElementById('ob-cur').value;
  document.getElementById('ob-s2').style.display = 'none';
  document.getElementById('ob-s3').style.display = 'block';
}

/** Handle avatar tile selection */
function selAv(el) {
  document.querySelectorAll('.av-opt').forEach(a => a.classList.remove('sel'));
  el.classList.add('sel');
  selAvV = el.dataset.e;
}

/** Complete onboarding and launch the app */
function obFinish() {
  S.user.avatar  = selAvV;
  S.onboarded    = true;
  save();

  // Animate out onboarding
  const ob = document.getElementById('ob');
  ob.style.transition = 'opacity 0.6s, transform 0.6s';
  ob.style.opacity    = '0';
  ob.style.transform  = 'scale(1.04)';
  setTimeout(() => { ob.style.display = 'none'; }, 650);

  initApp();
}

// ── APP INITIALISATION ───────────────────────────

function initApp() {
  const shell = document.getElementById('app-shell');
  shell.style.display = 'block';
  shell.classList.add('active');
  checkStreak();
  renderAll();
  initChart();
  updateChart();
}

/** Reset streak if last log was before yesterday */
function checkStreak() {
  const last  = S.user.lastLog;
  const today = new Date().toDateString();
  const yest  = new Date(Date.now() - 86400000).toDateString();
  if (last && last !== today && last !== yest) {
    S.user.streak = 0;
    save();
  }
}

// ── RENDER ALL ───────────────────────────────────
function renderAll() {
  renderHdr();
  renderDash();
  renderExpList();
  renderAch();
  renderSavingsGuide();
  updateChart();
}

// ── HEADER ──────────────────────────────────────
function renderHdr() {
  const u   = S.user;
  const lvl = getLvl(u.xp);

  document.getElementById('hdr-av').textContent   = u.avatar;
  document.getElementById('hdr-name').textContent = u.name;
  document.getElementById('hdr-lvl').textContent  = lvl.ico + ' ' + lvl.name;
  document.getElementById('streak').textContent   = u.streak;
  document.getElementById('cur-sym').textContent  = u.currency;

  // XP bar percentage within current level
  const pct = lvl.max === Infinity
    ? 100
    : Math.min(100, (u.xp - lvl.min) / (lvl.max - lvl.min) * 100);
  document.getElementById('xp-fill').style.width = pct + '%';
  document.getElementById('xp-now').textContent  = u.xp;
  document.getElementById('xp-next').textContent = lvl.max === Infinity
    ? '👑 Max Level!'
    : (lvl.max - u.xp) + ' XP to level up';
}

// ── DASHBOARD ───────────────────────────────────
function renderDash() {
  const u   = S.user;
  const cs  = u.currency;
  const ts  = getTotal();
  const rem = u.budget - ts;
  const pct = Math.min(100, (ts / u.budget) * 100) || 0;

  // Hero card
  document.getElementById('h-cur').textContent   = cs;
  document.getElementById('h-rem').textContent   = fmt(Math.max(0, rem));
  document.getElementById('lbl-sp').textContent  = 'Spent: ' + cs + fmt(ts);
  document.getElementById('lbl-bu').textContent  = 'Budget: ' + cs + fmt(u.budget);

  // Progress bar colour: sage (safe) → gold (warning) → terra (danger)
  const fill = document.getElementById('prog-fill');
  fill.style.width      = pct + '%';
  fill.style.background = pct < 60
    ? 'linear-gradient(90deg, #7A9E83, #B4CDB9)'
    : pct < 85
      ? 'linear-gradient(90deg, #C9A45C, #E8D0A0)'
      : 'linear-gradient(90deg, #C4714A, #E8A882)';

  // Mini stat tiles
  document.getElementById('s-spent').textContent = cs + fmt(ts);
  document.getElementById('s-cnt').textContent   = S.expenses.length;
  document.getElementById('s-xp').textContent    = u.xp;

  // Reactive avatar emoji
  const av = document.getElementById('react-av');
  av.textContent = pct < 50 ? '😊' : pct < 75 ? '😐' : pct < 90 ? '😰' : '😱';

  // Chart % label
  const rp = Math.round(pct);
  document.getElementById('c-pct').textContent    = rp + '%';
  document.getElementById('pct-tag').textContent  = rp + '% used';

  renderInsights(ts, rem, pct);
}

// ── SMART INSIGHTS ──────────────────────────────
function renderInsights(ts, rem, pct) {
  const u    = S.user;
  const cs   = u.currency;
  const cats = getCats();
  const ins  = [];

  // Main spending status
  if (pct > 85) {
    ins.push({ i: '🚨', t: 'Overspending Alert!', m: `You've used ${Math.round(pct)}% of your budget. Time to slow down.` });
  } else if (pct < 40) {
    ins.push({ i: '🌿', t: 'Great Restraint!', m: `${cs}${fmt(rem)} remaining. You're on track!` });
  } else {
    ins.push({ i: '📊', t: 'On Track', m: `${Math.round(100 - pct)}% of your budget remains. Keep going!` });
  }

  // Top spending category
  const top = Object.entries(cats).sort((a, b) => b[1] - a[1])[0];
  if (top && top[1] > 0) {
    ins.push({ i: '📈', t: 'Top Category: ' + top[0], m: `${cs}${fmt(top[1])} spent on ${top[0]} so far.` });
  }

  // Streak encouragement
  if (u.streak >= 3) {
    ins.push({ i: '🔥', t: u.streak + '-Day Streak!', m: 'You\'re building a powerful financial habit. Keep it up!' });
  }

  // Saving tip
  if (pct < 70 && ts > 0) {
    ins.push({ i: '💡', t: 'Saving Opportunity', m: `You could save ${cs}${fmt(u.budget * 0.1)} by cutting small daily expenses.` });
  }

  document.getElementById('insights').innerHTML = ins.map(i => `
    <div class="insight-card">
      <div class="ins-ico">${i.i}</div>
      <div class="ins-body"><h4>${i.t}</h4><p>${i.m}</p></div>
    </div>`).join('');
}

// ── CHART ────────────────────────────────────────
function initChart() {
  const ctx = document.getElementById('pieChart').getContext('2d');
  pieChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: [],
      datasets: [{ data: [], backgroundColor: [], borderWidth: 0, hoverOffset: 8 }]
    },
    options: {
      responsive:         true,
      maintainAspectRatio: false,
      cutout:             '72%',
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: c => ' ' + S.user.currency + fmt(c.raw) + ' (' + Math.round(c.percent) + '%)'
          },
          backgroundColor: '#FFF8F0',
          titleColor:      '#2C1810',
          bodyColor:       '#6B4F3A',
          borderColor:     'rgba(180,145,110,0.3)',
          borderWidth:     1,
          padding:         12,
          cornerRadius:    10
        }
      },
      animation: { animateScale: true, animateRotate: true, duration: 700 }
    }
  });

  const lctx = document.getElementById('lineChart').getContext('2d');
  lineChart = new Chart(lctx, {
    type: 'line',
    data: { labels: [], datasets: [{ label: 'Daily Spend', data: [], borderColor: '#FF8A50', backgroundColor: 'rgba(255,138,80,0.1)', fill: true, tension: 0.4 }] },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { cornerRadius: 10 } },
      scales: {
        x: { grid: { display: false } },
        y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' } }
      }
    }
  });
}

function renderSavingsGuide() {
  const ts = getTotal();
  const rem = Math.max(0, S.user.budget - ts);
  if (!rem) {
    document.getElementById('savings-guide').innerHTML = `<div class="insight-card"><div class="ins-ico">⚠️</div><div class="ins-body"><h4>Budget Exhausted</h4><p>You have spent all your budget for this month. Focus on strictly essential spending.</p></div></div>`;
    return;
  }
  
  const today = new Date();
  const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  const daysLeft = Math.max(1, endOfMonth.getDate() - today.getDate() + 1);
  const dailyLimit = rem / daysLeft;
  
  document.getElementById('savings-guide').innerHTML = `
    <div class="insight-card">
      <div class="ins-ico">📅</div>
      <div class="ins-body">
        <h4>${daysLeft} Days Remaining</h4>
        <p>You can comfortably spend <strong>${S.user.currency}${fmt(dailyLimit)}</strong> daily to stay on track.</p>
      </div>
    </div>
    <div class="insight-card">
      <div class="ins-ico">💡</div>
      <div class="ins-body">
        <h4>Savings Tip</h4>
        <p>Defer non-essential "Fun" and "Shopping" purchases to weekends to protect your daily limit.</p>
      </div>
    </div>
  `;
}

function updateChart() {
  const cats = getCats();
  const ts   = getTotal();
  const rem  = Math.max(0, S.user.budget - ts);
  const lbs  = [], data = [], cols = [];

  Object.entries(cats).forEach(([k, v]) => {
    if (v > 0) { lbs.push(k); data.push(v); cols.push(CAT_COLORS[k] || '#C8B09A'); }
  });

  if (rem > 0) { lbs.push('Remaining'); data.push(rem); cols.push('#EFE8D8'); }
  if (data.length === 0) { lbs.push('No Data'); data.push(1); cols.push('#EFE8D8'); }

  pieChart.data.labels                      = lbs;
  pieChart.data.datasets[0].data            = data;
  pieChart.data.datasets[0].backgroundColor = cols;
  pieChart.update();

  // Line chart update
  const dmap = {};
  S.expenses.forEach(e => { dmap[e.date] = (dmap[e.date] || 0) + e.amount; });
  const allDates = [...new Set(S.expenses.map(e => e.date))].slice(0, 7).reverse();
  const lineData = allDates.map(d => dmap[d]);
  
  if (lineChart) {
    lineChart.data.labels = allDates;
    lineChart.data.datasets[0].data = lineData;
    lineChart.update();
  }

  document.getElementById('legend').innerHTML = lbs.map((l, i) => `
    <div class="leg-item">
      <div class="leg-dot" style="background:${cols[i]}"></div>${l}
    </div>`).join('');
}

// ── EXPENSE MANAGEMENT ───────────────────────────

/** Select a category pill */
function selCat(el) {
  document.querySelectorAll('.cat-pill').forEach(b => b.classList.remove('sel'));
  el.classList.add('sel');
  selCatV = el.dataset.c;
}

/** Record a new expense */
function addExpense() {
  const amtEl = document.getElementById('exp-amt');
  const amt   = parseFloat(amtEl.value);
  if (!amt || amt <= 0) { shakeEl('exp-amt'); return; }

  const note  = document.getElementById('exp-note').value.trim();
  const today = new Date().toDateString();

  // Create expense object
  const exp = {
    id:     Date.now(),
    amount: amt,
    cat:    selCatV,
    note,
    date:   new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
  };

  S.expenses.unshift(exp);

  // XP: +15 for normal log, -10 if over budget
  const sp    = getTotal() / S.user.budget;
  const xpD   = sp > 1 ? -10 : 15;
  const xpMsg = xpD > 0 ? '+' + xpD + ' XP logged! 📝' : xpD + ' XP (over budget) ⚠️';
  gainXP(xpD, xpMsg);

  // Update streak
  const yest = new Date(Date.now() - 86400000).toDateString();
  if (S.user.lastLog !== today) {
    S.user.streak  = S.user.lastLog === yest ? S.user.streak + 1 : 1;
    S.user.lastLog = today;
  }

  save();
  checkBadges();
  renderAll();

  // Clear form
  amtEl.value = '';
  document.getElementById('exp-note').value = '';

  // Extra gamified feedback
  if (sp > 0.9) {
    showNotif('⚠️ Over Budget! Slow down.', '#C47A75');
  } else if (S.user.streak > 1) {
    showNotif('🔥 ' + S.user.streak + '-day streak!');
  }
}

/** Delete an expense entry */
function delExp(id) {
  S.expenses = S.expenses.filter(e => e.id !== id);
  save();
  renderAll();
}

/** Render the expense list */
function renderExpList() {
  const list = document.getElementById('exp-list');

  if (!S.expenses.length) {
    list.innerHTML = `
      <div class="empty">
        <span class="empty-ico">🌾</span>
        <p>No expenses yet.<br/>Start tracking mindfully.</p>
      </div>`;
    return;
  }

  list.innerHTML = S.expenses.slice(0, 30).map(e => `
    <div class="exp-item">
      <div class="exp-bubble" style="background:${CAT_COLORS[e.cat] || '#C8B09A'}18">
        ${CAT_ICONS[e.cat] || '📦'}
      </div>
      <div class="exp-info">
        <div class="exp-cat">${e.cat}</div>
        <div class="exp-note">${e.note || 'No note added'}</div>
      </div>
      <div class="exp-r">
        <div class="exp-amt">${S.user.currency}${fmt(e.amount)}</div>
        <div class="exp-date">${e.date}</div>
      </div>
      <button class="exp-del" onclick="delExp(${e.id})" title="Delete">✕</button>
    </div>`).join('');
}

// ── ACHIEVEMENTS RENDER ──────────────────────────
function renderAch() {
  const u   = S.user;
  const lvl = getLvl(u.xp);
  const ts  = getTotal();
  const sv  = Math.max(0, u.budget - ts);

  document.getElementById('a-av').textContent  = u.avatar;
  document.getElementById('a-lvl').textContent = lvl.name;
  document.getElementById('a-sub').textContent = lvl.max === Infinity
    ? '👑 You are at the maximum level!'
    : `${lvl.max - u.xp} XP until next level`;

  document.getElementById('a-xp').textContent = u.xp;
  document.getElementById('a-st').textContent = u.streak + '🔥';
  document.getElementById('a-sv').textContent = u.currency + fmt(sv);

  // Sync badge earned state
  Object.keys(u.badges).forEach(k => {
    const el = document.getElementById('bd-' + k);
    if (el) el.classList.toggle('earned', !!u.badges[k]);
  });
}

// ── XP SYSTEM ────────────────────────────────────

/** Add or remove XP, then show a notification */
function gainXP(amount, msg) {
  S.user.xp = Math.max(0, S.user.xp + amount);
  if (msg) showNotif(msg, amount > 0 ? null : '#C47A75');
  save();
}

// ── BADGE SYSTEM ─────────────────────────────────

/** Check all badge unlock conditions */
function checkBadges() {
  const u  = S.user;
  const bs = u.badges;
  const ts = getTotal();

  // First expense logged
  if (!bs.firstsave && S.expenses.length >= 1) {
    bs.firstsave = true;
    unlockBadge('firstsave', '💎 First Entry badge!');
    gainXP(50, '');
  }
  // 10+ expenses logged
  if (!bs.saver100 && S.expenses.length >= 10) {
    bs.saver100 = true;
    unlockBadge('saver100', '🌱 Prolific Logger badge!');
    gainXP(75, '');
  }
  // Stayed under budget
  if (!bs.budgetmaster && ts <= u.budget && S.expenses.length > 0) {
    bs.budgetmaster = true;
    unlockBadge('budgetmaster', '🏺 Budget Keeper badge!');
    gainXP(100, '');
  }
  // 7-day streak
  if (!bs.streak7 && u.streak >= 7) {
    bs.streak7 = true;
    unlockBadge('streak7', '🔥 7-Day Streak badge!');
    gainXP(150, '');
  }
  // Reached 500 XP
  if (!bs.moneymaster && u.xp >= 500) {
    bs.moneymaster = true;
    unlockBadge('moneymaster', '👑 Money Master badge!');
  }

  save();
}

function unlockBadge(id, msg) {
  setTimeout(() => showNotif('🏅 ' + msg), 450);
  const el = document.getElementById('bd-' + id);
  if (el) el.classList.add('earned');
}

// ── FLOATING NOTIFICATION ─────────────────────────
function showNotif(msg, bg) {
  const el       = document.createElement('div');
  el.className   = 'fnotif';
  el.textContent = msg;
  if (bg) el.style.background = bg;
  document.getElementById('root').appendChild(el);
  setTimeout(() => el.remove(), 2700);
}

// ── TAB SWITCHING ─────────────────────────────────
function switchTab(name, btn) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('on'));
  document.querySelectorAll('.nb').forEach(b => b.classList.remove('on'));
  document.getElementById('tab-' + name).classList.add('on');
  btn.classList.add('on');
}

// ── BUDGET MODAL ──────────────────────────────────
function openModal() {
  document.getElementById('new-budget').value = S.user.budget;
  document.getElementById('modal').classList.add('open');
}

function closeModal() {
  document.getElementById('modal').classList.remove('open');
}

function updateBudget() {
  const v = parseFloat(document.getElementById('new-budget').value);
  if (!v || v < 100) { shakeEl('new-budget'); return; }
  S.user.budget = v;
  save();
  renderAll();
  closeModal();
  showNotif('✓ Budget updated successfully');
}

function resetMonth() {
  if (!confirm('Reset all expenses and start a new month?')) return;
  S.expenses      = [];
  S.user.xp       = Math.floor(S.user.xp * 0.5); // carry half XP forward
  S.user.badges   = {
    firstsave: false, nospend: false, budgetmaster: false,
    streak7: false, moneymaster: false, saver100: false
  };
  save();
  renderAll();
  closeModal();
  showNotif('🌱 New month started!');
}

// ── BOOT ──────────────────────────────────────────
if (currentUser) {
  document.getElementById('login-screen').classList.remove('active');
  document.getElementById('login-screen').style.display = 'none';
  load();
}
