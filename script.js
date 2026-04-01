const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const toolbarElement = document.getElementById('toolbar');
const inventoryGrid = document.getElementById('inventoryGrid');
const inventoryUI = document.getElementById('inventoryUI');
const summonBtn = document.getElementById('summonBtn');
const bossPanel = document.getElementById('boss-panel');
const playerHealthFill = document.getElementById('playerHealthFill');
const bossHealthFill = document.getElementById('bossHealthFill');
const gameOverUI = document.getElementById('gameOverUI');
const respawnBtn = document.getElementById('respawnBtn');

// New UI Elements
const menuBtn = document.getElementById('menuBtn');
const pauseMenuUI = document.getElementById('pauseMenuUI');
const tutorialBtn = document.getElementById('tutorialBtn');
const resumeBtn = document.getElementById('resumeBtn');
const exitBtn = document.getElementById('exitBtn');
const tutorialUI = document.getElementById('tutorialUI');
const closeTutorialBtn = document.getElementById('closeTutorialBtn');

let cw = window.innerWidth;
let ch = window.innerHeight;
canvas.width = cw;
canvas.height = ch;

window.addEventListener('resize', () => {
    cw = window.innerWidth;
    ch = window.innerHeight;
    canvas.width = cw;
    canvas.height = ch;
});

// --- Game Constants and DB ---
const TILE_SIZE = 32;
const MAP_WIDTH = 200;
const MAP_HEIGHT = 100;

const ITEMS = {
    AIR: 0, DIRT: 1, GRASS: 2, STONE: 3, WOOD: 4, LEAVES: 5, SAND: 6, BRICK: 7, GLASS: 8, 
    SWORD: 9, 
    WINGS: 10,
    IRON_ARMOR: 11,
    BOW: 12,
    MAGIC_STAFF: 13
};

const DB = {
    [ITEMS.AIR]: { name: "Air", color: "transparent", isBlock: true, solid: false },
    [ITEMS.DIRT]: { name: "Dirt", color: "#8B4513", isBlock: true, solid: true },
    [ITEMS.GRASS]: { name: "Grass", color: "#228B22", isBlock: true, solid: true },
    [ITEMS.STONE]: { name: "Stone", color: "#808080", isBlock: true, solid: true },
    [ITEMS.WOOD]: { name: "Wood Log", color: "#A0522D", isBlock: true, solid: true },
    [ITEMS.LEAVES]: { name: "Leaves", color: "#006400", isBlock: true, solid: false },
    [ITEMS.SAND]: { name: "Sand", color: "#F4A460", isBlock: true, solid: true },
    [ITEMS.BRICK]: { name: "Brick Block", color: "#B22222", isBlock: true, solid: true },
    [ITEMS.GLASS]: { name: "Glass", color: "rgba(173, 216, 230, 0.5)", isBlock: true, solid: true },
    [ITEMS.SWORD]: { name: "Iron Sword", color: "#C0C0C0", isBlock: false, type: "weapon", dmg: 20 },
    [ITEMS.WINGS]: { name: "Angel Wings", color: "#FFD700", isBlock: false, type: "equip" },
    [ITEMS.IRON_ARMOR]: { name: "Iron Armor", color: "#708090", isBlock: false, type: "equip" },
    [ITEMS.BOW]: { name: "Wooden Bow", color: "#8B4513", isBlock: false, type: "ranged", projColor: "#fff", speed: 10, dmg: 10 },
    [ITEMS.MAGIC_STAFF]: { name: "Magic Staff", color: "#9370DB", isBlock: false, type: "ranged", projColor: "#00FFFF", speed: 7, dmg: 25 }
};

// Physics
const GRAVITY = 0.4;
const FRICTION = 0.8;
const MAX_SPEED = 6;
const JUMP_FORCE = -8;
const REACH = 6 * TILE_SIZE; 

// --- Game State ---
let world = []; 
let camera = { x: 0, y: 0 };
let isInventoryOpen = false;
let isGameOver = false;
let isGamePaused = false;

// Equipment State
let equipped = {
    wings: false,
    armor: false
};
let projectiles = [];

// Full Inventory System
const FULL_INVENTORY = [ITEMS.DIRT, ITEMS.GRASS, ITEMS.STONE, ITEMS.WOOD, ITEMS.LEAVES, ITEMS.SAND, ITEMS.BRICK, ITEMS.GLASS, ITEMS.SWORD, ITEMS.BOW, ITEMS.MAGIC_STAFF, ITEMS.IRON_ARMOR, ITEMS.WINGS];
let hotbar = [ITEMS.SWORD, ITEMS.BOW, ITEMS.MAGIC_STAFF, ITEMS.IRON_ARMOR, ITEMS.WINGS, ITEMS.DIRT, ITEMS.WOOD, ITEMS.STONE, ITEMS.AIR];
let selectedSlot = 0; // 0-8

// Player Entity
const player = {
    x: 100 * TILE_SIZE, y: 0,
    w: TILE_SIZE * 0.7, h: TILE_SIZE * 1.6,
    vx: 0, vy: 0,
    grounded: false,
    hp: 100, maxHp: 100,
    facingRight: true,
    isFlying: false,
    attackCooldown: 0,
    isAttacking: false,
    invincibleTimer: 0
};

// Boss Entity
let boss = null;
class SlimeKing {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.w = 96; // 3 blocks wide
        this.h = 96;
        this.vx = 0;
        this.vy = 0;
        this.hp = 500;
        this.maxHp = 500;
        this.active = true;
        this.jumpTimer = 0;
        this.damage = 25; // Damage to player on touch
        this.invincibleTimer = 0;
    }

    update() {
        if (!this.active) return;
        
        let distToPlayer = player.x - this.x;
        
        if (Math.abs(distToPlayer) < 800) {
            this.vx = Math.sign(distToPlayer) * 2;
            
            this.jumpTimer--;
            if (this.jumpTimer <= 0 && this.vy === 0) {
                this.vy = -12; 
                this.jumpTimer = 60 + Math.random() * 60;
            }
        } else {
             this.vx = 0;
        }

        this.vy += GRAVITY;
        this.x += this.vx;
        
        if(this.x < 0) this.x = 0;
        if(this.x + this.w > MAP_WIDTH * TILE_SIZE) this.x = MAP_WIDTH * TILE_SIZE - this.w;

        let bottomY = this.y + this.h;
        let mapY = Math.floor(bottomY/TILE_SIZE);
        let centerMapX = Math.floor((this.x + this.w/2)/TILE_SIZE);
        
        if (mapY >= 0 && mapY < MAP_HEIGHT) {
            if (getBlock(centerMapX, mapY) !== ITEMS.AIR && getBlock(centerMapX, mapY) !== ITEMS.LEAVES) {
                if (this.vy > 0) {
                    this.y = mapY * TILE_SIZE - this.h;
                    this.vy = 0;
                }
            }
        }
        this.y += this.vy;

        if (this.invincibleTimer <= 0 && intersectRect(player, this)) {
            damagePlayer(this.damage);
        }
        
        if (this.invincibleTimer > 0) this.invincibleTimer--;
    }

    draw() {
        if (!this.active) return;
        ctx.save();
        ctx.translate(this.x, this.y);
        
        if (this.invincibleTimer > 0 && Math.floor(Date.now() / 100) % 2 === 0) {
            ctx.fillStyle = 'rgba(255, 0, 0, 0.8)';
        } else {
            ctx.fillStyle = 'rgba(147, 51, 234, 0.7)';
        }
        
        ctx.fillRect(0, 0, this.w, this.h);
        
        // Eyes
        ctx.fillStyle = '#fff';
        ctx.fillRect(20, 20, 15, 15);
        ctx.fillRect(60, 20, 15, 15);
        // Pupils
        ctx.fillStyle = '#000';
        ctx.fillRect(25, 25, 5, 5);
        ctx.fillRect(65, 25, 5, 5);
        
        // Crown
        ctx.fillStyle = 'gold';
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(20, -20);
        ctx.lineTo(48, 0);
        ctx.lineTo(76, -20);
        ctx.lineTo(86, 0);
        ctx.fill();

        ctx.restore();
    }
}

const keys = {};
const mouse = { x: 0, y: 0, worldX: 0, worldY: 0, left: false, right: false };

// --- Setup & UI ---
function isItemEquipped(itemId) {
    if (itemId === ITEMS.WINGS && equipped.wings) return true;
    if (itemId === ITEMS.IRON_ARMOR && equipped.armor) return true;
    return false;
}

function renderUI() {
    toolbarElement.innerHTML = '';
    hotbar.forEach((itemId, idx) => {
        const slot = createSlotElement(itemId, idx, selectedSlot);
        slot.addEventListener('click', () => { selectedSlot = idx; renderUI(); });
        toolbarElement.appendChild(slot);
    });

    inventoryGrid.innerHTML = '';
    FULL_INVENTORY.forEach((itemId) => {
        const slot = createSlotElement(itemId, -1, -1);
        slot.addEventListener('click', () => {
             hotbar[selectedSlot] = itemId;
             renderUI();
        });
        inventoryGrid.appendChild(slot);
    });

    // Health UI updates
    document.querySelector('.health-label').textContent = `Player HP: ${player.hp} / ${player.maxHp}`;
    playerHealthFill.style.width = Math.max(0, (player.hp / player.maxHp) * 100) + '%';
    
    // Color code if armor worn
    if(equipped.armor) {
        playerHealthFill.style.background = '#4f46e5'; // Indigo shield health
    } else {
        playerHealthFill.style.background = 'var(--health-player)'; // Normal red
    }
}

function createSlotElement(itemId, hotbarIdx, activeIdx) {
    const slot = document.createElement('div');
    let classes = `slot ${hotbarIdx === activeIdx ? 'active' : ''}`;
    if (isItemEquipped(itemId)) classes += ' equipped-slot'; // We will define this css dynamically later
    slot.className = classes;
    
    // Add glowing border manually if equipped
    if(isItemEquipped(itemId)) {
        slot.style.borderColor = '#10b981'; // Emerald glow
        slot.style.boxShadow = '0 0 10px rgba(16, 185, 129, 0.6)';
    }
    
    const dbItem = DB[itemId] || DB[ITEMS.AIR];
    
    const preview = document.createElement('div');
    preview.className = 'block-preview';
    preview.style.backgroundColor = dbItem.color;
    
    const tooltip = document.createElement('div');
    tooltip.className = 'item-name-tooltip';
    
    // Provide equip hints
    let hintText = dbItem.name;
    if(dbItem.type === "equip") hintText += " (Click: Equip, Dbl-Click: Unequip)";
    tooltip.textContent = hintText;

    slot.appendChild(tooltip);

    if (dbItem.type === 'weapon' || dbItem.type === 'ranged') {
        preview.style.clipPath = "polygon(0 100%, 20% 100%, 100% 20%, 100% 0, 80% 0, 0 80%)"; // Crude shape
    } else if (dbItem.type === 'equip') {
        preview.style.borderRadius = "50%"; // Wings/Armor icon
        if(isItemEquipped(itemId)) {
            let eLabel = document.createElement('div');
            eLabel.style.position = 'absolute';
            eLabel.style.bottom = '2px';
            eLabel.style.color = '#10b981';
            eLabel.style.fontSize = '0.6rem';
            eLabel.style.fontWeight = 'bold';
            eLabel.textContent = 'EQ';
            slot.appendChild(eLabel);
        }
    }

    if (hotbarIdx >= 0) {
        const num = document.createElement('div');
        num.className = 'number';
        num.textContent = hotbarIdx + 1;
        slot.appendChild(num);
    }
    
    slot.appendChild(preview);
    return slot;
}

// --- World ---
function generateWorld() {
    for (let x = 0; x < MAP_WIDTH; x++) {
        world[x] = [];
        for (let y = 0; y < MAP_HEIGHT; y++) {
            world[x][y] = ITEMS.AIR;
        }
    }

    let h = Math.floor(MAP_HEIGHT / 2) - 10;
    for (let x = 0; x < MAP_WIDTH; x++) {
        let r = Math.random();
        if (r < 0.2) h--; else if (r > 0.8) h++;
        h = Math.max(10, Math.min(MAP_HEIGHT - 20, h));

        for (let y = 0; y < MAP_HEIGHT; y++) {
            if (y === h) world[x][y] = (r < 0.1) ? ITEMS.SAND : ITEMS.GRASS;
            else if (y > h && y < h + 4 + Math.random()*2) world[x][y] = ITEMS.DIRT;
            else if (y >= h + 4) world[x][y] = ITEMS.STONE;
        }
        if (Math.random() < 0.05 && world[x][h] === ITEMS.GRASS) buildTree(x, h);
    }
    findSpawn();
}

function buildTree(x, y) {
    const th = 3 + Math.floor(Math.random() * 3);
    for (let i = 1; i <= th; i++) if (y-i>=0) world[x][y-i] = ITEMS.WOOD;
    for (let lx = -2; lx <= 2; lx++) {
        for (let ly = -3; ly <= 0; ly++) {
            let px = x + lx, py = y - th + ly;
            if (px>=0 && px<MAP_WIDTH && py>=0 && py<MAP_HEIGHT) {
                if (Math.abs(lx)+Math.abs(ly) < 4 && world[px][py]===ITEMS.AIR) world[px][py] = ITEMS.LEAVES;
            }
        }
    }
}

function findSpawn() {
    let sx = Math.floor(MAP_WIDTH / 2);
    for(let y = 0; y < MAP_HEIGHT; y++) {
         if(DB[world[sx][y]] && DB[world[sx][y]].solid) {
              player.y = (y - 3) * TILE_SIZE; 
              player.x = sx * TILE_SIZE;
              break;
         }
    }
}

function getBlock(tx, ty) {
    if (tx < 0 || tx >= MAP_WIDTH || ty < 0 || ty >= MAP_HEIGHT) return ITEMS.AIR;
    return world[tx][ty];
}
function setBlock(tx, ty, block) {
    if (tx >= 0 && tx < MAP_WIDTH && ty >= 0 && ty < MAP_HEIGHT) world[tx][ty] = block;
}

function intersectRect(r1, r2) {
  return !(r2.x > r1.x + r1.w || r2.x + r2.w < r1.x || r2.y > r1.y + r1.h || r2.y + r2.h < r1.y);
}

// --- Inputs ---
let lastClickTime = 0;

window.addEventListener('keydown', e => {
    let k = e.key.toLowerCase();
    keys[k] = true;
    
    if (k === 'e' || k === 'escape') {
        isInventoryOpen = !isInventoryOpen;
        inventoryUI.classList.toggle('hidden', !isInventoryOpen);
        if(!isInventoryOpen) { keys['a']=false; keys['d']=false; } 
    }

    if (!isInventoryOpen && !isGamePaused) {
        if (e.key >= '1' && e.key <= '9') {
            selectedSlot = parseInt(e.key) - 1;
            renderUI();
        }
    }
});
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
window.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });

window.addEventListener('mousedown', e => {
    if (isInventoryOpen || isGameOver || isGamePaused) return;
    
    if (e.button === 0) {
        let now = Date.now();
        let isDoubleClick = (now - lastClickTime < 350); // 350ms multi-click window
        
        const activeItem = hotbar[selectedSlot];
        
        // Handle Toggle Equip/Unequip logic
        if (DB[activeItem] && DB[activeItem].type === "equip") {
             if (isDoubleClick) {
                 // Unequip
                 if (activeItem === ITEMS.WINGS) equipped.wings = false;
                 if (activeItem === ITEMS.IRON_ARMOR) { 
                     equipped.armor = false; 
                     player.maxHp = 100;
                     if(player.hp > player.maxHp) player.hp = player.maxHp;
                 }
                 lastClickTime = 0; // Prevent triple click bubbling
             } else {
                 // Equip
                 if (activeItem === ITEMS.WINGS) equipped.wings = true;
                 if (activeItem === ITEMS.IRON_ARMOR && !equipped.armor) { 
                     equipped.armor = true; 
                     let hpPercentage = player.hp / player.maxHp;
                     player.maxHp = 200; // Doubles capacity
                     player.hp = Math.floor(200 * hpPercentage); // Keep relative health
                 }
                 lastClickTime = now;
             }
             renderUI();
             return; // Consume the click 
        }

        lastClickTime = now;
        mouse.left = true;
    }
    if (e.button === 2) mouse.right = true;
});
window.addEventListener('mouseup', e => {
    if (e.button === 0) mouse.left = false;
    if (e.button === 2) mouse.right = false;
});
summonBtn.addEventListener('click', () => {
    if (!boss) { 
        boss = new SlimeKing(player.x - 200, player.y - 400); 
        bossPanel.classList.remove('hidden');
        bossHealthFill.style.width = '100%';
    }
});
respawnBtn.addEventListener('click', () => {
    isGameOver = false;
    player.hp = player.maxHp;
    findSpawn();
    gameOverUI.classList.add('hidden');
    renderUI();
});

// Menu Event Listeners
menuBtn.addEventListener('click', () => {
    if (isGameOver || isInventoryOpen) return;
    isGamePaused = !isGamePaused;
    pauseMenuUI.classList.toggle('hidden', !isGamePaused);
    if(isGamePaused) { keys['a']=false; keys['d']=false; keys['w']=false; keys[' ']=false; }
});
resumeBtn.addEventListener('click', () => {
    isGamePaused = false;
    pauseMenuUI.classList.add('hidden');
});
tutorialBtn.addEventListener('click', () => {
    pauseMenuUI.classList.add('hidden');
    tutorialUI.classList.remove('hidden');
});
closeTutorialBtn.addEventListener('click', () => {
    tutorialUI.classList.add('hidden');
    pauseMenuUI.classList.remove('hidden'); 
});
exitBtn.addEventListener('click', () => {
    if(confirm("Are you sure you want to exit the game?")) {
        document.body.innerHTML = '<div style="display:flex; height:100vh; justify-content:center; align-items:center; background:#0f172a;"><h1 style="color:#f8fafc; font-family: Outfit, sans-serif;">Thanks for playing! You can close this tab.</h1></div>';
    }
});

// --- Combat & Damage ---
function damagePlayer(amt) {
    if (isGameOver) return;
    
    // Armor Mitigation
    if (equipped.armor) amt = Math.floor(amt * 0.5); 
    
    player.hp -= amt;
    player.invincibleTimer = 30; // 0.5 sec i-frames
    renderUI(); // Update health bar
    
    if (player.hp <= 0) {
        player.hp = 0;
        isGameOver = true;
        gameOverUI.classList.remove('hidden');
    }
}

function attackBoss(dmg) {
    if(boss && boss.active && boss.invincibleTimer <= 0) {
        boss.hp -= dmg;
        boss.invincibleTimer = 15;
        bossHealthFill.style.width = Math.max(0, (boss.hp / boss.maxHp) * 100) + '%';
        if(boss.hp <= 0) {
            boss.active = false;
            boss = null;
            bossPanel.classList.add('hidden');
        }
    }
}

// --- Updates ---
function checkCollision(px, py, pw, ph) {
    const leftTile = Math.floor(px / TILE_SIZE);
    const rightTile = Math.floor((px + pw - 0.1) / TILE_SIZE);
    const topTile = Math.floor(py / TILE_SIZE);
    const bottomTile = Math.floor((py + ph - 0.1) / TILE_SIZE);

    for (let x = leftTile; x <= rightTile; x++) {
        for (let y = topTile; y <= bottomTile; y++) {
            let blockId = getBlock(x, y);
            if (DB[blockId] && DB[blockId].solid) return true;
        }
    }
    return false;
}

function update() {
    if (isInventoryOpen || isGameOver || isGamePaused) return;

    // 1. Player Physics & Movement
    if ((keys['a'] || keys['arrowleft']) && player.vx > -MAX_SPEED) { player.vx -= 1; player.facingRight=false; }
    if ((keys['d'] || keys['arrowright']) && player.vx < MAX_SPEED) { player.vx += 1; player.facingRight=true; }
    player.vx *= FRICTION;
    
    player.x += player.vx;
    if(player.x < 0) player.x = 0;
    if(player.x + player.w > MAP_WIDTH * TILE_SIZE) player.x = MAP_WIDTH * TILE_SIZE - player.w;
    
    if (checkCollision(player.x, player.y, player.w, player.h)) {
        if (player.vx > 0) { player.x = Math.floor((player.x + player.w) / TILE_SIZE) * TILE_SIZE - player.w - 0.1; }
        else if (player.vx < 0) { player.x = Math.floor(player.x / TILE_SIZE + 1) * TILE_SIZE + 0.1; }
        player.vx = 0;
    }

    // Vertical & Flight (Uses equipped.wings instead of hotbar selection)
    if (equipped.wings && (keys['w'] || keys[' '] || keys['arrowup'])) {
        player.vy -= 1.0; // Fly force
        if(player.vy < -MAX_SPEED) player.vy = -MAX_SPEED;
        player.isFlying = true;
    } else {
        player.vy += GRAVITY;
        if(player.vy > MAX_SPEED*2) player.vy = MAX_SPEED*2;
        player.isFlying = false;
    }

    player.y += player.vy;
    player.grounded = false;

    if (checkCollision(player.x, player.y, player.w, player.h)) {
        if (player.vy > 0) {
            player.y = Math.floor((player.y + player.h) / TILE_SIZE) * TILE_SIZE - player.h - 0.1;
            player.grounded = true;
        } else if (player.vy < 0) {
            player.y = Math.floor(player.y / TILE_SIZE + 1) * TILE_SIZE + 0.1;
        }
        player.vy = 0;
    }

    // Jump (only strictly if on ground and not flying)
    if (!player.isFlying && (keys['w'] || keys['arrowup'] || keys[' ']) && player.grounded) {
        player.vy = JUMP_FORCE;
        player.grounded = false;
    }

    // Timers
    if (player.attackCooldown > 0) player.attackCooldown--;
    if (player.invincibleTimer > 0) player.invincibleTimer--;

    // 2. Boss
    if (boss) boss.update();

    // 3. Camera Update
    let tx = player.x + player.w / 2 - cw / 2;
    let ty = player.y + player.h / 2 - ch / 2;
    camera.x += (tx - camera.x) * 0.1;
    camera.y += (ty - camera.y) * 0.1;
    camera.x = Math.max(0, Math.min(camera.x, MAP_WIDTH * TILE_SIZE - cw));
    camera.y = Math.max(-10 * TILE_SIZE, Math.min(camera.y, MAP_HEIGHT * TILE_SIZE - ch));

    // 4. Interaction (Mouse & Combat)
    mouse.worldX = mouse.x + camera.x;
    mouse.worldY = mouse.y + camera.y;
    const tX = Math.floor(mouse.worldX / TILE_SIZE);
    const tY = Math.floor(mouse.worldY / TILE_SIZE);
    
    let pCenterX = player.x + player.w/2, pCenterY = player.y + player.h/2;
    let mCenterX = tX*TILE_SIZE + TILE_SIZE/2, mCenterY = tY*TILE_SIZE + TILE_SIZE/2;
    const dist = Math.hypot(pCenterX - mCenterX, pCenterY - mCenterY);
    
    let activeItem = hotbar[selectedSlot];

    if (mouse.left) {
        if (DB[activeItem] && DB[activeItem].type === "weapon") {
            // Melee Attack
            if (player.attackCooldown <= 0) {
                player.isAttacking = true;
                player.attackCooldown = 20; 
                
                if (boss && boss.active) {
                    let bCenterX = boss.x + boss.w/2;
                    let bCenterY = boss.y + boss.h/2;
                    let hitDist = Math.hypot(pCenterX - bCenterX, pCenterY - bCenterY);
                    
                    if (hitDist <= (boss.w/2 + 80)) {
                        attackBoss(DB[activeItem].dmg);
                    }
                }
            }
            mouse.left = false; 
        } else if (DB[activeItem] && DB[activeItem].type === "ranged") {
            // Ranged Attack (Spawns Projectiles)
            if (player.attackCooldown <= 0) {
                player.isAttacking = true;
                player.attackCooldown = 30; // slower fire rate than sword
                
                if (activeItem === ITEMS.MAGIC_STAFF) {
                    // Lightning strike from sky
                    projectiles.push({
                        type: 'lightning',
                        x: mouse.worldX,
                        y: camera.y - 50, // spawn slightly above top of screen
                        vx: 0,
                        vy: 25, // extremely fast going down
                        color: DB[activeItem].projColor,
                        dmg: DB[activeItem].dmg,
                        life: 100
                    });
                } else {
                    // Normal Projectile
                    let dx = mouse.worldX - pCenterX;
                    let dy = mouse.worldY - pCenterY;
                    let angle = Math.atan2(dy, dx);
                    
                    projectiles.push({
                        type: 'normal',
                        x: pCenterX + (player.facingRight ? 20 : -20), // spawn slightly in front
                        y: pCenterY,
                        vx: Math.cos(angle) * DB[activeItem].speed,
                        vy: Math.sin(angle) * DB[activeItem].speed,
                        color: DB[activeItem].projColor,
                        dmg: DB[activeItem].dmg,
                        life: 150 // Distance it can travel
                    });
                }
            }
            mouse.left = false;
        } else if (dist <= REACH && DB[activeItem] && typeof DB[activeItem].type === "undefined") {
            // Mine block ONLY if not holding a weapon/equip (e.g. holds blocks or air)
            setBlock(tX, tY, ITEMS.AIR);
        }
    } else if (mouse.right && dist <= REACH) {
        if (DB[activeItem] && DB[activeItem].isBlock) {
             let hitP = !( (tX+1)*TILE_SIZE<=player.x || tX*TILE_SIZE>=player.x+player.w || (tY+1)*TILE_SIZE<=player.y || tY*TILE_SIZE>=player.y+player.h );
             if (!hitP) {
                 let currB = getBlock(tX, tY);
                 if (!DB[currB] || !DB[currB].solid) setBlock(tX, tY, activeItem);
             }
        }
    }

    // 5. Update Projectiles
    for (let i = projectiles.length - 1; i >= 0; i--) {
        let p = projectiles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
        
        let tx = Math.floor(p.x/TILE_SIZE);
        let ty = Math.floor(p.y/TILE_SIZE);
        let blk = getBlock(tx, ty);
        
        // Wall Hit
        if (DB[blk] && DB[blk].solid) {
            projectiles.splice(i, 1);
            continue;
        }
        
        // Boss Hit
        if (boss && boss.active) {
            if (p.x >= boss.x && p.x <= boss.x+boss.w && p.y >= boss.y && p.y <= boss.y+boss.h) {
                 attackBoss(p.dmg);
                 projectiles.splice(i, 1);
                 continue;
            }
        }
        
        if (p.life <= 0) projectiles.splice(i, 1);
    }
}

// --- Drawing ---

function drawPlayer() {
    if (player.invincibleTimer > 0 && Math.floor(Date.now() / 100) % 2 === 0) return; 

    ctx.save();
    ctx.translate(player.x, player.y);

    const headSize = 16;
    const bodyW = 14;
    const bodyH = 20;
    const limbW = 6;
    const limbH = 15;
    const centerX = player.w / 2;

    const skin = '#fcd5ce';
    // Change shirt/pants visually if armor equipped
    const shirt = equipped.armor ? '#94a3b8' : '#3b82f6';
    const pants = equipped.armor ? '#64748b' : '#1e3a8a';

    // 1. Wings (Only draw if equipped)
    if (equipped.wings) {
        ctx.fillStyle = 'rgba(255, 215, 0, 0.7)';
        ctx.beginPath();
        if (player.facingRight) {
            ctx.ellipse(centerX - 10, bodyH, 15, 8, Math.PI/4 + (player.isFlying ? Math.sin(Date.now()/50)*0.5 : 0), 0, Math.PI*2);
        } else {
            ctx.ellipse(centerX + 10, bodyH, 15, 8, -Math.PI/4 - (player.isFlying ? Math.sin(Date.now()/50)*0.5 : 0), 0, Math.PI*2);
        }
        ctx.fill();
    }

    // 2. Back Arm/Leg
    ctx.fillStyle = pants;
    ctx.fillRect(centerX - limbW/2 + (player.facingRight ? -4 : 4), headSize + bodyH, limbW, limbH); 
    
    ctx.fillStyle = skin;
    let armAngleBack = player.vx !== 0 ? Math.sin(Date.now() / 100) * 0.5 : 0;
    ctx.save();
    ctx.translate(centerX + (player.facingRight ? -2 : 2), headSize + 2);
    ctx.rotate(player.facingRight ? -armAngleBack : armAngleBack);
    ctx.fillRect(-limbW/2, 0, limbW, limbH); 
    ctx.restore();

    // 3. Body
    ctx.fillStyle = shirt;
    ctx.fillRect(centerX - bodyW/2, headSize, bodyW, bodyH);

    // 4. Head
    ctx.fillStyle = equipped.armor ? '#94a3b8' : skin;
    ctx.fillRect(centerX - headSize/2, 0, headSize, headSize);
    
    // Eyes
    ctx.fillStyle = '#000';
    if (player.facingRight) ctx.fillRect(centerX + 2, 4, 3, 3);
    else ctx.fillRect(centerX - 5, 4, 3, 3);

    // 5. Front Arm/Leg & Weapon
    ctx.fillStyle = pants;
    ctx.fillRect(centerX - limbW/2 + (player.facingRight ? 4 : -4), headSize + bodyH, limbW, limbH); 

    let armAngleFront = player.vx !== 0 ? -Math.sin(Date.now() / 100) * 0.5 : 0;
    
    // Weapon Swing override logic
    let activeItem = hotbar[selectedSlot];
    if (player.attackCooldown > 0 && DB[activeItem] && DB[activeItem].type) {
        // Melee or Range swing 
        let prog = (player.attackCooldown / (DB[activeItem].type === "ranged" ? 30 : 20)); 
        armAngleFront = player.facingRight ? (1-prog)*Math.PI/2 : -(1-prog)*Math.PI/2;
    }

    ctx.save();
    ctx.translate(centerX + (player.facingRight ? 2 : -2), headSize + 2);
    ctx.rotate(armAngleFront);
    
    if (DB[activeItem] && (DB[activeItem].type === 'weapon' || DB[activeItem].type === 'ranged')) {
         ctx.fillStyle = DB[activeItem].color;
         if (player.facingRight) ctx.fillRect(0, limbH - 4, 30, 4); 
         else ctx.fillRect(-30, limbH - 4, 30, 4); 
    }

    ctx.fillStyle = skin;
    ctx.fillRect(-limbW/2, 0, limbW, limbH); 
    ctx.restore();

    ctx.restore();
}

function draw() {
    ctx.clearRect(0, 0, cw, ch);
    ctx.save();
    ctx.translate(-camera.x, -camera.y);

    const sC = Math.max(0, Math.floor(camera.x / TILE_SIZE));
    const eC = Math.min(MAP_WIDTH, sC + Math.ceil(cw / TILE_SIZE) + 1);
    const sR = Math.max(0, Math.floor(camera.y / TILE_SIZE));
    const eR = Math.min(MAP_HEIGHT, sR + Math.ceil(ch / TILE_SIZE) + 1);

    for (let x = sC; x < eC; x++) {
        for (let y = sR; y < eR; y++) {
            let id = world[x][y];
            if (id !== ITEMS.AIR) {
                if (id === ITEMS.GLASS) { ctx.fillStyle = DB[id].color; ctx.fillRect(x*TILE_SIZE, y*TILE_SIZE, TILE_SIZE, TILE_SIZE); }
                else {
                    ctx.fillStyle = DB[id].color;
                    ctx.fillRect(x*TILE_SIZE, y*TILE_SIZE, TILE_SIZE, TILE_SIZE);
                    if (id !== ITEMS.LEAVES && id !== ITEMS.SAND) {
                         ctx.strokeStyle = 'rgba(0,0,0,0.15)';
                         ctx.strokeRect(x*TILE_SIZE, y*TILE_SIZE, TILE_SIZE, TILE_SIZE);
                    }
                }
            }
        }
    }

    drawPlayer();
    if (boss) boss.draw();
    
    // Projectiles
    for(let p of projectiles) {
         ctx.fillStyle = p.color;
         ctx.beginPath();
         if (p.type === 'lightning') {
             // Lightning bolt appearance
             ctx.rect(p.x - 3, p.y - 120, 6, 120);
         } else {
             // Normal rounded projectile
             ctx.arc(p.x, p.y, 4, 0, Math.PI*2);
         }
         ctx.shadowBlur = 15;
         ctx.shadowColor = p.color;
         ctx.fill();
         ctx.shadowBlur = 0; // reset
    }

    // Interactions highlight
    const tX = Math.floor(mouse.worldX / TILE_SIZE), tY = Math.floor(mouse.worldY / TILE_SIZE);
    let pCenterX = player.x + player.w/2, pCenterY = player.y + player.h/2;
    let mCenterX = tX*TILE_SIZE + TILE_SIZE/2, mCenterY = tY*TILE_SIZE + TILE_SIZE/2;
    
    if (Math.hypot(pCenterX-mCenterX, pCenterY-mCenterY) <= REACH && tX>=0 && tX<MAP_WIDTH && tY>=0 && tY<MAP_HEIGHT) {
        if (!isInventoryOpen && !player.isAttacking) { 
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.lineWidth = 2;
            ctx.strokeRect(tX*TILE_SIZE, tY*TILE_SIZE, TILE_SIZE, TILE_SIZE);
            ctx.lineWidth = 1;
        }
    }
    
    if(player.isAttacking) player.isAttacking = false;

    ctx.restore();
}

function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
}

// Init
window.onload = () => {
    generateWorld();
    renderUI();
    loop();
};
