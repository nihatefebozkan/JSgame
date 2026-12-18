const canvas = document.getElementById('gamecanvas');
const ctx = canvas.getContext('2d');
const startscreen = document.getElementById('startscreen');
const startbutton = document.getElementById('startbutton');
const upgrademenu = document.getElementById('upgrademenu');
const shootSound = new Audio('sounds/shoot.wav');
const bgAudio = document.getElementById('bgAudio');
const infoScreen = document.getElementById('infoScreen');
const infoafter = document.getElementById('infoafter');
const gameOverScreen = document.getElementById('gameOverScreen');
const restartBtn = document.getElementById('restartBtn');
const menuBtn = document.getElementById('menuBtn');
const screenTransition = document.getElementById('screenTransition');
const countdownOverlay = document.getElementById('countdownOverlay');
const countdownNumber = document.getElementById('countdownNumber');
const volumeSlider = document.getElementById('volumeSlider');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingProgress = document.getElementById('loadingProgress');
const errorOverlay = document.getElementById('errorOverlay');
const errorMessage = document.getElementById('errorMessage');
const retryBtn = document.getElementById('retryBtn');

// HUD elements
const hudScore = document.getElementById('hudScore');
const hudLevel = document.getElementById('hudLevel');
const hudHealth = document.getElementById('hudHealth');
const finalScore = document.getElementById('finalScore');
const finalLevel = document.getElementById('finalLevel');

let oyunabasladimi = false;
let oyundurdumu = false;
let bitissuresi = 0;
let gameOver = false;

let countdownactive = false;
let countdowncalue = 3;
let countdowntimer = 0;

const player_size = 48;
let player_speed = 200;
let bullet_speed = 500;
const spawn_interval = 500;
const max_level = 10;
const enemy_speed_base = 50;
const boss_size_base = 96;
const boss_speed_base = 50;
const boss_health_base = 25;
const boss_shoot_interval = 2000;
const boss_bullet_speed_saf = 300;
const boss_bullet_damage_saf = 2;
const boss_bullet_count_saf = 1;

let spawnTimer = 0;
let score = 0;
let level = 1;
let spawnedEnemiesCount = 0;
let bossdogum = false;
let boss = null;
let bossshootsayac = 0;

let upgradesayaci = 1;
let playeremaxcan = 10;

const bullets = [];
const enemies = [];
const bossmermi = [];

const player = {
  x: canvas.width / 2 - player_size / 2,
  y: canvas.height - player_size - 10,
  width: player_size,
  height: player_size,
  health: playeremaxcan,
  vx: 0,
  vy: 0
};

// --- görseller ---
const playerImg = new Image();
const enemyImg = new Image();
const bossImg = new Image();

// Görsel yükleme state'i
let imagesLoaded = 0;
const totalImages = 3;
let imagesLoadError = false;
let initialLoadPromise = null;

function loadImages() {
  imagesLoaded = 0;
  imagesLoadError = false;
  updateLoadingProgress();
  
  const imageConfigs = [
    { img: playerImg, src: 'karakter.png', name: 'player' },
    { img: enemyImg, src: 'dusmans.png', name: 'enemy' },
    { img: bossImg, src: 'boss.png', name: 'boss' }
  ];
  
  const promises = imageConfigs.map(({ img, src, name }) => {
    return new Promise((resolve, reject) => {
      // Handler'ları ÖNCE tanımla (cached görsellerde onload senkron tetiklenebilir)
      img.onload = () => {
        // Boş/geçersiz görsel kontrolü (0x0 piksel)
        if (img.naturalWidth === 0) {
          imagesLoadError = true;
          errorMessage.textContent = `"${name}" görseli geçersiz (boş dosya). Lütfen sayfayı yenileyin.`;
          reject(new Error(`Invalid image: ${name}`));
          return;
        }
        imagesLoaded++;
        updateLoadingProgress();
        resolve();
      };
      img.onerror = () => {
        imagesLoadError = true;
        errorMessage.textContent = `"${name}" görseli yüklenemedi. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.`;
        reject(new Error(`Failed to load: ${name}`));
      };
      
      // Eğer görsel zaten yüklüyse (cached), onload yukarıda tetiklenmiş olabilir
      // complete kontrolü src atamadan SONRA yapılmalı
      img.src = src;
      
      // src atandıktan sonra cached kontrolü
      if (img.complete && img.naturalWidth !== 0) {
        // onload zaten tetiklenmiş olabilir, ama guarantee için burada da resolve et
        // (onload'da zaten resolve edildiği için bu satıra gelmez, gelirse ikinci resolve harmless)
        imagesLoaded++;
        updateLoadingProgress();
        resolve();
      }
    });
  });
  
  return Promise.all(promises);
}

function updateLoadingProgress() {
  loadingProgress.textContent = `${imagesLoaded} / ${totalImages}`;
}

function retryLoadImages() {
  hideOverlay(errorOverlay);
  initialLoadPromise = loadImages();
}

// --- Screen Transition Helper ---
function playTransition(reverse = false) {
  return new Promise(resolve => {
    screenTransition.classList.toggle('reverse', reverse);
    screenTransition.classList.add('active');
    
    // Wait for transition to complete
    setTimeout(() => {
      resolve();
    }, 300);
  });
}

function endTransition(reverse = false) {
  screenTransition.classList.toggle('reverse', reverse);
  screenTransition.classList.remove('active');
}

// --- Overlay Management ---
function showOverlay(overlay) {
  overlay.classList.add('visible');
}

function hideOverlay(overlay) {
  overlay.classList.remove('visible');
}

function hideAllOverlays() {
  document.querySelectorAll('.overlay').forEach(el => el.classList.remove('visible'));
}

// --- Countdown Overlay ---
function showCountdown(value) {
  countdownNumber.textContent = value;
  countdownOverlay.classList.add('visible');
  
  // Trigger reflow to restart animation
  countdownNumber.style.animation = 'none';
  countdownNumber.offsetHeight; // force reflow
  countdownNumber.style.animation = '';
}

function hideCountdown() {
  countdownOverlay.classList.remove('visible');
}

// --- Pause/Resume Logic ---
function pauseGame() {
  // Only pause if game has started, not already paused, not in countdown, and not game over
  if (!oyunabasladimi || oyundurdumu || countdownactive || gameOver) return;
  oyundurdumu = true;
  bgAudio.pause();
}

function resumeGame() {
  // Only resume if game has started, is paused, not in countdown, and not game over
  if (!oyunabasladimi || !oyundurdumu || countdownactive || gameOver) return;
  oyundurdumu = false;
  bitissuresi = performance.now(); // Reset timestamp to avoid large dt jump
  bgAudio.play().catch(() => {});
}

// --- Visibility & Page Lifecycle Event Listeners ---
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pauseGame();
  } else {
    // Tab became visible - game can be resumed by user interaction
    // We don't auto-resume; user must click or press Space
  }
});

window.addEventListener('pagehide', () => {
  pauseGame();
});

window.addEventListener('pageshow', () => {
  // Page shown (e.g., from bfcache) - game can be resumed by user interaction
  // We don't auto-resume; user must click or press Space
});

// Allow resuming with click on canvas or Space key when game is paused due to visibility
canvas.addEventListener('click', () => {
  if (oyunabasladimi && oyundurdumu && !countdownactive && !gameOver) {
    resumeGame();
  }
});

document.addEventListener('keydown', e => {
  if (e.code === 'Space' && oyunabasladimi && oyundurdumu && !countdownactive && !gameOver) {
    e.preventDefault();
    resumeGame();
  }
});

// --- Info Screen to Start Screen ---
infoafter.addEventListener('click', async () => {
  await playTransition();
  hideOverlay(infoScreen);
  showOverlay(startscreen);
  endTransition();
});

// --- Start Game ---
async function startGame() {
  // Show loading overlay while waiting for images
  showOverlay(loadingOverlay);
  
  try {
    // Görsellerin yüklenmesini bekle
    await initialLoadPromise;
  } catch (e) {
    // loadImages reject etti (hata zaten imagesLoadError'a işlendi)
  }
  
  hideOverlay(loadingOverlay);
  
  if (imagesLoadError) {
    showOverlay(errorOverlay);
    return;
  }
  
  await playTransition();
  hideOverlay(startscreen);
  endTransition(true);
  
  oyunabasladimi = true;
  countdownactive = true;
  oyundurdumu = true;
  countdowncalue = 3;
  countdowntimer = 0;
  bitissuresi = performance.now();
  
  // Reset touch state
  touchState.active = false;
  touchState.isJoystick = false;
  touchState.joystickId = null;
  touchState.shootId = null;
  touchState.startX = 0;
  touchState.startY = 0;
  touchState.currentX = 0;
  touchState.currentY = 0;
  
  bgAudio.loop = true;
  bgAudio.play().catch(() => {}); // Ignore autoplay errors
  
  // Show countdown
  const countdownInterval = setInterval(() => {
    if (!countdownactive) {
      clearInterval(countdownInterval);
      return;
    }
    showCountdown(countdowncalue);
    countdowncalue--;
    if (countdowncalue < 0) {
      clearInterval(countdownInterval);
      countdownactive = false;
      oyundurdumu = false;
      hideCountdown();
      requestAnimationFrame(oyundongusu);
    }
  }, 1000);
}

// --- Volume Control & Initial Load ---
// Script is at end of body, so DOM is ready. No need for DOMContentLoaded.
bgAudio.volume = volumeSlider.value;

document.body.addEventListener('click', () => {
  if (bgAudio.paused) bgAudio.play().catch(() => {});
  // shootSound için de autoplay kilidini aç
  shootSound.play().catch(() => {});
}, { once: true });

volumeSlider.addEventListener('input', () => {
  bgAudio.volume = volumeSlider.value;
});

// Görselleri yüklemeye başla
initialLoadPromise = loadImages();

// Show initial info screen
showOverlay(infoScreen);

// --- Upgrade Menu Buttons ---
upgrademenu.querySelectorAll('button[data-upg]').forEach(btn => {
  btn.addEventListener('click', async () => {
    yukseltmeuygula(btn.dataset.upg);
    await playTransition();
    hideOverlay(upgrademenu);
    endTransition(true);
    
    level++;
    spawnedEnemiesCount = 0;
    bossdogum = false;
    boss = null;
    bossshootsayac = 0;
    countdownactive = true;
    oyundurdumu = true;
    countdowncalue = 3;
    countdowntimer = 0;
    bitissuresi = performance.now();
    
    // Show countdown for next level
    const countdownInterval = setInterval(() => {
      if (!countdownactive) {
        clearInterval(countdownInterval);
        return;
      }
      showCountdown(countdowncalue);
      countdowncalue--;
      if (countdowncalue < 0) {
        clearInterval(countdownInterval);
        countdownactive = false;
        oyundurdumu = false;
        hideCountdown();
        requestAnimationFrame(oyundongusu);
      }
    }, 1000);
  });
});

// --- Game Over Buttons ---
restartBtn.addEventListener('click', async () => {
  await playTransition();
  hideOverlay(gameOverScreen);
  endTransition(true);
  restartGame();
});

menuBtn.addEventListener('click', async () => {
  await playTransition();
  hideOverlay(gameOverScreen);
  showOverlay(infoScreen);
  endTransition();
  resetGameState();
});

// Retry button for image load error
retryBtn.addEventListener('click', retryLoadImages);

// --- Touch State ---
const touchState = {
  active: false,
  startX: 0,
  startY: 0,
  currentX: 0,
  currentY: 0,
  isJoystick: false,
  joystickId: null,
  shootId: null
};

// Joystick configuration
const JOYSTICK_RADIUS = 80; // Max drag distance for joystick
const JOYSTICK_DEADZONE = 15; // Minimum drag to start movement

// --- Input Listeners ---
canvas.addEventListener('click', e => {
  if (!oyunabasladimi || oyundurdumu || countdownactive) return;
  const rect = canvas.getBoundingClientRect();
  // Scale click coordinates from CSS pixels to canvas internal pixels (800x600)
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const clickX = (e.clientX - rect.left) * scaleX;
  const clickY = (e.clientY - rect.top) * scaleY;
  const startX = player.x + player.width / 2;
  const startY = player.y + player.height / 2;
  const dx = clickX - startX;
  const dy = clickY - startY;
  const len = Math.hypot(dx, dy) || 1;
  player.vx = dx / len * bullet_speed;
  player.vy = dy / len * bullet_speed;
  shootSound.currentTime = 0;
  shootSound.play().catch(() => {});
  for (let i = 0; i < upgradesayaci; i++) {
    const angle = Math.atan2(dy, dx) + (i - (upgradesayaci - 1) / 2) * 0.2;
    bullets.push({
      x: startX - 5,
      y: startY - 5,
      width: 10,
      height: 10,
      vx: Math.cos(angle) * bullet_speed,
      vy: Math.sin(angle) * bullet_speed,
      life: 3
    });
  }
});

// Touch event handlers for mobile support
canvas.addEventListener('touchstart', e => {
  if (!oyunabasladimi || oyundurdumu || countdownactive) return;
  e.preventDefault(); // Prevent scrolling/zooming
  
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  
  for (let i = 0; i < e.changedTouches.length; i++) {
    const touch = e.changedTouches[i];
    const touchX = (touch.clientX - rect.left) * scaleX;
    const touchY = (touch.clientY - rect.top) * scaleY;
    
    // Determine if this is a joystick touch (left side) or shoot touch (right side)
    const canvasCenterX = canvas.width / 2;
    
    if (touchX < canvasCenterX) {
      // Left side - joystick movement
      if (!touchState.isJoystick) {
        touchState.active = true;
        touchState.isJoystick = true;
        touchState.joystickId = touch.identifier;
        touchState.startX = touchX;
        touchState.startY = touchY;
        touchState.currentX = touchX;
        touchState.currentY = touchY;
      }
    } else {
      // Right side - shoot
      if (!touchState.shootId) {
        touchState.shootId = touch.identifier;
        handleShoot(touchX, touchY);
      }
    }
  }
}, { passive: false });

// Also allow resuming paused game with touch on canvas
canvas.addEventListener('touchstart', e => {
  if (oyunabasladimi && oyundurdumu && !countdownactive && !gameOver) {
    resumeGame();
  }
}, { passive: true });

canvas.addEventListener('touchmove', e => {
  if (!oyunabasladimi || oyundurdumu || countdownactive) return;
  e.preventDefault(); // Prevent scrolling
  
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  
  for (let i = 0; i < e.changedTouches.length; i++) {
    const touch = e.changedTouches[i];
    const touchX = (touch.clientX - rect.left) * scaleX;
    const touchY = (touch.clientY - rect.top) * scaleY;
    
    if (touch.identifier === touchState.joystickId && touchState.isJoystick) {
      touchState.currentX = touchX;
      touchState.currentY = touchY;
    }
  }
}, { passive: false });

canvas.addEventListener('touchend', e => {
  if (!oyunabasladimi || oyundurdumu || countdownactive) return;
  e.preventDefault();
  
  for (let i = 0; i < e.changedTouches.length; i++) {
    const touch = e.changedTouches[i];
    
    if (touch.identifier === touchState.joystickId) {
      // Joystick released
      touchState.active = false;
      touchState.isJoystick = false;
      touchState.joystickId = null;
      touchState.startX = 0;
      touchState.startY = 0;
      touchState.currentX = 0;
      touchState.currentY = 0;
    }
    
    if (touch.identifier === touchState.shootId) {
      // Shoot touch released
      touchState.shootId = null;
    }
  }
}, { passive: false });

canvas.addEventListener('touchcancel', e => {
  // Handle touch cancellation (e.g., system interrupt)
  for (let i = 0; i < e.changedTouches.length; i++) {
    const touch = e.changedTouches[i];
    
    if (touch.identifier === touchState.joystickId) {
      touchState.active = false;
      touchState.isJoystick = false;
      touchState.joystickId = null;
    }
    
    if (touch.identifier === touchState.shootId) {
      touchState.shootId = null;
    }
  }
}, { passive: false });

// Handle shooting from touch coordinates
function handleShoot(touchX, touchY) {
  const startX = player.x + player.width / 2;
  const startY = player.y + player.height / 2;
  const dx = touchX - startX;
  const dy = touchY - startY;
  const len = Math.hypot(dx, dy) || 1;
  player.vx = dx / len * bullet_speed;
  player.vy = dy / len * bullet_speed;
  shootSound.currentTime = 0;
  shootSound.play().catch(() => {});
  for (let i = 0; i < upgradesayaci; i++) {
    const angle = Math.atan2(dy, dx) + (i - (upgradesayaci - 1) / 2) * 0.2;
    bullets.push({
      x: startX - 5,
      y: startY - 5,
      width: 10,
      height: 10,
      vx: Math.cos(angle) * bullet_speed,
      vy: Math.sin(angle) * bullet_speed,
      life: 3
    });
  }
}

const keys = {};
document.addEventListener('keydown', e => keys[e.code] = true);
document.addEventListener('keyup', e => keys[e.code] = false);

document.addEventListener('keydown', e => {
  if (e.code === 'KeyR' && gameOver) {
    restartBtn.click();
  }
});

// --- Game Loop ---
function oyundongusu(ts) {
  if (oyundurdumu || !oyunabasladimi) return;
  const dt = ts - bitissuresi;
  bitissuresi = ts;
  update(dt);
  draw();
  requestAnimationFrame(oyundongusu);
}

// --- Update ---
function update(dt) {
  const delta = dt / 1000;

  if (countdownactive) {
    countdowntimer += dt;
    if (countdowntimer >= 1000) {
      countdowntimer -= 1000;
      countdowncalue--;
      if (countdowncalue <= 0) {
        countdownactive = false;
        oyundurdumu = false;
        hideCountdown();
      }
    }
    return;
  }

  if (oyundurdumu) return;

  const enemyspeed = level * enemy_speed_base;
  const bossspeed = boss_speed_base + level * 2;
  const bossbuyukluk = boss_size_base + level * 2;
  const bosscan = boss_health_base * level;
  const bossbulletspeed = boss_bullet_speed_saf + level * 100;
  const bossbulletdamage = boss_bullet_damage_saf + Math.floor(level / 2);
  const bossbulletcount = boss_bullet_count_saf + Math.floor(level / 3);

  if (keys['ArrowLeft'] || keys['KeyA']) player.x -= player_speed * delta;
  if (keys['ArrowRight'] || keys['KeyD']) player.x += player_speed * delta;
  if (keys['ArrowUp'] || keys['KeyW']) player.y -= player_speed * delta;
  if (keys['ArrowDown'] || keys['KeyS']) player.y += player_speed * delta;

  // Touch joystick movement (left side of screen)
  if (touchState.active && touchState.isJoystick) {
    const dx = touchState.currentX - touchState.startX;
    const dy = touchState.currentY - touchState.startY;
    const distance = Math.hypot(dx, dy);
    
    if (distance > JOYSTICK_DEADZONE) {
      // Normalize and clamp to joystick radius
      const clampedDistance = Math.min(distance, JOYSTICK_RADIUS);
      const normalizedX = dx / distance;
      const normalizedY = dy / distance;
      
      // Apply movement based on joystick displacement
      player.x += normalizedX * player_speed * delta * (clampedDistance / JOYSTICK_RADIUS);
      player.y += normalizedY * player_speed * delta * (clampedDistance / JOYSTICK_RADIUS);
    }
  }

  player.x = Math.max(0, Math.min(canvas.width - player.width, player.x));
  player.y = Math.max(0, Math.min(canvas.height - player.height, player.y));

  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx * delta;
    b.y += b.vy * delta;
    b.life -= delta;
    if (b.life <= 0 || b.x + b.width < 0 || b.x > canvas.width || b.y + b.height < 0 || b.y > canvas.height) {
      bullets.splice(i, 1);
    }
  }

  if (spawnedEnemiesCount < level * 10) {
    spawnTimer += dt;
    if (spawnTimer > spawn_interval) {
      spawnTimer = 0;
      enemies.push(spawnenemy());
      spawnedEnemiesCount++;
    }
  } else if (enemies.length === 0) {
    if (level >= 3 && !bossdogum) {
      boss = spawnboss(boss_size_base + level * 2, boss_health_base * level);
      bossdogum = true;
    } else if (level < 3) {
      winLevel();
    }
  }

  dusmanhareketi(delta, enemyspeed);

  if (boss) {
    bosshareketi(delta, bossspeed);
    bossshootsayac += dt;
    if (bossshootsayac >= boss_shoot_interval) {
      bossshootsayac -= boss_shoot_interval;
      const bx = boss.x + boss.width / 2;
      const by = boss.y + boss.height / 2;
      const tx = player.x + player.width / 2;
      const ty = player.y + player.height / 2;
      const baseAngle = Math.atan2(ty - by, tx - bx);
      const spreadAngle = 0.4;
      for (let i = 0; i < bossbulletcount; i++) {
        const angle = baseAngle + spreadAngle * (i / (bossbulletcount - 1) - 0.5);
        bossmermi.push(bossmermiolustur(bx, by, angle, bossbulletspeed, bossbulletdamage));
      }
    }
  }

  for (let i = bossmermi.length - 1; i >= 0; i--) {
    const b = bossmermi[i];
    b.x += b.vx * delta;
    b.y += b.vy * delta;
    if (
      b.x < player.x + player.width &&
      player.x < b.x + b.width &&
      b.y < player.y + player.height &&
      player.y < b.y + b.height
    ) {
      player.health -= b.damage;
      bossmermi.splice(i, 1);
      updateHUD();
      continue;
    }
    if (
      b.x + b.width < 0 ||
      b.x > canvas.width ||
      b.y + b.height < 0 ||
      b.y > canvas.height
    ) {
      bossmermi.splice(i, 1);
    }
  }

  checkBulletEnemyCollisions();
  checkBulletBossCollision();
  checkEnemyPlayerCollision();
  if (player.health <= 0) endGame();
}

// --- Draw (Canvas Only) ---
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(playerImg, player.x, player.y, player.width, player.height);
  ctx.fillStyle = '#ffd700';
  bullets.forEach(b => ctx.fillRect(b.x, b.y, b.width, b.height));
  enemies.forEach(e => ctx.drawImage(enemyImg, e.x, e.y, e.width, e.height));
  if (boss) {
    ctx.drawImage(bossImg, boss.x, boss.y, boss.width, boss.height);
    ctx.fillStyle = '#e53e3e';
    ctx.fillRect(boss.x, boss.y - 10, boss.width * (boss.health / (boss_health_base * level)), 5);
  }
  ctx.fillStyle = '#bb86fc';
  bossmermi.forEach(b => ctx.fillRect(b.x, b.y, b.width, b.height));
  
  // Draw touch joystick visual feedback (mobile only)
  drawTouchJoystick();
  
  // Countdown is now handled by DOM overlay, not canvas
}

// Draw virtual joystick for touch movement
function drawTouchJoystick() {
  // Only draw on touch devices when joystick is active
  if (!touchState.active || !touchState.isJoystick) return;
  
  const baseX = touchState.startX;
  const baseY = touchState.startY;
  const stickX = touchState.currentX;
  const stickY = touchState.currentY;
  const dx = stickX - baseX;
  const dy = stickY - baseY;
  const distance = Math.hypot(dx, dy);
  
  // Draw joystick base (outer circle)
  ctx.save();
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = '#00d9ff';
  ctx.beginPath();
  ctx.arc(baseX, baseY, JOYSTICK_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#00d9ff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  
  // Draw joystick stick (inner circle) - clamped to radius
  const clampedDistance = Math.min(distance, JOYSTICK_RADIUS);
  const angle = Math.atan2(dy, dx) || 0;
  const drawStickX = baseX + Math.cos(angle) * clampedDistance;
  const drawStickY = baseY + Math.sin(angle) * clampedDistance;
  
  ctx.save();
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = '#00d9ff';
  ctx.beginPath();
  ctx.arc(drawStickX, drawStickY, JOYSTICK_RADIUS * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  
  // Draw direction indicator line
  if (distance > JOYSTICK_DEADZONE) {
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.strokeStyle = '#00d9ff';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 5]);
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(drawStickX, drawStickY);
    ctx.stroke();
    ctx.restore();
  }
}

// --- HUD Update ---
function updateHUD() {
  hudScore.textContent = score;
  hudLevel.textContent = level;
  hudHealth.textContent = player.health;
}

// --- Collision & Game Logic ---
function checkBulletEnemyCollisions() {
  for (let i = enemies.length - 1; i >= 0; i--) {
    for (let j = bullets.length - 1; j >= 0; j--) {
      if (collides(bullets[j], enemies[i])) {
        enemies.splice(i, 1);
        bullets.splice(j, 1);
        score += 10;
        updateHUD();
        break;
      }
    }
  }
}

function spawnenemy() {
  const side = Math.floor(Math.random() * 4);
  let x, y;
  switch (side) {
    case 0: x = Math.random() * (canvas.width - player_size); y = -player_size; break;
    case 1: x = canvas.width; y = Math.random() * (canvas.height - player_size); break;
    case 2: x = Math.random() * (canvas.width - player_size); y = canvas.height; break;
    case 3: x = -player_size; y = Math.random() * (canvas.height - player_size); break;
  }
  return { x, y, width: player_size, height: player_size };
}

function spawnboss(size, health) {
  const side = Math.floor(Math.random() * 4);
  let x, y;
  switch (side) {
    case 0: x = Math.random() * (canvas.width - size); y = -size; break;
    case 1: x = canvas.width; y = Math.random() * (canvas.height - size); break;
    case 2: x = Math.random() * (canvas.width - size); y = canvas.height; break;
    case 3: x = -size; y = Math.random() * (canvas.height - size); break;
  }
  return { x, y, width: size, height: size, health };
}

function dusmanhareketi(delta, speed) {
  const cx = player.x + player.width / 2;
  const cy = player.y + player.height / 2;
  enemies.forEach(e => {
    const dx = cx - (e.x + e.width / 2);
    const dy = cy - (e.y + e.height / 2);
    const L = Math.hypot(dx, dy) || 1;
    e.x += dx / L * speed * delta;
    e.y += dy / L * speed * delta;
  });
}

function bosshareketi(delta, speed) {
  const cx = player.x + player.width / 2;
  const cy = player.y + player.height / 2;
  const dx = cx - (boss.x + boss.width / 2);
  const dy = cy - (boss.y + boss.height / 2);
  const L = Math.hypot(dx, dy) || 1;
  boss.x += dx / L * speed * delta;
  boss.y += dy / L * speed * delta;
}

function bossmermiolustur(x, y, angle, speed, damage) {
  return {
    x: x - 5,
    y: y - 5,
    width: 10,
    height: 10,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    damage,
    life: 3
  };
}

function checkBulletBossCollision() {
  if (!boss) return;
  for (let i = bullets.length - 1; i >= 0; i--) {
    if (collides(bullets[i], boss)) {
      bullets.splice(i, 1);
      boss.health--;
      if (boss.health <= 0) winLevel();
      break;
    }
  }
}

function checkEnemyPlayerCollision() {
  for (let i = enemies.length - 1; i >= 0; i--) {
    if (collides(player, enemies[i])) {
      enemies.splice(i, 1);
      player.health--;
      updateHUD();
    }
  }
}

function collides(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function endGame() {
  oyunabasladimi = false;
  gameOver = true;
  finalScore.textContent = score;
  finalLevel.textContent = level;
  showOverlay(gameOverScreen);
}

function restartGame() {
  resetGameState();
  oyunabasladimi = true;
  countdownactive = true;
  oyundurdumu = true;
  countdowncalue = 3;
  countdowntimer = 0;
  bitissuresi = performance.now();
  bgAudio.currentTime = 0;
  bgAudio.play().catch(() => {});
  
  const countdownInterval = setInterval(() => {
    if (!countdownactive) {
      clearInterval(countdownInterval);
      return;
    }
    showCountdown(countdowncalue);
    countdowncalue--;
    if (countdowncalue < 0) {
      clearInterval(countdownInterval);
      countdownactive = false;
      oyundurdumu = false;
      hideCountdown();
      requestAnimationFrame(oyundongusu);
    }
  }, 1000);
}

function resetGameState() {
  gameOver = false;
  score = 0;
  level = 1;
  spawnedEnemiesCount = 0;
  bossdogum = false;
  boss = null;
  bullets.length = 0;
  enemies.length = 0;
  bossmermi.length = 0;
  upgradesayaci = 1;
  player_speed = 200;
  bullet_speed = 500;
  playeremaxcan = 10;
  player.health = playeremaxcan;
  player.x = canvas.width / 2 - player_size / 2;
  player.y = canvas.height - player_size - 10;
  player.vx = 0;
  player.vy = 0;
  spawnTimer = 0;
  bossshootsayac = 0;
  
  // Reset touch state
  touchState.active = false;
  touchState.isJoystick = false;
  touchState.joystickId = null;
  touchState.shootId = null;
  touchState.startX = 0;
  touchState.startY = 0;
  touchState.currentX = 0;
  touchState.currentY = 0;
  
  updateHUD();
  hideAllOverlays();
}

function winLevel() {
  boss = null;
  bossdogum = false;
  oyundurdumu = true;
  upgrademenu.querySelector('h2').textContent = `Seviye ${level} Tamamlandı!`;
  showOverlay(upgrademenu);
}

function yukseltmeuygula(choice) {
  switch (choice) {
    case '1': upgradesayaci++; break;
    case '2': player_speed += 50; break;
    case '3': bullet_speed += 200; break;
    case '4': playeremaxcan++; player.health = playeremaxcan; break;
  }
  updateHUD();
}

// Initialize HUD
updateHUD();