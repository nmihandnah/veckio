(function () {
  /* ===== CONFIGURATION ===== */
  const config = {
    gravity: 25,
    jumpForce: 9,
    moveSpeed: 12,
    slideSpeed: 20,
    slideDuration: 0.6,
    slideCooldown: 1.5,
    mouseSensitivity: 0.002,
    health: 100,
    respawnDelay: 3,
    fov: 75
  };

  /* ===== WEAPONS ===== */
  const weapons = {
    rifle: {
      name: "Assault Rifle",
      damage: 18,
      fireRate: 110,
      magazineSize: 30,
      reloadTime: 1800,
      spread: 0.018,
      range: 120,
      recoil: 0.015,
      auto: true
    },
    sniper: {
      name: "Sniper Rifle",
      damage: 95,
      fireRate: 1200,
      magazineSize: 5,
      reloadTime: 2500,
      spread: 0.002,
      range: 300,
      recoil: 0.06,
      auto: false
    },
    shotgun: {
      name: "Shotgun",
      damage: 14,
      pellets: 8,
      fireRate: 750,
      magazineSize: 8,
      reloadTime: 2200,
      spread: 0.08,
      range: 25,
      recoil: 0.05,
      auto: false
    },
    pistol: {
      name: "Handgun",
      damage: 22,
      fireRate: 250,
      magazineSize: 12,
      reloadTime: 1400,
      spread: 0.02,
      range: 60,
      recoil: 0.02,
      auto: false
    },
    melee: {
      name: "Fists",
      damage: 15,
      fireRate: 400,
      magazineSize: Infinity,
      reloadTime: 0,
      spread: 0,
      range: 4,
      recoil: 0,
      auto: false
    }
  };

  /* ===== STATE ===== */
  let scene, camera, renderer;
  let clock = new THREE.Clock();
  let player = {
    health: config.health,
    maxHealth: config.health,
    kills: 0,
    deaths: 0,
    velocity: new THREE.Vector3(),
    onGround: true,
    sliding: false,
    slideTimer: 0,
    slideCooldownTimer: 0,
    currentWeapon: "rifle",
    weaponStates: {},
    alive: true,
    respawnTimer: 0,
    skin: "default",
    skinColor: 0x3a7bd5
  };

  let bots = [];
  let kills = 0;
  let killLimit = 30;
  let timeLeft = 600;
  let matchMode = "ffa";
  let nickname = "Player";
  let leaderboard = [];
  let chatOpen = false;
  let paused = false;
  let broadcastMsg = "";
  let broadcastTimer = 0;
  let lastShootTime = 0;
  let isMouseDown = false;
  let keysDown = {};
  let mapObjects = [];
  let muzzleFlash = null;
  let muzzleLight = null;
  let pointerLocked = false;

  /* ===== INIT ===== */
  function init() {
    readURLParams();
    initConfig();
    initScene();
    initLighting();
    initMap();
    initCamera();
    initWeaponModels();
    initBots();
    initLeaderboard();
    initEvents();
    startTimer();
    animate();
  }

  function readURLParams() {
    const params = new URLSearchParams(window.location.search);
    nickname = params.get("nickname") || "Player";
    player.skin = params.get("skin") || "default";
    matchMode = params.get("mode") || "ffa";
    killLimit = parseInt(params.get("killLimit")) || 30;
    const botCount = parseInt(params.get("botCount")) || 8;

    for (const key in weapons) {
      player.weaponStates[key] = {
        ammo: weapons[key].magazineSize,
        reloading: false,
        reloadProgress: 0
      };
    }

    for (let i = 0; i < botCount; i++) {
      createBot();
    }
  }

  function initConfig() {
    const skinColors = {
      default: 0x3a7bd5,
      tactical: 0x2d5a27,
      neon: 0x00ff88,
      stealth: 0x333333,
      gold: 0xffd700
    };
    player.skinColor = skinColors[player.skin] || skinColors.default;

    document.getElementById("hud-team").textContent = matchMode.toUpperCase();
    updateHUD();
  }

  function initScene() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb);
    scene.fog = new THREE.Fog(0x87ceeb, 50, 200);

    camera = new THREE.PerspectiveCamera(
      config.fov,
      window.innerWidth / window.innerHeight,
      0.1,
      500
    );
    camera.position.set(0, 2, 0);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const container = document.getElementById("game-container");
    container.innerHTML = "";
    container.appendChild(renderer.domElement);
  }

  function initLighting() {
    const ambient = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(50, 80, 30);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 200;
    dirLight.shadow.camera.left = -80;
    dirLight.shadow.camera.right = 80;
    dirLight.shadow.camera.top = 80;
    dirLight.shadow.camera.bottom = -80;
    scene.add(dirLight);

    const hemi = new THREE.HemisphereLight(0x87ceeb, 0x3a5a3a, 0.3);
    scene.add(hemi);
  }

  function initMap() {
    // Ground
    const groundGeo = new THREE.PlaneGeometry(160, 160);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x4a7c59,
      roughness: 0.9
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Walls (boundary)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x666677 });
    const wallHeight = 6;

    const walls = [
      { pos: [0, wallHeight/2, -80], size: [160, wallHeight, 2] },
      { pos: [0, wallHeight/2, 80], size: [160, wallHeight, 2] },
      { pos: [-80, wallHeight/2, 0], size: [2, wallHeight, 160] },
      { pos: [80, wallHeight/2, 0], size: [2, wallHeight, 160] }
    ];

    walls.forEach(w => {
      const geo = new THREE.BoxGeometry(...w.size);
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.position.set(...w.pos);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      mapObjects.push(mesh);
    });

    // Cover objects (boxes, crates)
    const coverMat = new THREE.MeshStandardMaterial({ color: 0x8b6914 });
    const coverPositions = [
      [20, 1.5, 20], [-20, 1.5, 20], [20, 1.5, -20], [-20, 1.5, -20],
      [40, 1.5, 0], [-40, 1.5, 0], [0, 1.5, 40], [0, 1.5, -40],
      [60, 1.5, 40], [-60, 1.5, 40], [60, 1.5, -40], [-60, 1.5, -40]
    ];

    coverPositions.forEach(pos => {
      const size = 2 + Math.random() * 2;
      const geo = new THREE.BoxGeometry(size, size, size);
      const mesh = new THREE.Mesh(geo, coverMat);
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      mapObjects.push(mesh);
    });
  }

  function initCamera() {
    camera.rotation.order = "YXZ";
  }

  function initWeaponModels() {
    // Create simple weapon model (attached to camera)
    const gunGroup = new THREE.Group();

    // Main body
    const bodyGeo = new THREE.BoxGeometry(0.08, 0.08, 0.5);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.set(0.2, -0.15, -0.3);
    gunGroup.add(body);

    // Barrel
    const barrelGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8);
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
    const barrel = new THREE.Mesh(barrelGeo, barrelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.2, -0.12, -0.6);
    gunGroup.add(barrel);

    // Muzzle flash
    const flashGeo = new THREE.SphereGeometry(0.05, 8, 8);
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xffff00, transparent: true, opacity: 0 });
    muzzleFlash = new THREE.Mesh(flashGeo, flashMat);
    muzzleFlash.position.set(0.2, -0.12, -0.75);
    gunGroup.add(muzzleFlash);

    // Muzzle light
    muzzleLight = new THREE.PointLight(0xffaa00, 0, 10);
    muzzleLight.position.copy(muzzleFlash.position);
    gunGroup.add(muzzleLight);

    camera.add(gunGroup);
    scene.add(camera);
  }

  function createBot() {
    const botGroup = new THREE.Group();

    // Body
    const bodyGeo = new THREE.CylinderGeometry(0.4, 0.4, 1.6, 8);
    const colors = [0xff4444, 0x44ff44, 0x4444ff, 0xffff44, 0xff44ff, 0x44ffff, 0xff8800, 0x8800ff];
    const color = colors[Math.floor(Math.random() * colors.length)];
    const bodyMat = new THREE.MeshStandardMaterial({ color: color });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.8;
    body.castShadow = true;
    botGroup.add(body);

    // Head
    const headGeo = new THREE.SphereGeometry(0.3, 8, 8);
    const headMat = new THREE.MeshStandardMaterial({ color: 0xffccaa });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 1.8;
    head.castShadow = true;
    botGroup.add(head);

    // Random position
    const x = (Math.random() - 0.5) * 100;
    const z = (Math.random() - 0.5) * 100;
    botGroup.position.set(x, 0, z);

    scene.add(botGroup);

    const botName = "Bot " + (bots.length + 1);
    bots.push({
      group: botGroup,
      health: 100,
      maxHealth: 100,
      velocity: new THREE.Vector3(),
      onGround: true,
      lastShootTime: 0,
      fireRate: 200 + Math.random() * 300,
      damage: 10 + Math.random() * 10,
      name: botName,
      kills: 0,
      alive: true,
      target: null,
      moveTimer: 0,
      moveDirection: new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize(),
      state: "patrol" // patrol, chase, flee
    });

    // Add to leaderboard
    leaderboard.push({
      name: botName,
      kills: 0,
      deaths: 0,
      isBot: true
    });
  }

  function initLeaderboard() {
    // Add player to leaderboard
    leaderboard.unshift({
      name: nickname,
      kills: 0,
      deaths: 0,
      isBot: false
    });
    updateLeaderboard();
  }

  function initEvents() {
    // Pointer lock
    renderer.domElement.addEventListener("click", () => {
      if (!pointerLocked) {
        renderer.domElement.requestPointerLock();
      }
    });

    document.addEventListener("pointerlockchange", () => {
      pointerLocked = document.pointerLockElement === renderer.domElement;
    });

    // Mouse movement
    document.addEventListener("mousemove", (e) => {
      if (!pointerLocked || paused || chatOpen) return;

      camera.rotation.y -= e.movementX * config.mouseSensitivity;
      camera.rotation.x -= e.movementY * config.mouseSensitivity;
      camera.rotation.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, camera.rotation.x));
    });

    // Mouse buttons
    document.addEventListener("mousedown", (e) => {
      if (!pointerLocked || paused || chatOpen) return;
      if (e.button === 0) isMouseDown = true;
      if (e.button === 2) {
        // ADS (aim down sights)
        config.fov = 40;
        camera.fov = 40;
        camera.updateProjectionMatrix();
      }
    });

    document.addEventListener("mouseup", (e) => {
      if (e.button === 0) isMouseDown = false;
      if (e.button === 2) {
        config.fov = 75;
        camera.fov = 75;
        camera.updateProjectionMatrix();
      }
    });

    document.addEventListener("contextmenu", (e) => e.preventDefault());

    // Keyboard
    document.addEventListener("keydown", (e) => {
      keysDown[e.code] = true;

      if (e.code === "Escape") {
        if (chatOpen) {
          closeChat();
        } else {
          togglePause();
        }
      }

      if (e.code === "Enter") {
        if (!chatOpen && pointerLocked) {
          openChat();
        }
      }

      if (e.code === "Tab") {
        e.preventDefault();
        toggleLeaderboard();
      }

      // Weapon slots
      if (e.code === "Digit1") switchWeapon("rifle");
      if (e.code === "Digit2") switchWeapon("shotgun");
      if (e.code === "Digit3") switchWeapon("sniper");
      if (e.code === "Digit4") switchWeapon("pistol");
      if (e.code === "Digit5") switchWeapon("melee");

      // Reload
      if (e.code === "KeyR") reloadWeapon();
    });

    document.addEventListener("keyup", (e) => {
      keysDown[e.code] = false;
    });

    // Chat input
    const chatInput = document.getElementById("chat-input");
    chatInput.addEventListener("keydown", (e) => {
      if (e.code === "Enter") {
        const msg = chatInput.value.trim();
        if (msg) {
          addChatMessage(nickname, msg, false);
        }
        chatInput.value = "";
        closeChat();
      }
      if (e.code === "Escape") {
        closeChat();
      }
    });

    // Pause menu buttons
    document.getElementById("resume-btn").addEventListener("click", togglePause);
    document.getElementById("quit-btn").addEventListener("click", quitGame);

    // Weapon slots click
    document.querySelectorAll(".weapon-slot").forEach(slot => {
      slot.addEventListener("click", () => {
        switchWeapon(slot.dataset.weapon);
      });
    });

    // Window resize
    window.addEventListener("resize", () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  function switchWeapon(weaponKey) {
    if (player.weaponStates[player.currentWeapon].reloading) return;
    player.currentWeapon = weaponKey;
    updateWeaponUI();
  }

  function reloadWeapon() {
    const state = player.weaponStates[player.currentWeapon];
    const weapon = weapons[player.currentWeapon];

    if (state.reloading || state.ammo === weapon.magazineSize) return;

    state.reloading = true;
    state.reloadProgress = 0;

    document.getElementById("reload-bar-container").style.display = "block";

    const reloadInterval = setInterval(() => {
      state.reloadProgress += 50;
      document.getElementById("reload-bar").style.width = (state.reloadProgress / weapon.reloadTime * 100) + "%";

      if (state.reloadProgress >= weapon.reloadTime) {
        clearInterval(reloadInterval);
        state.ammo = weapon.magazineSize;
        state.reloading = false;
        document.getElementById("reload-bar-container").style.display = "none";
        updateWeaponUI();
      }
    }, 50);
  }

  function shoot() {
    const weapon = weapons[player.currentWeapon];
    const now = Date.now();

    if (now - lastShootTime < weapon.fireRate) return;
    if (player.weaponStates[player.currentWeapon].reloading) return;
    if (player.weaponStates[player.currentWeapon].ammo <= 0) {
      reloadWeapon();
      return;
    }
    if (!player.alive) return;

    lastShootTime = now;
    player.weaponStates[player.currentWeapon].ammo--;

    // Muzzle flash effect
    muzzleFlash.material.opacity = 1;
    muzzleLight.intensity = 2;
    setTimeout(() => {
      muzzleFlash.material.opacity = 0;
      muzzleLight.intensity = 0;
    }, 50);

    // Recoil
    camera.rotation.x += weapon.recoil;

    // Raycasting
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

    const pellets = weapon.pellets || 1;
    for (let p = 0; p < pellets; p++) {
      const spreadX = (Math.random() - 0.5) * weapon.spread;
      const spreadY = (Math.random() - 0.5) * weapon.spread;
      raycaster.ray.direction.x += spreadX;
      raycaster.ray.direction.y += spreadY;

      const intersects = raycaster.intersectObjects(scene.children, true);

      for (let i = 0; i < intersects.length; i++) {
        const hit = intersects[i];
        if (hit.distance > weapon.range) continue;

        // Check if hit a bot
        for (const bot of bots) {
          if (!bot.alive) continue;
          const botMeshes = bot.group.children;
          for (const mesh of botMeshes) {
            if (hit.object === mesh || hit.object.parent === mesh) {
              damageBot(bot, weapon.damage);
              break;
            }
          }
        }

        // Check if hit player
        if (hit.point.distanceTo(camera.position) < 10) {
          // Could add player hitscan here
        }

        break;
      }
    }

    updateWeaponUI();
  }

  function damageBot(bot, damage) {
    bot.health -= damage;

    if (bot.health <= 0) {
      bot.alive = false;
      player.kills++;
      kills++;

      // Update leaderboard
      const playerEntry = leaderboard.find(e => !e.isBot);
      if (playerEntry) playerEntry.kills = player.kills;

      const botEntry = leaderboard.find(e => e.name === bot.name);
      if (botEntry) botEntry.deaths++;

      addKillFeed(nickname, bot.name);
      updateHUD();
      updateLeaderboard();

      // Respawn bot
      setTimeout(() => {
        respawnBot(bot);
      }, 3000);
    } else {
      // Flash red
      const body = bot.group.children[0];
      const originalColor = body.material.color.getHex();
      body.material.color.setHex(0xff0000);
      setTimeout(() => {
        body.material.color.setHex(originalColor);
      }, 100);
    }
  }

  function respawnBot(bot) {
    bot.health = bot.maxHealth;
    bot.alive = true;
    bot.group.position.set(
      (Math.random() - 0.5) * 100,
      0,
      (Math.random() - 0.5) * 100
    );
  }

  function addKillFeed(killer, victim) {
    const feed = document.getElementById("kill-feed");
    const entry = document.createElement("div");
    entry.className = "kill-entry";
    entry.textContent = `${killer} eliminated ${victim}`;
    feed.appendChild(entry);

    setTimeout(() => {
      if (entry.parentNode) entry.parentNode.removeChild(entry);
    }, 4000);
  }

  function updateHUD() {
    document.getElementById("kill-count").textContent = `${kills} / ${killLimit}`;
    document.getElementById("health-fill").style.width = (player.health / player.maxHealth * 100) + "%";
    document.getElementById("health-text").textContent = `${Math.ceil(player.health)} / ${player.maxHealth}`;
  }

  function updateWeaponUI() {
    const weapon = weapons[player.currentWeapon];
    const state = player.weaponStates[player.currentWeapon];

    document.getElementById("weapon-name").textContent = weapon.name;
    document.getElementById("ammo-display").textContent = state.reloading ? "RELOADING" : `${state.ammo} / ∞`;

    document.querySelectorAll(".weapon-slot").forEach(slot => {
      slot.classList.toggle("active", slot.dataset.weapon === player.currentWeapon);
    });
  }

  function updateLeaderboard() {
    const sorted = [...leaderboard].sort((a, b) => b.kills - a.kills);
    const list = document.getElementById("leaderboard-list");
    list.innerHTML = "";

    sorted.slice(0, 10).forEach((entry, index) => {
      const div = document.createElement("div");
      div.className = "lb-entry" + (entry.isBot ? "" : " self");
      div.innerHTML = `<span>${index + 1}. ${entry.name}</span><span>${entry.kills}</span>`;
      list.appendChild(div);
    });
  }

  function toggleLeaderboard() {
    const panel = document.getElementById("leaderboard-panel");
    panel.classList.toggle("show");
  }

  function openChat() {
    chatOpen = true;
    document.exitPointerLock();
    document.getElementById("chat-input").classList.add("show");
    document.getElementById("chat-input").focus();
  }

  function closeChat() {
    chatOpen = false;
    document.getElementById("chat-input").classList.remove("show");
    renderer.domElement.requestPointerLock();
  }

  function addChatMessage(name, msg, isBot) {
    const box = document.getElementById("chat-box");
    const line = document.createElement("div");
    line.className = "chat-line";
    line.textContent = `${name}: ${msg}`;
    box.appendChild(line);
    box.scrollTop = box.scrollHeight;

    // Keep max 20 messages
    while (box.children.length > 20) {
      box.removeChild(box.firstChild);
    }
  }

  function togglePause() {
    paused = !paused;
    document.getElementById("pause-menu").classList.toggle("show", paused);

    if (!paused && pointerLocked) {
      // Resume
    } else if (paused) {
      document.exitPointerLock();
    }
  }

  function quitGame() {
    document.exitPointerLock();
    window.location.href = "index.html";
  }

  function startTimer() {
    timeLeft = 600;
    const timerInterval = setInterval(() => {
      if (paused) return;
      timeLeft--;
      const mins = Math.floor(timeLeft / 60);
      const secs = timeLeft % 60;
      document.getElementById("timer").textContent =
        `${mins}:${secs.toString().padStart(2, "0")}`;

      if (timeLeft <= 0 || kills >= killLimit) {
        clearInterval(timerInterval);
        addChatMessage("System", `Match ended! Kills: ${kills}`, false);
        setTimeout(quitGame, 3000);
      }
    }, 1000);
  }

  /* ===== UPDATE LOOP ===== */
  function updatePlayer(delta) {
    if (!player.alive) {
      player.respawnTimer -= delta;
      if (player.respawnTimer <= 0) {
        respawnPlayer();
      }
      return;
    }

    // Movement
    const direction = new THREE.Vector3();
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    forward.y = 0;
    forward.normalize();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    right.y = 0;
    right.normalize();

    if (keysDown["KeyW"]) direction.add(forward);
    if (keysDown["KeyS"]) direction.sub(forward);
    if (keysDown["KeyA"]) direction.sub(right);
    if (keysDown["KeyD"]) direction.add(right);

    if (direction.length() > 0) {
      direction.normalize();

      let speed = config.moveSpeed;
      if (player.sliding) {
        speed = config.slideSpeed;
        player.slideTimer -= delta;
        if (player.slideTimer <= 0) {
          player.sliding = false;
          camera.position.y = 2;
        }
      }

      player.velocity.x = direction.x * speed;
      player.velocity.z = direction.z * speed;
    } else {
      player.velocity.x *= 0.85;
      player.velocity.z *= 0.85;
    }

    // Jump
    if (keysDown["Space"] && player.onGround && !player.sliding) {
      player.velocity.y = config.jumpForce;
      player.onGround = false;
    }

    // Slide
    if ((keysDown["ShiftLeft"] || keysDown["KeyC"]) && player.onGround && !player.sliding && player.slideCooldownTimer <= 0) {
      player.sliding = true;
      player.slideTimer = config.slideDuration;
      player.slideCooldownTimer = config.slideCooldown;
      camera.position.y = 1;
    }

    player.slideCooldownTimer -= delta;

    // Gravity
    if (!player.onGround) {
      player.velocity.y -= config.gravity * delta;
    }

    // Apply velocity
    camera.position.x += player.velocity.x * delta;
    camera.position.y += player.velocity.y * delta;
    camera.position.z += player.velocity.z * delta;

    // Ground collision
    if (camera.position.y <= 2) {
      camera.position.y = 2;
      player.velocity.y = 0;
      player.onGround = true;
    }

    // Boundary collision
    camera.position.x = Math.max(-78, Math.min(78, camera.position.x));
    camera.position.z = Math.max(-78, Math.min(78, camera.position.z));

    // Shooting
    if (isMouseDown) {
      shoot();
    }
  }

  function respawnPlayer() {
    player.alive = true;
    player.health = player.maxHealth;
    camera.position.set(
      (Math.random() - 0.5) * 60,
      2,
      (Math.random() - 0.5) * 60
    );
    updateHUD();
  }

  function updateBots(delta) {
    bots.forEach(bot => {
      if (!bot.alive) return;

      // Simple AI
      bot.moveTimer -= delta;
      if (bot.moveTimer <= 0) {
        bot.moveTimer = 1 + Math.random() * 2;
        // Random direction change
        bot.moveDirection.set(
          Math.random() - 0.5,
          0,
          Math.random() - 0.5
        ).normalize();

        // Sometimes jump
        if (bot.onGround && Math.random() < 0.3) {
          bot.velocity.y = 5 + Math.random() * 3;
          bot.onGround = false;
        }
      }

      // Move towards player if close
      const distToPlayer = bot.group.position.distanceTo(camera.position);
      if (distToPlayer < 40 && player.alive) {
        const dir = new THREE.Vector3().subVectors(camera.position, bot.group.position).normalize();
        dir.y = 0;
        bot.moveDirection.lerp(dir, 0.05);
      }

      // Apply movement
      bot.group.position.x += bot.moveDirection.x * 5 * delta;
      bot.group.position.z += bot.moveDirection.z * 5 * delta;

      // Gravity
      if (!bot.onGround) {
        bot.velocity.y -= config.gravity * delta;
      }
      bot.group.position.y += bot.velocity.y * delta;

      if (bot.group.position.y <= 0) {
        bot.group.position.y = 0;
        bot.velocity.y = 0;
        bot.onGround = true;
      }

      // Boundary
      bot.group.position.x = Math.max(-76, Math.min(76, bot.group.position.x));
      bot.group.position.z = Math.max(-76, Math.min(76, bot.group.position.z));

      // Bot shooting
      if (distToPlayer < 50 && player.alive && Math.random() < 0.02) {
        bot.lastShootTime = Date.now();
        if (player.alive) {
          player.health -= bot.damage * 0.3;
          if (player.health <= 0) {
            player.alive = false;
            player.deaths++;
            player.respawnTimer = config.respawnDelay;
            player.kills = Math.max(0, player.kills - 1);

            const playerEntry = leaderboard.find(e => !e.isBot);
            if (playerEntry) {
              playerEntry.kills = player.kills;
              playerEntry.deaths = player.deaths;
            }

            const botEntry = leaderboard.find(e => e.name === bot.name);
            if (botEntry) botEntry.kills++;

            addKillFeed(bot.name, nickname);
            updateHUD();
            updateLeaderboard();
          } else {
            // Damage effect
            const overlay = document.getElementById("damage-overlay");
            overlay.style.opacity = 0.5;
            setTimeout(() => { overlay.style.opacity = 0; }, 200);
            updateHUD();
          }
        }
      }

      // Bot vs Bot kills (simple)
      if