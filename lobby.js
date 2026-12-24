document.addEventListener("DOMContentLoaded", () => {
  const nicknameInput = document.getElementById("nickname");
  const skinSelect = document.getElementById("skin-select");
  const modeSelect = document.getElementById("mode-select");
  const botCountRange = document.getElementById("bot-count");
  const botCountLabel = document.getElementById("bot-count-label");
  const killLimitInput = document.getElementById("kill-limit");
  const playBtn = document.getElementById("play-btn");

  // Load saved data
  const saved = JSON.parse(localStorage.getItem("arena_io_save") || "{}");
  if (saved.nickname) nicknameInput.value = saved.nickname;
  if (saved.skin) skinSelect.value = saved.skin;
  if (saved.mode) modeSelect.value = saved.mode;
  if (saved.botCount !== undefined) {
    botCountRange.value = saved.botCount;
    botCountLabel.textContent = saved.botCount;
  }
  if (saved.killLimit) killLimitInput.value = saved.killLimit;

  botCountRange.addEventListener("input", () => {
    botCountLabel.textContent = botCountRange.value;
  });

  playBtn.addEventListener("click", () => {
    const nickname = nicknameInput.value.trim() || "Player";
    const skin = skinSelect.value;
    const mode = modeSelect.value;
    const botCount = parseInt(botCountRange.value);
    const killLimit = parseInt(killLimitInput.value) || 30;

    localStorage.setItem("arena_io_save", JSON.stringify({
      nickname, skin, mode, botCount, killLimit
    }));

    const params = new URLSearchParams({
      nickname,
      skin,
      mode,
      botCount,
      killLimit
    });

    window.location.href = `game.html?${params.toString()}`;
  });
});	