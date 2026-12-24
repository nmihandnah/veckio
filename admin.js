document.addEventListener("DOMContentLoaded", () => {
  const adminPassInput = document.getElementById("admin-pass");
  const loginBtn = document.getElementById("admin-login-btn");
  const loginMsg = document.getElementById("login-msg");
  const loginSection = document.getElementById("login-section");
  const adminControls = document.getElementById("admin-controls");
  const botRange = document.getElementById("admin-bot-range");
  const botVal = document.getElementById("admin-bot-val");
  const botToggleBtn = document.getElementById("admin-bot-toggle");
  const killLimitInput = document.getElementById("admin-kill-limit");
  const timeLimitInput = document.getElementById("admin-time-limit");
  const applySettingsBtn = document.getElementById("admin-apply-settings");
  const broadcastInput = document.getElementById("broadcast-msg");
  const broadcastBtn = document.getElementById("admin-broadcast-btn");
  const resetLbBtn = document.getElementById("admin-reset-lb");
  const logoutBtn = document.getElementById("admin-logout-btn");
  const gameLog = document.getElementById("game-log");
  const serverStatus = document.getElementById("server-status");
  const leaderboardDisplay = document.getElementById("leaderboard-display");

  const ADMIN_PASSWORD = "admin123";
  let isAdmin = false;
  let botsEnabled = true;
  let logs = [];

  // Load saved admin state
  const savedAdmin = JSON.parse(localStorage.getItem("arena_io_admin") || "{}");
  if (savedAdmin.isLoggedIn) {
    loginSection.style.display = "none";
    adminControls.style.display = "block";
    isAdmin = true;
    if (savedAdmin.botsEnabled !== undefined) {
      botsEnabled = savedAdmin.botsEnabled;
      botRange.value = savedAdmin.botCount || 8;
      botVal.textContent = botRange.value;
      updateBotButton();
    }
  }

  function addLog(message) {
    const time = new Date().toLocaleTimeString();
    logs.unshift(`[${time}] ${message}`);
    if (logs.length > 50) logs.pop();
    renderLogs();
  }

  function renderLogs() {
    gameLog.innerHTML = logs.map(log => `<div>${log}</div>`).join("");
  }

  function renderServerStatus() {
    const saved = JSON.parse(localStorage.getItem("arena_io_save") || "{}");
    const lb = JSON.parse(localStorage.getItem("arena_io_leaderboard") || "[]");
    
    serverStatus.innerHTML = `
      <div>🟢 Server: Running</div>
      <div>👥 Mode: ${saved.mode || "ffa"}</div>
      <div>🤖 Bots: ${botsEnabled ? "ON" : "OFF"} (${botRange.value})</div>
      <div>⚔ Kill Limit: ${killLimitInput.value}</div>
      <div>⏱ Time Limit: ${timeLimitInput.value}s</div>
      <div>🏆 Total Players (LB): ${lb.length}</div>
    `;
  }

  function renderLeaderboard() {
    const lb = JSON.parse(localStorage.getItem("arena_io_leaderboard") || "[]");
    if (lb.length === 0) {
      leaderboardDisplay.innerHTML = "<div style='color:#666'>No data yet</div>";
      return;
    }
    leaderboardDisplay.innerHTML = lb
      .sort((a, b) => b.kills - a.kills)
      .slice(0, 10)
      .map((entry, i) => `
        <div class="lb-entry">
          <span>${i + 1}. ${entry.name}</span>
          <span>${entry.kills} kills</span>
        </div>
      `).join("");
  }

  function updateBotButton() {
    botToggleBtn.textContent = botsEnabled ? "Tắt Bot" : "Bật Bot";
  }

  // Login
  loginBtn.addEventListener("click", () => {
    if (adminPassInput.value === ADMIN_PASSWORD) {
      isAdmin = true;
      loginSection.style.display = "none";
      adminControls.style.display = "block";
      loginMsg.textContent = "✅ Đăng nhập thành công!";
      loginMsg.className = "msg success";
      addLog("Admin logged in");
      
      localStorage.setItem("arena_io_admin", JSON.stringify({
        isLoggedIn: true,
        botsEnabled: botsEnabled,
        botCount: parseInt(botRange.value)
      }));

      renderServerStatus();
      renderLeaderboard();
    } else {
      loginMsg.textContent = "❌ Sai mật khẩu!";
      loginMsg.className = "msg";
      addLog("Failed login attempt");
    }
  });

  // Bot range
  botRange.addEventListener("input", () => {
    botVal.textContent = botRange.value;
  });

  // Bot toggle
  botToggleBtn.addEventListener("click", () => {
    botsEnabled = !botsEnabled;
    updateBotButton();
    addLog(`Bots ${botsEnabled ? "enabled" : "disabled"}`);
    
    localStorage.setItem("arena_io_admin", JSON.stringify({
      isLoggedIn: true,
      botsEnabled: botsEnabled,
      botCount: parseInt(botRange.value)
    }));

    renderServerStatus();
  });

  // Apply settings
  applySettingsBtn.addEventListener("click", () => {
    addLog(`Settings updated: KillLimit=${killLimitInput.value}, TimeLimit=${timeLimitInput.value}`);
    alert("✅ Settings applied! (Note: This affects new games)");
    renderServerStatus();
  });

  // Broadcast
  broadcastBtn.addEventListener("click", () => {
    const msg = broadcastInput.value.trim();
    if (msg) {
      addLog(`Broadcast sent: "${msg}"`);
      localStorage.setItem("arena_io_broadcast", msg);
      alert("✅ Broadcast sent!");
      broadcastInput.value = "";
    }
  });

  // Reset leaderboard
  resetLbBtn.addEventListener("click", () => {
    if (confirm("Are you sure you want to reset the leaderboard?")) {
      localStorage.removeItem("arena_io_leaderboard");
      leaderboardDisplay.innerHTML = "<div style='color:#666'>Leaderboard reset</div>";
      addLog("Leaderboard reset");
    }
  });

  // Logout
  logoutBtn.addEventListener("click", () => {
    isAdmin = false;
    loginSection.style.display = "block";
    adminControls.style.display = "none";
    loginMsg.textContent = "";
    adminPassInput.value = "";
    localStorage.removeItem("arena_io_admin");
    addLog("Admin logged out");
  });

  // Initialize
  renderLogs();
});