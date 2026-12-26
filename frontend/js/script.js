
/* ==========================================
   WORDVERSE - COMPLETE GAME SYSTEM
   AUTH + GAME + STATS + PROGRESS + LEADERBOARD
========================================== */

const API_URL = "http://127.0.0.1:5000";

let authToken = localStorage.getItem("wordverse_token");
let currentPlayer = null;

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const maxWrongGuesses = 6;

let currentWord = "";
let currentHint = "";
let guessedLetters = [];
let wrongGuesses = 0;
let score = 0;
let timer = 0;
let timerInterval = null;
let difficulty = "easy";

let gameActive = false;
let hintUsed = false;
let questionLoading = false;
let gameResultSaved = false;

let currentQuestionProgress = null;
let leaderboardLoading = false;
let leaderboardRefreshPending = false;

/* ==========================================
   STYLES
========================================== */

const styles = document.createElement("style");

styles.textContent = `
[hidden]{display:none!important}

.auth-overlay{
position:fixed;inset:0;z-index:10001;
background:rgba(5,6,17,.92);backdrop-filter:blur(15px);
display:flex;align-items:center;justify-content:center;
padding:20px;overflow-y:auto
}
.auth-card{
width:100%;max-width:440px;background:linear-gradient(145deg,#1b1d3a,#101225);
border:1px solid rgba(167,139,250,.3);border-radius:22px;
padding:35px;position:relative;box-shadow:0 25px 90px rgba(0,0,0,.5)
}
.auth-close{
position:absolute;right:20px;top:15px;width:35px;height:35px;
border:none;border-radius:9px;background:rgba(255,255,255,.08);
color:white;font-size:22px;cursor:pointer
}
.auth-card h2{color:white;font-size:28px;margin-bottom:8px}
.auth-card>p{color:#aaaac3;font-size:13px;margin-bottom:25px}
.auth-field{margin-bottom:18px}
.auth-field label{display:block;color:#d6d1e9;font-size:13px;margin-bottom:8px}
.auth-field input{
width:100%;padding:14px;background:#242743;border:1px solid rgba(255,255,255,.12);
border-radius:10px;color:white;outline:none;box-sizing:border-box
}
.auth-field input:focus{border-color:#a78bfa}
.auth-submit{
width:100%;padding:14px;border:none;border-radius:10px;color:white;
font-weight:700;background:linear-gradient(100deg,#966aff,#558cff);
cursor:pointer;margin-top:5px
}
.auth-submit:disabled{opacity:.6;cursor:wait}
.auth-message{color:#ff8e9e;font-size:13px;margin-top:15px;min-height:18px}
.auth-switch{color:#b9a5ff;font-size:13px;text-align:center;margin-top:22px}
.auth-switch button{background:none;border:none;color:#a78bfa;font-weight:700;cursor:pointer}

.game-overlay{
position:fixed;inset:0;z-index:9999;background:rgba(5,6,17,.96);
backdrop-filter:blur(18px);display:none;overflow-y:auto;padding:30px 15px
}
.game-overlay.active{display:flex;align-items:center;justify-content:center}
.game-container{
width:100%;max-width:850px;background:linear-gradient(145deg,#171a35,#0d1020);
border:1px solid rgba(155,125,255,.3);border-radius:24px;padding:30px;
position:relative;box-shadow:0 20px 100px rgba(0,0,0,.5);margin:auto
}
.game-header{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(255,255,255,.1);padding-bottom:20px}
.game-brand{font-size:22px;font-weight:800;color:white}
.game-brand span{color:#a78bfa}
.game-close{background:rgba(255,255,255,.08);color:white;width:38px;height:38px;border-radius:10px;font-size:23px;cursor:pointer;border:0}
.game-close:hover{background:#ed5570}
.game-info{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:25px 0}
.game-info-box{background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.08);border-radius:13px;text-align:center;padding:15px 5px}
.game-info-box p{color:#aaaac3;font-size:12px;margin-bottom:8px}
.game-info-box h3{font-size:23px;color:#b49aff}
.game-main{display:grid;grid-template-columns:1fr 1fr;gap:25px;align-items:center}
.hangman-board{min-height:280px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.025);border-radius:18px;border:1px solid rgba(255,255,255,.07)}
.hangman-board svg{width:100%;max-width:280px}
.hangman-part{stroke:#a78bfa;stroke-width:6;stroke-linecap:round;fill:none;opacity:0;transition:opacity .3s}
.hangman-part.visible{opacity:1}
.game-word-area{text-align:center}
.game-label{font-size:11px;letter-spacing:2px;color:#aaaac3}
.game-word{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin:28px 0}
.letter-slot{width:35px;height:48px;border-bottom:3px solid #9b7cff;display:grid;place-items:center;font-size:25px;font-weight:700;color:white}
.hint-box{background:rgba(151,119,255,.09);border:1px solid rgba(151,119,255,.2);border-radius:12px;padding:15px;color:#c4b4ff;font-size:13px;line-height:1.6;min-height:65px;margin-bottom:15px}
.hint-button{background:rgba(151,119,255,.15);color:#c5b3ff;border:1px solid rgba(151,119,255,.3);padding:11px 20px;border-radius:9px;font-weight:600;cursor:pointer}
.hint-button:disabled{opacity:.4;cursor:not-allowed}
.keyboard-area{margin-top:30px}
.keyboard-title{color:#aaaac3;font-size:12px;letter-spacing:2px;text-align:center;margin-bottom:17px}
.game-keyboard{display:flex;justify-content:center;flex-wrap:wrap;gap:9px}
.game-key{width:45px;height:45px;border-radius:9px;background:#242743;color:white;font-size:15px;font-weight:700;transition:.2s;cursor:pointer;border:0}
.game-key:hover:not(:disabled){background:#8060df;transform:translateY(-3px)}
.game-key.correct{background:#167b5b;color:white}
.game-key.wrong{background:#913d50;opacity:.5}
.game-key:disabled{cursor:not-allowed}
.game-message{text-align:center;min-height:28px;margin-top:20px;font-size:14px;color:#b8a6ff}
.game-progress{text-align:center;color:#aaaac3;font-size:12px;margin-top:10px}
.game-actions{display:flex;justify-content:center;flex-wrap:wrap;gap:12px;margin-top:20px}
.game-action-button{padding:13px 23px;border-radius:10px;color:white;background:linear-gradient(100deg,#966aff,#558cff);font-weight:600;cursor:pointer;border:0}
.game-action-button.secondary{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12)}
.game-action-button:disabled{opacity:.5;cursor:wait}
.difficulty-select{background:#242743;color:white;border:1px solid #555078;padding:10px;border-radius:8px;outline:none}
.game-result{display:none;position:absolute;inset:0;background:rgba(8,9,20,.97);border-radius:24px;z-index:5;align-items:center;justify-content:center;text-align:center;padding:25px;overflow-y:auto}
.game-result.show{display:flex}
.game-result h2{font-size:34px;margin-bottom:15px;color:white}
.game-result p{color:#aaaac3;line-height:1.8;margin-bottom:25px}

.stats-panel{
display:none;margin-top:22px;padding:22px;
background:rgba(151,119,255,.07);
border:1px solid rgba(151,119,255,.22);border-radius:16px
}
.stats-panel.show{display:block}
.stats-panel h3{color:#fff;margin-bottom:18px;text-align:center}
.stats-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.stat-card{padding:15px 8px;background:rgba(255,255,255,.05);border-radius:12px;text-align:center}
.stat-card span{display:block;color:#aaaac3;font-size:11px;margin-bottom:8px}
.stat-card strong{font-size:22px;color:#b49aff}
.stats-level{margin-top:17px}
.stats-level-head{display:flex;justify-content:space-between;color:#ddd;font-size:12px;margin-bottom:8px}
.stats-track{height:8px;background:#292b46;border-radius:20px;overflow:hidden}
.stats-fill{height:100%;background:linear-gradient(90deg,#966aff,#558cff);border-radius:20px}
.stats-note{text-align:center;color:#aaaac3;font-size:12px;margin-top:15px}

/* LEADERBOARD */

.leaderboard-podium{
display:flex;align-items:end;justify-content:center;gap:18px;
min-height:240px;margin:25px auto 35px
}
.podium-card{
width:29%;max-width:220px;text-align:center;padding:20px 10px;
background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);
border-radius:15px 15px 8px 8px;overflow:hidden
}
.podium-card.first{
min-height:220px;border-color:rgba(255,209,102,.6);
background:linear-gradient(180deg,rgba(255,209,102,.15),rgba(255,255,255,.025))
}
.podium-card.second{min-height:185px;border-color:rgba(200,209,224,.4)}
.podium-card.third{min-height:165px;border-color:rgba(205,139,98,.5)}
.podium-medal{font-size:35px;margin-bottom:10px}
.podium-rank{font-size:11px;letter-spacing:2px;color:#b49aff;font-weight:800}
.first .podium-rank{color:#ffd166}
.second .podium-rank{color:#c8d1e0}
.third .podium-rank{color:#cd8b62}
.podium-name{font-weight:700;font-size:14px;margin:10px 0;overflow-wrap:anywhere}
.podium-score{font-size:13px;color:#aaaac3}
.current-rank-message{
padding:16px 20px;margin:15px 0 25px;border-radius:12px;
border:1px solid rgba(84,185,255,.25);
background:rgba(84,185,255,.08);color:#a9dfff;
font-size:14px;font-weight:600
}
.leaderboard-table-wrapper{overflow-x:auto;border:1px solid rgba(255,255,255,.1);border-radius:13px}
.leaderboard-table{width:100%;border-collapse:collapse;min-width:400px}
.leaderboard-table th{
padding:17px 20px;text-align:left;font-size:11px;
letter-spacing:1.5px;color:#aaaac3;background:rgba(255,255,255,.04)
}
.leaderboard-table td{
padding:17px 20px;border-top:1px solid rgba(255,255,255,.08);font-size:14px
}
.leaderboard-table tbody tr:hover{background:rgba(152,117,255,.07)}
.leaderboard-table .rank-number{font-weight:800;color:#a78bfa}
.leaderboard-table .player-points{color:#8ecfff;font-weight:700}
.leaderboard-table tr.current-player{background:rgba(84,185,255,.1)}
.leaderboard-loading{text-align:center;padding:20px;color:#aaaac3}
.leaderboard-refresh:disabled{opacity:.5;cursor:wait}

@media(max-width:600px){
.auth-card{padding:25px 20px}
.game-container{padding:18px}
.game-main{grid-template-columns:1fr}
.hangman-board{min-height:210px}
.hangman-board svg{max-width:220px}
.game-key{width:37px;height:40px}
.letter-slot{width:26px;font-size:19px}
.game-info-box h3{font-size:19px}
.stats-grid{grid-template-columns:repeat(2,1fr)}
.leaderboard-podium{gap:7px;min-height:190px}
.podium-card{padding:15px 5px}
.podium-card.first{min-height:190px}
.podium-card.second{min-height:160px}
.podium-card.third{min-height:145px}
.podium-name{font-size:11px}
.podium-medal{font-size:27px}
}
`;

document.head.appendChild(styles);

/* ==========================================
   HELPERS
========================================== */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function formatNumber(value) {
    return Number(value || 0).toLocaleString();
}

function getElement(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = getElement(id);
    if (element) element.textContent = value;
}

/* ==========================================
   AUTHENTICATION
========================================== */

function authMessage(message, success = false) {
    const element = getElement("authMessage");

    if (element) {
        element.textContent = message;
        element.style.color = success ? "#54d6a0" : "#ff8e9e";
    }
}

function openAuth(mode = "login") {
    const overlay = getElement("authOverlay");

    if (!overlay) {
        alert("Authentication interface not found. Check index.html.");
        return;
    }

    const isRegister = mode === "register";

    const usernameField = getElement("usernameField");
    const usernameInput = getElement("authUsername");

    if (usernameField) usernameField.hidden = !isRegister;
    if (usernameInput) usernameInput.required = isRegister;

    setText("authTitle", isRegister ? "Create Account" : "Welcome Back");

    setText(
        "authSubtitle",
        isRegister
            ? "Join WORDVERSE and start your word adventure."
            : "Login to continue your word adventure."
    );

    setText("authSubmit", isRegister ? "Create Account" : "Login");

    const switchElement = getElement("authSwitch");

    if (switchElement) {
        switchElement.innerHTML = isRegister
            ? `Already have an account? <button type="button" onclick="openAuth('login')">Login</button>`
            : `Don't have an account? <button type="button" onclick="openAuth('register')">Sign Up</button>`;
    }

    getElement("authForm")?.reset();
    authMessage("");

    overlay.hidden = false;
    document.body.style.overflow = "hidden";

    window.currentAuthMode = mode;
}

function closeAuth() {
    const overlay = getElement("authOverlay");

    if (overlay) overlay.hidden = true;

    if (!getElement("gameOverlay")?.classList.contains("active")) {
        document.body.style.overflow = "";
    }
}

async function handleAuthSubmit(event) {
    event.preventDefault();

    const mode = window.currentAuthMode || "login";
    const button = getElement("authSubmit");

    if (!button) return;

    const email = getElement("authEmail")?.value.trim();
    const password = getElement("authPassword")?.value;
    const username = getElement("authUsername")?.value.trim();

    if (!email || !password || (mode === "register" && !username)) {
        authMessage("Please fill in all required fields.");
        return;
    }

    button.disabled = true;
    button.textContent = "Please wait...";

    try {
        const endpoint = mode === "register" ? "/api/register" : "/api/login";

        const response = await fetch(API_URL + endpoint, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(
                mode === "register"
                    ? {username, email, password}
                    : {email, password}
            )
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Authentication failed.");
        }

        authToken = data.token;
        currentPlayer = data.player;

        localStorage.setItem("wordverse_token", authToken);

        updateAuthUI(currentPlayer);
        closeAuth();

        alert(
            mode === "register"
                ? "Account created successfully! Welcome to WORDVERSE."
                : "Login successful! Welcome back."
        );

    } catch (error) {
        authMessage(error.message);
    } finally {
        button.disabled = false;
        button.textContent = mode === "register" ? "Create Account" : "Login";
    }
}

/* ==========================================
   PLAYER PROFILE
========================================== */

function updateAuthUI(player, refreshLeaderboard = true) {
    currentPlayer = player || null;

    const accountActions = getElement("accountActions");
    const loggedInActions = getElement("loggedInActions");
    const profile = getElement("playerProfile");

    if (accountActions) accountActions.hidden = !!player;
    if (loggedInActions) loggedInActions.hidden = !player;
    if (profile) profile.hidden = !player;

    if (!player) {
        if (refreshLeaderboard) loadLeaderboard();
        return;
    }

    setText("profileUsername", player.username || "Player");
    setText("profileEmail", player.email || "");
    setText("profileScore", formatNumber(player.score));
    setText("navUsername", player.username || "Player");

    if (refreshLeaderboard) loadLeaderboard();
}

async function loadPlayerProfile() {
    if (!authToken) {
        updateAuthUI(null);
        return;
    }

    try {
        const response = await fetch(API_URL + "/api/profile", {
            headers: {"Authorization": "Bearer " + authToken}
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Session expired.");
        }

        updateAuthUI(data.player || data);

    } catch (error) {
        console.warn("Profile loading:", error.message);

        authToken = null;
        currentPlayer = null;

        localStorage.removeItem("wordverse_token");
        updateAuthUI(null);
    }
}

function logoutPlayer() {
    if (gameActive || getElement("gameOverlay")?.classList.contains("active")) {
        closeGame();
    }

    authToken = null;
    currentPlayer = null;

    localStorage.removeItem("wordverse_token");

    updateAuthUI(null);

    alert("You have logged out successfully.");
}

/* ==========================================
   GAME HTML
========================================== */

const gameHTML = `
<div class="game-overlay" id="gameOverlay">
<div class="game-container">

    <div class="game-header">
        <div class="game-brand">WORD<span>VERSE</span></div>
        <button class="game-close" onclick="closeGame()">×</button>
    </div>

    <div class="game-info">
        <div class="game-info-box">
            <p>YOUR SCORE</p>
            <h3 id="gameScore">0</h3>
        </div>
        <div class="game-info-box">
            <p>TIME</p>
            <h3 id="gameTimer">00:00</h3>
        </div>
        <div class="game-info-box">
            <p>MISTAKES</p>
            <h3 id="gameMistakes">0 / 6</h3>
        </div>
    </div>

    <div style="text-align:center;margin-bottom:20px">
        <select id="difficultySelect" class="difficulty-select"
            onchange="changeDifficulty(this.value)">
            <option value="easy">Easy Level</option>
            <option value="medium">Medium Level</option>
            <option value="hard">Hard Level</option>
        </select>
    </div>

    <div class="game-progress" id="gameProgress">
        Loading question progress...
    </div>

    <div class="game-main">
        <div class="hangman-board">
            <svg viewBox="0 0 260 280">
                <g class="hangman-part" style="opacity:1">
                    <path d="M25 255 H225 M75 255 V25 H175 V50"/>
                </g>
                <circle id="part1" class="hangman-part" cx="175" cy="76" r="25"/>
                <path id="part2" class="hangman-part" d="M175 101 V175"/>
                <path id="part3" class="hangman-part" d="M175 120 L135 150"/>
                <path id="part4" class="hangman-part" d="M175 120 L215 150"/>
                <path id="part5" class="hangman-part" d="M175 175 L140 225"/>
                <path id="part6" class="hangman-part" d="M175 175 L210 225"/>
            </svg>
        </div>

        <div class="game-word-area">
            <p class="game-label">GUESS THE HIDDEN WORD</p>
            <div class="game-word" id="gameWord"></div>
            <div class="hint-box" id="hintBox">Loading your word...</div>
            <button class="hint-button" id="hintButton" onclick="showHint()">
                ✦ Get Hint
            </button>
        </div>
    </div>

    <div class="keyboard-area">
        <p class="keyboard-title">SELECT A LETTER</p>
        <div class="game-keyboard" id="gameKeyboard"></div>
    </div>

    <div class="game-message" id="gameMessage">
        Good luck! Find the hidden word.
    </div>

    <div class="game-actions">
        <button class="game-action-button secondary" id="newWordButton"
            onclick="newGame()">↻ New Word</button>

        <button class="game-action-button secondary"
            onclick="toggleStatistics()">📊 Statistics</button>

        <button class="game-action-button" onclick="closeGame()">Exit Game</button>
    </div>

    <div class="stats-panel" id="statsPanel">
        <h3>YOUR WORDVERSE STATISTICS</h3>
        <div id="statsContent">Loading statistics...</div>
    </div>

    <div class="game-result" id="gameResult">
        <div>
            <h2 id="resultTitle">YOU WIN!</h2>
            <p id="resultDescription"></p>
            <button class="game-action-button" id="resultButton"
                onclick="newGame()">Play Again →</button>
        </div>
    </div>

</div>
</div>
`;

document.body.insertAdjacentHTML("beforeend", gameHTML);

/* ==========================================
   QUESTION PROGRESS
========================================== */

async function fetchQuestionProgress() {
    if (!authToken) return;

    try {
        const response = await fetch(API_URL + "/api/question-progress", {
            headers: {"Authorization": "Bearer " + authToken}
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Progress unavailable.");
        }

        currentQuestionProgress = data;
        displayQuestionProgress(data);

    } catch (error) {
        console.error("Progress loading:", error);
    }
}

function displayQuestionProgress(data) {
    const element = getElement("gameProgress");
    if (!element) return;

    const levels = data.progress || data;
    const current = levels[difficulty];

    if (current) {
        element.textContent =
            `${difficulty.toUpperCase()} — ${current.played} / ${current.total} words completed | ${current.remaining} remaining`;
    }
}

async function fetchNextQuestion() {
    if (!authToken || !currentPlayer) {
        openAuth("login");
        return null;
    }

    const response = await fetch(
        API_URL + "/api/question?difficulty=" + encodeURIComponent(difficulty),
        {
            headers: {"Authorization": "Bearer " + authToken}
        }
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Could not load question.");
    }

    return data;
}

/* ==========================================
   STATISTICS
========================================== */

async function loadStatistics() {
    const content = getElement("statsContent");

    if (!content) return;

    if (!authToken) {
        content.textContent = "Please login to view statistics.";
        return;
    }

    content.textContent = "Loading your statistics...";

    try {
        const response = await fetch(API_URL + "/api/statistics", {
            headers: {"Authorization": "Bearer " + authToken}
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Could not load statistics.");
        }

        const overall = data.overall || {};
        const levels = data.levels || {};

        const levelHTML = ["easy", "medium", "hard"].map(level => {
            const item = levels[level] || {};

            const played = Number(item.questions_played || 0);
            const total = Number(item.total_questions || 0);
            const percentage = Math.min(
                100,
                Math.max(0, Number(item.progress_percentage || 0))
            );

            return `
                <div class="stats-level">
                    <div class="stats-level-head">
                        <strong>${level.toUpperCase()}</strong>
                        <span>${formatNumber(played)} / ${formatNumber(total)}</span>
                    </div>
                    <div class="stats-track">
                        <div class="stats-fill" style="width:${percentage}%"></div>
                    </div>
                    <div class="stats-level-head" style="margin-top:7px">
                        <span>${formatNumber(item.games_won)} wins · ${formatNumber(item.games_lost)} losses</span>
                        <span>${formatNumber(item.remaining_questions)} remaining</span>
                    </div>
                </div>
            `;
        }).join("");

        content.innerHTML = `
            <div class="stats-grid">
                <div class="stat-card">
                    <span>GAMES PLAYED</span>
                    <strong>${formatNumber(overall.games_played)}</strong>
                </div>
                <div class="stat-card">
                    <span>GAMES WON</span>
                    <strong>${formatNumber(overall.games_won)}</strong>
                </div>
                <div class="stat-card">
                    <span>GAMES LOST</span>
                    <strong>${formatNumber(overall.games_lost)}</strong>
                </div>
                <div class="stat-card">
                    <span>WIN RATE</span>
                    <strong>${formatNumber(overall.win_percentage)}%</strong>
                </div>
                <div class="stat-card">
                    <span>TOTAL SCORE</span>
                    <strong>${formatNumber(data.player?.total_score)}</strong>
                </div>
                <div class="stat-card">
                    <span>POINTS EARNED</span>
                    <strong>${formatNumber(overall.total_points)}</strong>
                </div>
            </div>

            <h3 style="margin-top:25px;margin-bottom:10px">LEVEL PROGRESS</h3>
            ${levelHTML}

            <p class="stats-note">
                Your statistics are saved in your WORDVERSE account.
            </p>
        `;

    } catch (error) {
        console.error("Statistics error:", error);
        content.textContent = error.message;
    }
}

function toggleStatistics() {
    const panel = getElement("statsPanel");
    if (!panel) return;

    panel.classList.toggle("show");

    if (panel.classList.contains("show")) {
        loadStatistics();
    }
}

/* ==========================================
   LEADERBOARD
========================================== */

async function loadLeaderboard() {
    const podium = getElement("leaderboardPodium");
    const rows = getElement("leaderboardBody");
    const status = getElement("leaderboardStatus");
    const rankMessage = getElement("currentRankDisplay");
    const refreshButton = getElement("leaderboardRefresh");

    if (!podium || !rows || !status) return;

    if (leaderboardLoading) {
        leaderboardRefreshPending = true;
        return;
    }

    leaderboardLoading = true;

    if (refreshButton) refreshButton.disabled = true;

    status.textContent = "Loading leaderboard...";

    try {
        const headers = {};

        if (authToken) {
            headers.Authorization = "Bearer " + authToken;
        }

        const response = await fetch(API_URL + "/api/leaderboard", {
            method: "GET",
            headers,
            cache: "no-store"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Leaderboard unavailable.");
        }

        const players = Array.isArray(data.leaderboard)
            ? data.leaderboard
            : [];

        // Current player rank

        if (rankMessage) {
            if (currentPlayer && data.current_player_rank != null) {
                rankMessage.innerHTML = `
                    <strong>Your Rank: #${formatNumber(data.current_player_rank)}</strong>
                    &nbsp; | &nbsp;
                    ${escapeHTML(currentPlayer.username)}
                    &nbsp; | &nbsp;
                    ${formatNumber(currentPlayer.score)} Points
                `;
            } else if (currentPlayer) {
                rankMessage.textContent = "Your rank is currently unavailable.";
            } else {
                rankMessage.textContent = "Login to view your personal ranking.";
            }
        }

        // Top three podium

        const podiumPlayers = [
            {player: players[1], position: "second", medal: "🥈"},
            {player: players[0], position: "first", medal: "🥇"},
            {player: players[2], position: "third", medal: "🥉"}
        ];

        const podiumHTML = podiumPlayers
            .filter(item => item.player)
            .map(item => `
                <div class="podium-card ${item.position}">
                    <div class="podium-medal">${item.medal}</div>
                    <div class="podium-rank">RANK ${formatNumber(item.player.rank)}</div>
                    <div class="podium-name">
                        ${escapeHTML(item.player.username)}
                    </div>
                    <div class="podium-score">
                        <strong>${formatNumber(item.player.score)}</strong> PTS
                    </div>
                </div>
            `).join("");

        podium.innerHTML = podiumHTML ||
            `<p class="leaderboard-loading">No players found yet.</p>`;

        // Ranking table

        if (!players.length) {
            rows.innerHTML = `
                <tr><td colspan="3">No players found yet.</td></tr>
            `;
        } else {
            rows.innerHTML = players.map(player => {
                const isCurrentPlayer =
                    currentPlayer &&
                    String(player.username).toLowerCase() ===
                    String(currentPlayer.username).toLowerCase();

                return `
                    <tr class="${isCurrentPlayer ? "current-player" : ""}">
                        <td class="rank-number">#${formatNumber(player.rank)}</td>
                        <td class="player-name">
                            ${escapeHTML(player.username)}
                            ${isCurrentPlayer ? " (You)" : ""}
                        </td>
                        <td class="player-points">
                            ${formatNumber(player.score)} PTS
                        </td>
                    </tr>
                `;
            }).join("");
        }

        status.textContent =
            `Showing ${formatNumber(players.length)} players out of ${formatNumber(data.total_players)} registered players.`;

    } catch (error) {
        console.error("Leaderboard error:", error);

        podium.innerHTML = "";
        rows.innerHTML = `
            <tr><td colspan="3">Could not load leaderboard.</td></tr>
        `;

        status.textContent =
            error.message + " Check whether the backend is running.";

    } finally {
        leaderboardLoading = false;

        if (refreshButton) refreshButton.disabled = false;

        if (leaderboardRefreshPending) {
            leaderboardRefreshPending = false;
            loadLeaderboard();
        }
    }
}

/* ==========================================
   SAVE GAME RESULT
========================================== */

async function saveGameResult(won, points) {
    if (!authToken || !currentPlayer || gameResultSaved) return;

    gameResultSaved = true;

    try {
        const response = await fetch(API_URL + "/api/game-result", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": "Bearer " + authToken
            },
            body: JSON.stringify({
                difficulty,
                word: currentWord,
                result: won ? "won" : "lost",
                points
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Could not save game result.");
        }

        // Update profile without triggering duplicate leaderboard requests.

        updateAuthUI(data.player, false);

        setText(
            "gameMessage",
            won
                ? "Your victory and score have been saved! 🏆"
                : "Your game result has been saved."
        );

        await Promise.all([
            loadLeaderboard(),
            getElement("statsPanel")?.classList.contains("show")
                ? loadStatistics()
                : Promise.resolve(),
            fetchQuestionProgress()
        ]);

    } catch (error) {
        console.error("Game result saving failed:", error);

        gameResultSaved = false;

        setText(
            "gameMessage",
            "Game finished, but result could not be saved. " + error.message
        );
    }
}

/* ==========================================
   START GAME
========================================== */

function startGame() {
    if (!authToken || !currentPlayer) {
        openAuth("login");
        return;
    }

    getElement("gameOverlay")?.classList.add("active");
    document.body.style.overflow = "hidden";

    fetchQuestionProgress();
    newGame();
}

function closeGame() {
    getElement("gameOverlay")?.classList.remove("active");

    document.body.style.overflow = "";

    gameActive = false;
    questionLoading = false;

    stopTimer();
}

/* ==========================================
   NEW GAME
========================================== */

async function newGame() {
    if (questionLoading) return;

    stopTimer();

    gameActive = false;
    questionLoading = true;

    const result = getElement("gameResult");
    const message = getElement("gameMessage");
    const hintBox = getElement("hintBox");
    const hintButton = getElement("hintButton");
    const newWordButton = getElement("newWordButton");
    const resultButton = getElement("resultButton");

    result?.classList.remove("show");

    if (message) message.textContent = "Loading a new word from WORDVERSE...";
    if (hintBox) hintBox.textContent = "Getting your hint...";

    if (hintButton) hintButton.disabled = true;
    if (newWordButton) newWordButton.disabled = true;
    if (resultButton) resultButton.disabled = true;

    const keyboard = getElement("gameKeyboard");
    const word = getElement("gameWord");

    if (keyboard) keyboard.innerHTML = "";
    if (word) word.innerHTML = "";

    try {
        const data = await fetchNextQuestion();

        if (!data) return;

        if (data.completed) {
            showLevelCompleted(data);
            return;
        }

        const question = data.question;

        if (!question || !question.word || !question.hint) {
            throw new Error("The server returned an invalid question.");
        }

        currentWord = question.word.toUpperCase();
        currentHint = question.hint;

        if (!/^[A-Z]+$/.test(currentWord)) {
            throw new Error("The received word contains unsupported characters.");
        }

        guessedLetters = [];
        wrongGuesses = 0;
        timer = 0;
        hintUsed = false;
        gameResultSaved = false;

        gameActive = true;

        if (hintBox) {
            hintBox.textContent = "Need help? Use a hint to reveal a clue!";
        }

        if (hintButton) hintButton.disabled = false;

        if (message) message.textContent = "Good luck! Find the hidden word.";

        const difficultySelect = getElement("difficultySelect");
        if (difficultySelect) difficultySelect.value = difficulty;

        updateScore();
        updateWord();
        createKeyboard();
        updateHangman();
        updateMistakes();

        setText("gameTimer", "00:00");

        setText(
            "gameProgress",
            `${difficulty.toUpperCase()} — ${data.played} / ${data.total} words completed | ${data.remaining} remaining`
        );

        startTimer();

    } catch (error) {
        console.error("Question loading failed:", error);

        if (message) message.textContent = error.message || "Unable to load question.";
        if (hintBox) hintBox.textContent = "Question could not be loaded.";

    } finally {
        questionLoading = false;

        if (newWordButton) newWordButton.disabled = false;
        if (resultButton) resultButton.disabled = false;
    }
}

/* ==========================================
   COMPLETED LEVEL
========================================== */

function showLevelCompleted(data) {
    gameActive = false;
    stopTimer();

    const word = getElement("gameWord");
    const keyboard = getElement("gameKeyboard");

    if (word) word.innerHTML = "";
    if (keyboard) keyboard.innerHTML = "";

    setText("hintBox", "You have mastered every word in this difficulty!");
    setText("gameMessage", "All questions completed!");

    const hintButton = getElement("hintButton");
    if (hintButton) hintButton.disabled = true;

    setText(
        "gameProgress",
        `${difficulty.toUpperCase()} — ${data.played || data.total} / ${data.total} completed`
    );

    setText("resultTitle", "🏆 LEVEL COMPLETED!");

    setText(
        "resultDescription",
        data.message ||
        `Amazing! You completed all ${data.total} words in ${difficulty.toUpperCase()} difficulty.`
    );

    const button = getElement("resultButton");

    if (button) {
        button.textContent = "Start Fresh Round ↻";
        button.onclick = startFreshRound;
    }

    getElement("gameResult")?.classList.add("show");
}

async function startFreshRound() {
    if (questionLoading || !authToken) return;

    questionLoading = true;
    stopTimer();

    const button = getElement("resultButton");

    if (button) {
        button.disabled = true;
        button.textContent = "Resetting...";
    }

    try {
        const response = await fetch(API_URL + "/api/reset-questions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": "Bearer " + authToken
            },
            body: JSON.stringify({difficulty})
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Could not reset questions.");
        }

        getElement("gameResult")?.classList.remove("show");

        await fetchQuestionProgress();

        questionLoading = false;

        if (button) {
            button.disabled = false;
            button.textContent = "Play Again →";
            button.onclick = newGame;
        }

        await newGame();

    } catch (error) {
        questionLoading = false;

        if (button) {
            button.disabled = false;
            button.textContent = "Try Again";
        }

        setText("resultDescription", error.message);
    }
}

/* ==========================================
   DIFFICULTY
========================================== */

function changeDifficulty(value) {
    if (!["easy", "medium", "hard"].includes(value)) return;
    if (questionLoading) return;

    difficulty = value;

    fetchQuestionProgress();
    newGame();
}

/* ==========================================
   KEYBOARD
========================================== */

function createKeyboard() {
    const keyboard = getElement("gameKeyboard");
    if (!keyboard) return;

    keyboard.innerHTML = alphabet.split("").map(letter => `
        <button class="game-key" id="key-${letter}"
            onclick="guessLetter('${letter}')">
            ${letter}
        </button>
    `).join("");
}

function guessLetter(letter) {
    if (!gameActive || guessedLetters.includes(letter)) return;

    guessedLetters.push(letter);

    const key = getElement("key-" + letter);

    if (currentWord.includes(letter)) {
        key?.classList.add("correct");

        setText("gameMessage", "Excellent! Correct letter! ✨");

        updateWord();

        if (currentWord.split("").every(character =>
            guessedLetters.includes(character)
        )) {
            endGame(true);
        }

    } else {
        key?.classList.add("wrong");
        wrongGuesses++;

        setText("gameMessage", "Oops! Wrong letter. Try again!");

        updateHangman();

        if (wrongGuesses >= maxWrongGuesses) {
            endGame(false);
        }
    }

    if (key) key.disabled = true;

    updateScore();
    updateMistakes();
}

function updateWord() {
    const element = getElement("gameWord");
    if (!element) return;

    element.innerHTML = currentWord.split("").map(letter => `
        <span class="letter-slot">
            ${guessedLetters.includes(letter) ? escapeHTML(letter) : ""}
        </span>
    `).join("");
}

function updateHangman() {
    for (let i = 1; i <= maxWrongGuesses; i++) {
        const part = getElement("part" + i);

        if (part) {
            part.classList.toggle("visible", i <= wrongGuesses);
        }
    }
}

/* ==========================================
   HINT
========================================== */

function showHint() {
    if (!gameActive || hintUsed) return;

    hintUsed = true;

    setText("hintBox", "💡 " + currentHint);

    const button = getElement("hintButton");
    if (button) button.disabled = true;

    setText("gameMessage", "Hint unlocked! Use it wisely.");
}

/* ==========================================
   SCORE AND MISTAKES
========================================== */

function updateScore() {
    setText("gameScore", formatNumber(score));
}

function updateMistakes() {
    setText("gameMistakes", wrongGuesses + " / " + maxWrongGuesses);
}

/* ==========================================
   TIMER
========================================== */

function startTimer() {
    stopTimer();

    timerInterval = setInterval(() => {
        if (!gameActive) return;

        timer++;

        const minutes = String(Math.floor(timer / 60)).padStart(2, "0");
        const seconds = String(timer % 60).padStart(2, "0");

        setText("gameTimer", minutes + ":" + seconds);

    }, 1000);
}

function stopTimer() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
}

/* ==========================================
   END GAME
========================================== */

function endGame(won) {
    if (!gameActive) return;

    gameActive = false;
    stopTimer();

    const result = getElement("gameResult");
    const resultButton = getElement("resultButton");

    if (resultButton) {
        resultButton.onclick = newGame;
        resultButton.textContent = "Play Again →";
    }

    let earnedPoints = 0;

    if (won) {
        earnedPoints = Math.max(
            10,
            100 - (wrongGuesses * 10) - (hintUsed ? 20 : 0)
        );

        score += earnedPoints;

        setText("resultTitle", "🎉 YOU WIN!");

        setText(
            "resultDescription",
            "Amazing! The word was " + currentWord +
            ". You earned " + earnedPoints + " points!"
        );

        setText("gameMessage", "Congratulations! You're a Word Master!");

    } else {
        setText("resultTitle", "GAME OVER!");

        setText(
            "resultDescription",
            "The correct word was " + currentWord +
            ". Don't give up. Try again!"
        );

        setText("gameMessage", "Better luck next time!");
    }

    updateScore();

    result?.classList.add("show");

    saveGameResult(won, earnedPoints);
}

/* ==========================================
   LEADERBOARD REFRESH BUTTON
========================================== */

document.addEventListener("click", function(event) {
    const refreshButton = event.target.closest("#leaderboardRefresh");

    if (refreshButton) {
        loadLeaderboard();
    }
});

/* ==========================================
   PHYSICAL KEYBOARD
========================================== */

document.addEventListener("keydown", function(event) {
    const authOverlay = getElement("authOverlay");
    const gameOverlay = getElement("gameOverlay");

    if (event.key === "Escape") {
        if (authOverlay && !authOverlay.hidden) {
            closeAuth();
            return;
        }

        if (gameOverlay?.classList.contains("active")) {
            closeGame();
        }

        return;
    }

    if (!gameActive) return;

    if (
        event.target.tagName === "INPUT" ||
        event.target.tagName === "TEXTAREA" ||
        event.target.tagName === "SELECT" ||
        event.target.isContentEditable
    ) return;

    const key = event.key.toUpperCase();

    if (alphabet.includes(key) && key.length === 1) {
        guessLetter(key);
    }
});

/* ==========================================
   INITIALIZE
========================================== */

document.addEventListener("DOMContentLoaded", function() {
    const authForm = getElement("authForm");

    if (authForm) {
        authForm.addEventListener("submit", handleAuthSubmit);
    }

    loadPlayerProfile();
    loadLeaderboard();
});

console.log(
    "WORDVERSE Complete Game + Authentication + Statistics + Leaderboard Loaded!"
);
