const game = document.getElementById("game");
const canvas = document.createElement("canvas");
game.appendChild(canvas);
const ctx = canvas.getContext("2d");

const ui = {
  overlay: document.getElementById("overlay"),
  title: document.getElementById("overlay-title"),
  text: document.getElementById("overlay-text"),
  start: document.getElementById("start-button"),
  quit: document.getElementById("quit-button"),
  health: document.getElementById("health-text"),
  healthFill: document.getElementById("health-fill"),
  ammo: document.getElementById("ammo-text"),
  score: document.getElementById("score-text"),
  weapon: document.getElementById("weapon-text"),
  camera: document.getElementById("camera-text"),
  notice: document.getElementById("notice")
};

let running = false;
let paused = false;
let last = 0;
let score = 0;
let health = 100;
let ammo = 12;
let reserve = 48;
let weapon = 1;
let angle = 0;
let cameraMode = 1;
let reloadTime = 0;
let meleeCooldown = 0;
let noticeTime = 0;
const keys = new Set();
const player = { x: 0, z: 0 };
const enemies = [];
const bullets = [];

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  canvas.style.width = innerWidth + "px";
  canvas.style.height = innerHeight + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function spawnEnemy() {
  const side = Math.random() * Math.PI * 2;
  const distance = 20 + Math.random() * 18;
  enemies.push({
    x: player.x + Math.cos(side) * distance,
    z: player.z + Math.sin(side) * distance,
    health: 3,
    hit: 0
  });
}

function reset() {
  score = 0;
  health = 100;
  ammo = 12;
  reserve = 48;
  weapon = 1;
  player.x = 0;
  player.z = 0;
  enemies.length = 0;
  bullets.length = 0;
  for (let i = 0; i < 5; i++) spawnEnemy();
  updateHud();
}

function updateHud() {
  ui.health.textContent = "ZDROWIE " + Math.max(0, Math.ceil(health));
  ui.healthFill.style.width = Math.max(0, health) + "%";
  ui.ammo.textContent = "AMUNICJA " + ammo + " / " + reserve;
  ui.score.textContent = "POKONANI " + score;
  ui.weapon.textContent = weapon + " — " + (weapon === 1 ? "PISTOLET" : "STRZELBA");
  ui.camera.textContent = "Q — " + (cameraMode === 1 ? "3. OS." : "1. OS.");
}

function showNotice(text, duration = 1000) {
  ui.notice.textContent = text;
  ui.notice.classList.add("visible");
  noticeTime = duration;
}

function reload() {
  if (reloadTime || ammo >= (weapon === 1 ? 12 : 6) || reserve <= 0) return;
  reloadTime = weapon === 1 ? 900 : 1200;
  showNotice("PRZEŁADOWANIE");
}

function switchWeapon() {
  weapon = weapon === 1 ? 2 : 1;
  ammo = weapon === 1 ? 12 : 6;
  updateHud();
  showNotice(weapon === 1 ? "PISTOLET" : "STRZELBA");
}

function attack() {
  if (!running || paused) return;
  if (reloadTime) return;

  if (weapon === 1) {
    if (ammo <= 0) {
      reload();
      return;
    }
    ammo--;
  } else {
    if (ammo <= 0) {
      reload();
      return;
    }
    ammo -= 2;
  }

  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  const pelletCount = weapon === 1 ? 1 : 5;
  for (let i = 0; i < pelletCount; i++) {
    const spread = weapon === 1 ? 0 : (i - 2) * 0.025;
    const shotAngle = angle + spread;
    bullets.push({
      x: player.x + Math.cos(shotAngle) * 0.5,
      z: player.z + Math.sin(shotAngle) * 0.5,
      dx: Math.cos(shotAngle),
      dz: Math.sin(shotAngle),
      life: weapon === 1 ? 40 : 24
    });
  }
  updateHud();
}

function melee() {
  if (!running || paused || meleeCooldown) return;
  meleeCooldown = 450;
  let hit = false;
  for (const enemy of enemies) {
    const dx = enemy.x - player.x;
    const dz = enemy.z - player.z;
    const distance = Math.hypot(dx, dz);
    const toward = Math.cos(angle) * dx + Math.sin(angle) * dz;
    if (distance < 2.2 && toward > 0) {
      enemy.health -= 2;
      enemy.hit = 150;
      hit = true;
    }
  }
  showNotice(hit ? "TRAFIENIE" : "CIOS");
}

function distanceToEnemy(enemy) {
  return Math.hypot(enemy.x - player.x, enemy.z - player.z);
}

function update(dt) {
  if (reloadTime > 0) {
    reloadTime -= dt;
    if (reloadTime <= 0) {
      reloadTime = 0;
      const capacity = weapon === 1 ? 12 : 6;
      const needed = capacity - ammo;
      const loaded = Math.min(needed, reserve);
      ammo += loaded;
      reserve -= loaded;
      updateHud();
    }
  }
  if (meleeCooldown > 0) meleeCooldown -= dt;
  if (noticeTime > 0) {
    noticeTime -= dt;
    if (noticeTime <= 0) ui.notice.classList.remove("visible");
  }

  const speed = dt * 0.006;
  let forward = 0;
  let side = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) forward += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) forward -= 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) side -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) side += 1;
  player.x += (Math.cos(angle) * forward + Math.cos(angle + Math.PI / 2) * side) * speed;
  player.z += (Math.sin(angle) * forward + Math.sin(angle + Math.PI / 2) * side) * speed;
  player.x = Math.max(-28, Math.min(28, player.x));
  player.z = Math.max(-28, Math.min(28, player.z));

  for (let i = bullets.length - 1; i >= 0; i--) {
    const bullet = bullets[i];
    bullet.x += bullet.dx * dt * 0.012;
    bullet.z += bullet.dz * dt * 0.012;
    bullet.life -= dt / 16;
    for (const enemy of enemies) {
      if (Math.hypot(enemy.x - bullet.x, enemy.z - bullet.z) < 0.8) {
        enemy.health -= 1;
        enemy.hit = 150;
        bullet.life = 0;
      }
    }
    if (bullet.life <= 0) bullets.splice(i, 1);
  }

  for (let i = enemies.length - 1; i >= 0; i--) {
    const enemy = enemies[i];
    if (enemy.hit > 0) enemy.hit -= dt;
    if (enemy.health <= 0) {
      enemies.splice(i, 1);
      score++;
      updateHud();
      setTimeout(() => {
        if (running) spawnEnemy();
      }, 700);
      continue;
    }

    const distance = distanceToEnemy(enemy);
    if (distance > 1.4) {
      const dx = player.x - enemy.x;
      const dz = player.z - enemy.z;
      const length = Math.hypot(dx, dz) || 1;
      enemy.x += (dx / length) * dt * 0.0017;
      enemy.z += (dz / length) * dt * 0.0017;
    } else {
      health -= dt * 0.007;
      updateHud();
    }
  }

  if (health <= 0) endGame(false);
  if (score >= 20) endGame(true);
}

function projectWorld(x, z) {
  const dx = x - player.x;
  const dz = z - player.z;
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);
  const rx = dx * cos - dz * sin;
  const rz = dx * sin + dz * cos;
  if (cameraMode === 2) return { x: innerWidth / 2 + rx * 15, y: innerHeight * 0.58 - rz * 2, depth: rz };
  return { x: innerWidth / 2 + rx * 22, y: innerHeight * 0.58 - rz * 5, depth: rz };
}

function draw() {
  const w = innerWidth;
  const h = innerHeight;
  const horizon = h * 0.48;
  ctx.fillStyle = "#151a24";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#8fa0a8";
  ctx.fillRect(0, horizon, w, h - horizon);

  ctx.strokeStyle = "#687782";
  ctx.lineWidth = 1;
  for (let i = -12; i <= 12; i++) {
    const x1 = w / 2 + i * 80;
    ctx.beginPath();
    ctx.moveTo(w / 2 + i * 5, horizon);
    ctx.lineTo(x1, h);
    ctx.stroke();
  }
  for (let i = 0; i < 14; i++) {
    const y = horizon + ((i * i) / 196) * (h - horizon);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const objects = enemies.map(enemy => ({ kind: "enemy", ref: enemy, depth: Math.hypot(enemy.x - player.x, enemy.z - player.z) }))
    .sort((a, b) => b.depth - a.depth);

  for (const item of objects) {
    const enemy = item.ref;
    const p = projectWorld(enemy.x, enemy.z);
    const size = Math.max(18, Math.min(100, 900 / Math.max(1, item.depth)));
    ctx.fillStyle = enemy.hit > 0 ? "#ffe2a5" : "#a83a46";
    ctx.fillRect(p.x - size * 0.34, p.y - size * 0.9, size * 0.68, size * 1.1);
    ctx.fillStyle = "#d3b899";
    ctx.beginPath();
    ctx.arc(p.x, p.y - size * 1.1, size * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1e1d25";
    ctx.fillRect(p.x - size * 0.42, p.y - size * 1.2, size * 0.84, size * 0.18);
  }

  ctx.fillStyle = "#ffbf62";
  for (const bullet of bullets) {
    const p = projectWorld(bullet.x, bullet.z);
    ctx.beginPath();
    ctx.arc(p.x, p.y - 20, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  if (cameraMode === 2) {
    ctx.fillStyle = "#272c34";
    ctx.fillRect(w * 0.48, h * 0.72, w * 0.04, h * 0.16);
  } else {
    ctx.fillStyle = "#272c34";
    ctx.fillRect(w / 2 - 28, h - 70, 56, 70);
  }
}

function loop(time) {
  const dt = Math.min(40, time - last || 16);
  last = time;
  if (running && !paused) update(dt);
  draw();
  requestAnimationFrame(loop);
}

function endGame(won) {
  running = false;
  ui.title.textContent = won ? "ARENA OPRÓŻNIONA" : "KONIEC GRY";
  ui.text.textContent = won ? "Pokonałeś 20 przeciwników." : "Przeciwnicy pokonali Cię.";
  ui.start.textContent = "ZAGRAJ PONOWNIE";
  ui.overlay.classList.remove("hidden");
}

ui.start.addEventListener("click", () => {
  reset();
  running = true;
  paused = false;
  ui.overlay.classList.add("hidden");
});

ui.quit.addEventListener("click", () => {
  running = false;
  paused = false;
  ui.overlay.classList.remove("hidden");
  ui.title.textContent = "GEPEK FIGHT 3D";
  ui.text.textContent = "Gra została zamknięta.";
  ui.start.textContent = "ROZPOCZNIJ";
});

window.addEventListener("keydown", event => {
  keys.add(event.code);
  if (event.code === "Digit1") {
    weapon = 1;
    ammo = 12;
    updateHud();
  } else if (event.code === "Digit2") {
    weapon = 2;
    ammo = 6;
    updateHud();
  } else if (event.code === "KeyR") reload();
  else if (event.code === "KeyF") melee();
  else if (event.code === "KeyQ") {
    cameraMode = cameraMode === 1 ? 2 : 1;
    updateHud();
  } else if (event.code === "Escape" && running) {
    paused = !paused;
    if (paused) {
      ui.title.textContent = "PAUZA";
      ui.text.textContent = "Gra została wstrzymana.";
      ui.start.textContent = "WRÓĆ DO GRY";
      ui.overlay.classList.remove("hidden");
    } else {
      ui.overlay.classList.add("hidden");
    }
  }
});
window.addEventListener("keyup", event => keys.delete(event.code));
window.addEventListener("resize", resize);

canvas.addEventListener("pointerdown", event => {
  if (event.pointerType !== "mouse") return;
  canvas.setPointerCapture(event.pointerId);
  attack();
});
canvas.addEventListener("mousemove", event => {
  if (!running) return;
  angle += event.movementX * 0.002;
});

document.querySelectorAll("[data-key]").forEach(button => {
  const code = button.dataset.key;
  button.addEventListener("pointerdown", event => {
    event.preventDefault();
    keys.add(code);
  });
  button.addEventListener("pointerup", event => {
    event.preventDefault();
    keys.delete(code);
  });
  button.addEventListener("pointercancel", () => keys.delete(code));
  button.addEventListener("pointerleave", () => keys.delete(code));
});

document.querySelectorAll("[data-action]").forEach(button => {
  button.addEventListener("pointerdown", event => {
    event.preventDefault();
    const action = button.dataset.action;
    if (action === "attack") attack();
    if (action === "weapon") switchWeapon();
    if (action === "reload") reload();
    if (action === "camera") {
      cameraMode = cameraMode === 1 ? 2 : 1;
      updateHud();
    }
  });
});

let touchLook = null;
canvas.addEventListener("touchstart", event => {
  if (event.touches.length === 1) {
    touchLook = event.touches[0].clientX;
  }
}, { passive: true });
canvas.addEventListener("touchmove", event => {
  if (touchLook !== null && event.touches.length === 1) {
    const x = event.touches[0].clientX;
    angle += (x - touchLook) * 0.005;
    touchLook = x;
  }
}, { passive: true });
canvas.addEventListener("touchend", () => { touchLook = null; });

resize();
updateHud();
requestAnimationFrame(loop);
