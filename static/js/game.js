// ─── State ───────────────────────────────────────────────────────────────────
const state = {
  playerCount: 0,
  players: [],         // [{ name, score, emoji, color }]
  companies: [],       // 10 companies for this session
  roundIndex: 0,
  guesses: [],         // guesses for current round [{ value, submitted }]
  TOTAL_ROUNDS: 10,
};

const EMOJIS = ['🦁','🐯','🦊','🐸','🐧','🦋','🐬','🦄'];
const COLORS = ['color-0','color-1','color-2','color-3','color-4','color-5','color-6','color-7'];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

// 조원 수치 표시 포맷 (소수점 1자리, 단 1조 미만은 소수점 1자리 그대로)
function formatTril(val) {
  if (val >= 100) return val.toFixed(0);
  if (val >= 10)  return val.toFixed(1);
  return val.toFixed(1);
}

// 오차율(%) 계산 — 퍼센트 오차
function pctError(guess, answer) {
  return Math.abs(guess - answer) / answer * 100;
}

// ─── Setup Screen ─────────────────────────────────────────────────────────────
document.querySelectorAll('.count-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.count-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    state.playerCount = parseInt(btn.dataset.count);
    document.getElementById('btn-to-names').disabled = false;
  });
});

document.getElementById('btn-to-names').addEventListener('click', () => {
  buildNameInputs();
  showScreen('screen-names');
});

// ─── Names Screen ─────────────────────────────────────────────────────────────
function buildNameInputs() {
  const container = document.getElementById('name-inputs-container');
  container.innerHTML = '';
  for (let i = 0; i < state.playerCount; i++) {
    const row = document.createElement('div');
    row.className = 'name-input-row';
    row.innerHTML = `
      <div class="player-avatar ${COLORS[i]}">${EMOJIS[i]}</div>
      <input class="name-input" type="text" placeholder="플레이어 ${i + 1}" maxlength="12" data-idx="${i}" />
    `;
    container.appendChild(row);
  }
}

document.getElementById('btn-start-game').addEventListener('click', async () => {
  state.players = [];
  document.querySelectorAll('.name-input').forEach((input, i) => {
    state.players.push({
      name: input.value.trim() || `플레이어 ${i + 1}`,
      score: 0,
      emoji: EMOJIS[i],
      color: COLORS[i],
    });
  });

  try {
    const res = await fetch('/api/companies/random');
    state.companies = await res.json();
  } catch (e) {
    alert('기업 데이터를 불러오는데 실패했습니다. 서버가 실행 중인지 확인해주세요.');
    return;
  }

  state.roundIndex = 0;
  startRound();
});

// ─── Round Screen ─────────────────────────────────────────────────────────────
function startRound() {
  state.guesses = state.players.map(() => ({ value: null, submitted: false }));
  renderRoundScreen();
  showScreen('screen-round');
}

function renderRoundScreen() {
  const company = state.companies[state.roundIndex];
  const roundNum = state.roundIndex + 1;

  // Progress
  const pct = ((roundNum - 1) / state.TOTAL_ROUNDS) * 100;
  document.getElementById('progress-fill').style.width = pct + '%';

  // Round badge
  document.getElementById('round-badge').textContent = `라운드 ${roundNum} / ${state.TOTAL_ROUNDS}`;

  // Mini scoreboard
  const mini = document.getElementById('scoreboard-mini');
  mini.innerHTML = state.players.map(p => `
    <div class="score-chip">
      <span class="score-dot ${p.color}" style="background: currentColor"></span>
      ${p.name.length > 5 ? p.name.slice(0, 5) + '…' : p.name} ${p.score}점
    </div>
  `).join('');

  // Company card
  const age = new Date().getFullYear() - company.founded_year;
  document.getElementById('company-badge').textContent = company.listed ? '상장사' : '비상장';
  document.getElementById('company-badge').className = 'company-badge ' + (company.listed ? 'badge-listed' : 'badge-unlisted');
  document.getElementById('company-years').textContent = `업력 ${age}년`;
  document.getElementById('company-name').textContent = company.name;
  document.getElementById('company-industry').textContent = company.industry;
  document.getElementById('company-desc').textContent = company.description;

  // Guess inputs
  renderGuessInputs();
}

function renderGuessInputs() {
  const container = document.getElementById('guess-inputs-grid');
  container.innerHTML = state.players.map((p, i) => {
    const submitted = state.guesses[i].submitted;
    return `
      <div class="guess-row ${submitted ? 'done' : ''}" id="guess-row-${i}">
        <div class="guess-avatar ${p.color}">${p.emoji}</div>
        <span class="guess-name">${p.name}</span>
        <div class="guess-input-wrap">
          <input
            class="guess-number-input"
            type="number"
            step="0.1"
            min="0"
            id="guess-input-${i}"
            placeholder="0.0"
            ${submitted ? `value="${state.guesses[i].value}" disabled` : ''}
          />
          <span class="unit-label">조원</span>
        </div>
        <span class="guess-check">${submitted ? '✅' : ''}</span>
      </div>
    `;
  }).join('');

  state.players.forEach((_, i) => {
    const input = document.getElementById(`guess-input-${i}`);
    if (!input) return;
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submitGuess(i);
    });
    input.addEventListener('blur', () => submitGuess(i));
  });

  updateRevealButton();
}

function submitGuess(playerIdx) {
  if (state.guesses[playerIdx].submitted) return;
  const input = document.getElementById(`guess-input-${playerIdx}`);
  const raw = parseFloat(input.value);
  if (input.value === '' || isNaN(raw) || raw < 0) return;

  state.guesses[playerIdx].value = raw;
  state.guesses[playerIdx].submitted = true;

  input.disabled = true;
  const row = document.getElementById(`guess-row-${playerIdx}`);
  row.classList.add('done');
  row.querySelector('.guess-check').textContent = '✅';

  updateRevealButton();
}

function updateRevealButton() {
  const allDone = state.guesses.every(g => g.submitted);
  document.getElementById('btn-reveal').disabled = !allDone;
}

document.getElementById('btn-reveal').addEventListener('click', () => {
  renderRevealScreen();
  showScreen('screen-reveal');
});

// ─── Reveal Screen ────────────────────────────────────────────────────────────
function renderRevealScreen() {
  const company = state.companies[state.roundIndex];
  const answer = company.market_cap;

  // Answer card
  document.getElementById('reveal-company-name').textContent = company.name;
  const valEl = document.getElementById('reveal-answer-value');
  valEl.textContent = formatTril(answer);
  valEl.className = 'answer-value pop-in';

  // 날짜 포맷
  const d = new Date(company.market_cap_date);
  const dateStr = `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 기준`;
  const listedStr = company.listed ? '' : '  (추정 기업가치)';
  document.getElementById('reveal-answer-date').textContent = dateStr + listedStr;

  // 오차율 기준 정렬 (가장 오차율 낮은 플레이어가 1위)
  const diffs = state.players.map((p, i) => ({
    playerIdx: i,
    name: p.name,
    emoji: p.emoji,
    color: p.color,
    guess: state.guesses[i].value,
    absDiff: Math.abs(state.guesses[i].value - answer),
    pctDiff: pctError(state.guesses[i].value, answer),
  }));

  diffs.sort((a, b) => a.pctDiff - b.pctDiff);

  // 최솟값 기준 공동 1위 판정 (오차율 0.1% 이내면 동점)
  const minPct = diffs[0].pctDiff;
  const winners = diffs.filter(d => Math.abs(d.pctDiff - minPct) < 0.1);

  // 점수 부여
  winners.forEach(w => {
    state.players[w.playerIdx].score += 1;
  });

  // 결과 렌더링
  const resultsContainer = document.getElementById('round-results');
  resultsContainer.innerHTML = diffs.map((d, rank) => {
    const isWinner = winners.some(w => w.playerIdx === d.playerIdx);
    const rankEmoji = rank === 0 ? '🥇' : rank === 1 ? '🥈' : rank === 2 ? '🥉' : `${rank + 1}위`;
    return `
      <div class="result-row">
        <div class="result-rank">${rankEmoji}</div>
        <div class="result-avatar ${d.color}">${d.emoji}</div>
        <div class="result-info">
          <div class="result-name">${d.name}</div>
          <div class="result-diff">오차 ${formatTril(d.absDiff)}조원 (${d.pctDiff.toFixed(1)}%)</div>
        </div>
        <div class="result-guess">${formatTril(d.guess)}조</div>
        ${isWinner ? '<span class="result-winner-badge">+1점</span>' : ''}
      </div>
    `;
  }).join('');

  // 승자 발표
  const announceEl = document.getElementById('winner-announce');
  if (winners.length === 1) {
    announceEl.innerHTML = `
      <div class="winner-announcement fade-in-up">
        <div class="trophy">🏆</div>
        <h3>이번 라운드 승자</h3>
        <div class="winner-name">${winners[0].name}</div>
      </div>
    `;
  } else {
    const names = winners.map(w => w.name).join(', ');
    announceEl.innerHTML = `
      <div class="tie-announcement fade-in-up">
        <div class="trophy">🤝</div>
        <h3>동점! 공동 승자</h3>
        <div style="font-size:18px;font-weight:800;color:#064e3b;margin-top:4px">${names}</div>
      </div>
    `;
  }

  // 다음 버튼
  const isLast = state.roundIndex >= state.TOTAL_ROUNDS - 1;
  document.getElementById('btn-next').textContent = isLast ? '최종 결과 보기 →' : '다음 라운드 →';
}

document.getElementById('btn-next').addEventListener('click', () => {
  state.roundIndex++;
  if (state.roundIndex >= state.TOTAL_ROUNDS) {
    renderFinalScreen();
    showScreen('screen-final');
  } else {
    startRound();
  }
});

// ─── Final Screen ─────────────────────────────────────────────────────────────
function renderFinalScreen() {
  const sorted = [...state.players]
    .map((p, i) => ({ ...p, originalIdx: i }))
    .sort((a, b) => b.score - a.score);

  const podium = document.getElementById('final-podium');
  const rankEmojis = ['🥇', '🥈', '🥉'];

  podium.innerHTML = sorted.map((p, rank) => `
    <div class="podium-row">
      <div class="podium-rank">${rankEmojis[rank] || `${rank + 1}위`}</div>
      <div class="podium-avatar ${p.color}">${p.emoji}</div>
      <div class="podium-name">${p.name}</div>
      <div class="podium-score">${p.score}<span>점</span></div>
    </div>
  `).join('');

  const topScore = sorted[0].score;
  const champions = sorted.filter(p => p.score === topScore);
  const champEl = document.getElementById('final-champion');

  if (champions.length === 1) {
    champEl.innerHTML = `
      <div class="winner-announcement">
        <div class="trophy">🏆</div>
        <h3>최종 우승자</h3>
        <div class="winner-name">${champions[0].name}</div>
      </div>
    `;
  } else {
    champEl.innerHTML = `
      <div class="tie-announcement">
        <div class="trophy">🤝</div>
        <h3>공동 우승!</h3>
        <div style="font-size:20px;font-weight:800;color:#064e3b;margin-top:4px">
          ${champions.map(c => c.name).join(' & ')}
        </div>
      </div>
    `;
  }
}

document.getElementById('btn-restart').addEventListener('click', () => {
  state.playerCount = 0;
  state.players = [];
  state.companies = [];
  state.roundIndex = 0;
  state.guesses = [];

  document.querySelectorAll('.count-btn').forEach(b => b.classList.remove('selected'));
  document.getElementById('btn-to-names').disabled = true;
  showScreen('screen-setup');
});
