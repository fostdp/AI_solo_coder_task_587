const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const highScoreElement = document.getElementById('highScore');
const messageElement = document.getElementById('message');
const startBtn = document.getElementById('startBtn');
const resetBtn = document.getElementById('resetBtn');
const menuBtn = document.getElementById('menuBtn');
const gameMenuModal = document.getElementById('gameMenuModal');
const closeMenuBtn = document.getElementById('closeMenuBtn');
const modeButtons = document.querySelectorAll('.mode-btn');
const editorControls = document.getElementById('editorControls');
const multiplayerControls = document.getElementById('multiplayerControls');
const normalControls = document.getElementById('normalControls');
const playerList = document.getElementById('playerList');
const playerNameInput = document.getElementById('playerNameInput');
const addPlayerBtn = document.getElementById('addPlayerBtn');
const startRaceBtn = document.getElementById('startRaceBtn');
const nextPlayerBtn = document.getElementById('nextPlayerBtn');
const currentPlayerNameEl = document.getElementById('currentPlayerName');
const currentPlayerScoreEl = document.getElementById('currentPlayerScore');
const toolButtons = document.querySelectorAll('.tool-btn');
const saveArenaBtn = document.getElementById('saveArenaBtn');
const previewBtn = document.getElementById('previewBtn');
const arenaList = document.getElementById('arenaList');
const arenaModal = document.getElementById('arenaModal');
const closeArenaBtn = document.getElementById('closeArenaBtn');
const confirmSaveBtn = document.getElementById('confirmSaveBtn');
const arenaNameInput = document.getElementById('arenaNameInput');
const gameInstructions = document.getElementById('gameInstructions');

const GameState = {
    IDLE: 'idle',
    THROWING: 'throwing',
    JUMPING: 'jumping',
    RETURNING: 'returning',
    EDITING: 'editing'
};

const GameMode = {
    SINGLE: 'single',
    MULTI: 'multi',
    EDITOR: 'editor'
};

let currentMode = GameMode.SINGLE;
let gameState = GameState.IDLE;
let score = 0;
let highScore = parseInt(localStorage.getItem('hopscotchHighScore')) || 0;
let currentTarget = 0;
let currentJump = 1;
let stonePosition = null;
let playerPosition = { x: 0, y: 0 };
let isReturning = false;
let shakeThreshold = 15;
let lastShakeTime = 0;
let lastJumpTime = 0;
let jumpCooldown = 300;
let hasGyroscope = false;
const boundaryOffset = 2;

const gridWidth = 60;
const gridHeight = 50;
const gridPadding = 5;

let grids = [];
let canvasWidth, canvasHeight;
let offsetX, offsetY;

let currentTool = 'rect';
let isDrawing = false;
let drawStartPos = null;
let selectedGrid = null;
let customArenas = JSON.parse(localStorage.getItem('hopscotchArenas')) || [];

let players = [];
let currentPlayerIndex = 0;
let isRaceActive = false;

function initCanvas() {
    const container = canvas.parentElement;
    canvasWidth = container.clientWidth - 30;
    canvasHeight = canvasWidth * 1.5;
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
    
    offsetX = canvasWidth / 2 - gridWidth;
    offsetY = 50;
    
    if (currentMode !== GameMode.EDITOR || grids.length === 0) {
        createDefaultGrids();
    }
    draw();
}

function createDefaultGrids() {
    grids = [];
    let y = offsetY;
    
    grids.push(createSingleGrid(1, y, 1));
    y += gridHeight + gridPadding;
    
    grids.push(createDoubleGrid(y, 2, 3));
    y += gridHeight + gridPadding;
    
    grids.push(createSingleGrid(1, y, 4));
    y += gridHeight + gridPadding;
    
    grids.push(createDoubleGrid(y, 5, 6));
    y += gridHeight + gridPadding;
    
    grids.push(createSingleGrid(1, y, 7));
    y += gridHeight + gridPadding;
    
    grids.push(createDoubleGrid(y, 8, 9));
    y += gridHeight + gridPadding;
    
    grids.push(createSingleGrid(1, y, 10));
}

function createSingleGrid(cols, y, number) {
    return {
        x: offsetX,
        y: y,
        width: gridWidth * cols,
        height: gridHeight,
        number: number,
        color: getGridColor(number)
    };
}

function createDoubleGrid(y, leftNum, rightNum) {
    return [
        {
            x: offsetX - gridWidth - gridPadding,
            y: y,
            width: gridWidth,
            height: gridHeight,
            number: leftNum,
            color: getGridColor(leftNum)
        },
        {
            x: offsetX + gridWidth + gridPadding,
            y: y,
            width: gridWidth,
            height: gridHeight,
            number: rightNum,
            color: getGridColor(rightNum)
        }
    ];
}

function getGridColor(num) {
    const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', 
                    '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9'];
    return colors[(num - 1) % colors.length];
}

function getAllGrids() {
    let allGrids = [];
    grids.forEach(grid => {
        if (Array.isArray(grid)) {
            allGrids.push(...grid);
        } else {
            allGrids.push(grid);
        }
    });
    return allGrids;
}

function draw() {
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    
    drawGrids();
    
    if (currentMode === GameMode.EDITOR) {
        drawPreviewRect();
    } else {
        drawStone();
        drawPlayer();
    }
}

function drawGrids() {
    const allGrids = getAllGrids();
    
    allGrids.forEach(grid => {
        ctx.fillStyle = grid.color;
        ctx.fillRect(grid.x, grid.y, grid.width, grid.height);
        
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 3;
        ctx.strokeRect(grid.x, grid.y, grid.width, grid.height);
        
        if (grid.number > 0) {
            ctx.fillStyle = '#333';
            ctx.font = 'bold 24px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(grid.number, grid.x + grid.width / 2, grid.y + grid.height / 2);
        }
        
        if (grid.number === currentTarget && currentMode !== GameMode.EDITOR) {
            ctx.strokeStyle = '#FFD700';
            ctx.lineWidth = 4;
            ctx.strokeRect(grid.x - 2, grid.y - 2, grid.width + 4, grid.height + 4);
        }
        
        if (grid === selectedGrid) {
            ctx.strokeStyle = '#FF0000';
            ctx.lineWidth = 4;
            ctx.strokeRect(grid.x - 3, grid.y - 3, grid.width + 6, grid.height + 6);
        }
    });
}

function drawPreviewRect() {
    if (isDrawing && drawStartPos) {
        ctx.fillStyle = 'rgba(102, 126, 234, 0.5)';
        ctx.strokeStyle = '#667eea';
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]);
        
        const rect = getCanvasCoordinatesFromEvent(drawStartPos);
        const currentPos = getCanvasCoordinatesFromEvent({
            clientX: drawStartPos.currentX,
            clientY: drawStartPos.currentY
        });
        
        const x = Math.min(rect.x, currentPos.x);
        const y = Math.min(rect.y, currentPos.y);
        const w = Math.abs(currentPos.x - rect.x);
        const h = Math.abs(currentPos.y - rect.y);
        
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
        ctx.setLineDash([]);
    }
}

function drawStone() {
    if (stonePosition) {
        ctx.beginPath();
        ctx.arc(stonePosition.x, stonePosition.y, 12, 0, Math.PI * 2);
        ctx.fillStyle = '#8B4513';
        ctx.fill();
        ctx.strokeStyle = '#5D3A1A';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        ctx.beginPath();
        ctx.arc(stonePosition.x - 3, stonePosition.y - 3, 4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.fill();
    }
}

function drawPlayer() {
    if (playerPosition.x !== 0 || playerPosition.y !== 0) {
        ctx.beginPath();
        ctx.arc(playerPosition.x, playerPosition.y - 25, 20, 0, Math.PI * 2);
        ctx.fillStyle = '#FFB6C1';
        ctx.fill();
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        ctx.fillStyle = '#333';
        ctx.beginPath();
        ctx.arc(playerPosition.x - 6, playerPosition.y - 27, 3, 0, Math.PI * 2);
        ctx.arc(playerPosition.x + 6, playerPosition.y - 27, 3, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(playerPosition.x, playerPosition.y - 20, 8, 0, Math.PI);
        ctx.stroke();
        
        ctx.fillStyle = '#4169E1';
        ctx.fillRect(playerPosition.x - 12, playerPosition.y - 5, 24, 30);
        ctx.strokeRect(playerPosition.x - 12, playerPosition.y - 5, 24, 30);
        
        ctx.fillStyle = '#333';
        ctx.fillRect(playerPosition.x - 10, playerPosition.y + 25, 8, 15);
        ctx.fillRect(playerPosition.x + 2, playerPosition.y + 25, 8, 15);
    }
}

function isPointInGrid(x, y, grid, useOffset = true) {
    const offset = useOffset ? boundaryOffset : 0;
    return x >= grid.x + offset && x <= grid.x + grid.width - offset &&
           y >= grid.y + offset && y <= grid.y + grid.height - offset;
}

function throwStone(targetX, targetY) {
    if (gameState !== GameState.THROWING) return;
    
    const allGrids = getAllGrids();
    let hitGrid = null;
    
    for (let grid of allGrids) {
        if (isPointInGrid(targetX, targetY, grid, true)) {
            hitGrid = grid;
            break;
        }
    }
    
    if (!hitGrid) {
        for (let grid of allGrids) {
            if (isPointInGrid(targetX, targetY, grid, false)) {
                showMessage('压线了！扣2分');
                addScore(-2);
                return;
            }
        }
    }
    
    if (hitGrid) {
        stonePosition = { x: targetX, y: targetY };
        currentTarget = hitGrid.number;
        showMessage(`石子落在 ${currentTarget} 格！`);
        gameState = GameState.JUMPING;
        currentJump = 1;
        playerPosition = { x: canvasWidth / 2, y: canvasHeight - 50 };
        draw();
    } else {
        showMessage('出界了！扣5分');
        addScore(-5);
    }
}

function jumpToGrid(grid) {
    if (gameState !== GameState.JUMPING && gameState !== GameState.RETURNING) return;
    
    const now = Date.now();
    if (now - lastJumpTime < jumpCooldown) {
        showMessage('请稍候再跳！');
        return;
    }
    lastJumpTime = now;
    
    const expectedNumber = isReturning ? currentJump - 1 : currentJump;
    
    if (grid.number !== expectedNumber) {
        showMessage('跳错格子了！扣5分');
        addScore(-5);
        return;
    }
    
    const newX = grid.x + grid.width / 2;
    const newY = grid.y + grid.height / 2;
    
    if (Math.abs(newX - playerPosition.x) > gridWidth * 2.5 ||
        Math.abs(newY - playerPosition.y) > gridHeight * 2.5) {
        showMessage('不能跳太远！');
        return;
    }
    
    if (stonePosition && grid.number === currentTarget) {
        const dist = Math.sqrt(
            Math.pow(newX - stonePosition.x, 2) + 
            Math.pow(newY - stonePosition.y, 2)
        );
        if (dist < 30) {
            showMessage('踩到石子了！扣3分');
            addScore(-3);
            return;
        }
    }
    
    playerPosition.x = newX;
    playerPosition.y = newY;
    draw();
    
    if (!isReturning && currentJump === currentTarget) {
        showMessage('到达目标！现在返回');
        isReturning = true;
        gameState = GameState.RETURNING;
    } else if (isReturning && currentJump === 1) {
        completeRound();
    } else {
        currentJump = isReturning ? currentJump - 1 : currentJump + 1;
    }
}

function completeRound() {
    addScore(10);
    showMessage('太棒了！+10分');
    stonePosition = null;
    isReturning = false;
    playerPosition = { x: 0, y: 0 };
    gameState = GameState.THROWING;
    currentTarget = 0;
    currentJump = 1;
    draw();
}

function addScore(points) {
    score = Math.max(0, score + points);
    scoreElement.textContent = score;
    
    if (currentMode === GameMode.MULTI && players[currentPlayerIndex]) {
        players[currentPlayerIndex].score = score;
        renderPlayerList();
    }
    
    if (score > highScore) {
        highScore = score;
        highScoreElement.textContent = highScore;
        localStorage.setItem('hopscotchHighScore', highScore);
    }
}

function showMessage(text) {
    messageElement.textContent = text;
    messageElement.classList.add('show');
    setTimeout(() => {
        messageElement.classList.remove('show');
    }, 2000);
}

function startGame() {
    score = 0;
    scoreElement.textContent = score;
    stonePosition = null;
    playerPosition = { x: 0, y: 0 };
    isReturning = false;
    currentTarget = 0;
    currentJump = 1;
    gameState = GameState.THROWING;
    showMessage('点击屏幕投掷石子！');
    draw();
}

function resetGame() {
    gameState = GameState.IDLE;
    score = 0;
    scoreElement.textContent = score;
    stonePosition = null;
    playerPosition = { x: 0, y: 0 };
    isReturning = false;
    currentTarget = 0;
    currentJump = 1;
    draw();
    showMessage('游戏已重置');
}

function getCanvasCoordinatesFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;
    
    if (e.touches && e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
    } else if (e.changedTouches && e.changedTouches.length > 0) {
        clientX = e.changedTouches[0].clientX;
        clientY = e.changedTouches[0].clientY;
    } else {
        clientX = e.clientX;
        clientY = e.clientY;
    }
    
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
    };
}

function handleInteraction(e) {
    e.preventDefault();
    const coords = getCanvasCoordinatesFromEvent(e);
    
    if (currentMode === GameMode.EDITOR) {
        handleEditorInteraction(coords, e);
    } else if (gameState === GameState.THROWING) {
        throwStone(coords.x, coords.y);
    } else if (gameState === GameState.JUMPING || gameState === GameState.RETURNING) {
        const allGrids = getAllGrids();
        for (let grid of allGrids) {
            if (isPointInGrid(coords.x, coords.y, grid, false)) {
                jumpToGrid(grid);
                break;
            }
        }
    }
}

function handleEditorInteraction(coords, e) {
    const allGrids = getAllGrids();
    
    switch (currentTool) {
        case 'rect':
            if (e.type === 'mousedown' || e.type === 'touchstart') {
                isDrawing = true;
                drawStartPos = {
                    clientX: e.clientX || (e.touches && e.touches[0].clientX),
                    clientY: e.clientY || (e.touches && e.touches[0].clientY),
                    currentX: e.clientX || (e.touches && e.touches[0].clientX),
                    currentY: e.clientY || (e.touches && e.touches[0].clientY)
                };
            }
            break;
        case 'number':
            for (let grid of allGrids) {
                if (isPointInGrid(coords.x, coords.y, grid, false)) {
                    const newNumber = prompt('输入格子数字 (1-10):', grid.number);
                    if (newNumber !== null) {
                        const num = parseInt(newNumber);
                        if (num >= 0 && num <= 10) {
                            grid.number = num;
                            grid.color = getGridColor(num);
                            draw();
                        }
                    }
                    break;
                }
            }
            break;
        case 'delete':
            for (let i = 0; i < grids.length; i++) {
                if (Array.isArray(grids[i])) {
                    for (let j = 0; j < grids[i].length; j++) {
                        if (isPointInGrid(coords.x, coords.y, grids[i][j], false)) {
                            grids[i].splice(j, 1);
                            if (grids[i].length === 0) {
                                grids.splice(i, 1);
                            }
                            draw();
                            return;
                        }
                    }
                } else if (isPointInGrid(coords.x, coords.y, grids[i], false)) {
                    grids.splice(i, 1);
                    draw();
                    return;
                }
            }
            break;
        case 'clear':
            grids = [];
            draw();
            showMessage('已清空所有格子');
            break;
    }
}

function handleDrawing(e) {
    if (!isDrawing || currentTool !== 'rect') return;
    
    if (drawStartPos) {
        drawStartPos.currentX = e.clientX || (e.touches && e.touches[0].clientX);
        drawStartPos.currentY = e.clientY || (e.touches && e.touches[0].clientY);
        draw();
    }
}

function finishDrawing(e) {
    if (!isDrawing || !drawStartPos) return;
    
    const startCoords = getCanvasCoordinatesFromEvent({
        clientX: drawStartPos.clientX,
        clientY: drawStartPos.clientY
    });
    const endCoords = getCanvasCoordinatesFromEvent({
        clientX: drawStartPos.currentX,
        clientY: drawStartPos.currentY
    });
    
    const x = Math.min(startCoords.x, endCoords.x);
    const y = Math.min(startCoords.y, endCoords.y);
    const w = Math.max(Math.abs(endCoords.x - startCoords.x), 30);
    const h = Math.max(Math.abs(endCoords.y - startCoords.y), 30);
    
    if (w > 30 && h > 30) {
        const newGrid = {
            x: x,
            y: y,
            width: w,
            height: h,
            number: getNextGridNumber(),
            color: getGridColor(getNextGridNumber())
        };
        grids.push(newGrid);
        draw();
        showMessage('已添加格子 ' + newGrid.number);
    }
    
    isDrawing = false;
    drawStartPos = null;
}

function getNextGridNumber() {
    const allGrids = getAllGrids();
    const numbers = allGrids.map(g => g.number).filter(n => n > 0);
    return numbers.length > 0 ? Math.max(...numbers) + 1 : 1;
}

function handleShake(e) {
    hasGyroscope = true;
    const acceleration = e.accelerationIncludingGravity;
    if (!acceleration) return;
    
    const now = Date.now();
    if (now - lastShakeTime < 500) return;
    
    const totalAcceleration = Math.sqrt(
        Math.pow(acceleration.x, 2) + 
        Math.pow(acceleration.y, 2) + 
        Math.pow(acceleration.z, 2)
    );
    
    if (totalAcceleration > shakeThreshold && gameState === GameState.THROWING) {
        lastShakeTime = now;
        const randomX = offsetX + Math.random() * gridWidth;
        const randomY = offsetY + Math.random() * (gridHeight * 8);
        throwStone(randomX, randomY);
    }
}

function checkGyroscopeSupport() {
    if (typeof DeviceMotionEvent !== 'undefined' && 
        typeof DeviceMotionEvent.requestPermission === 'function') {
        DeviceMotionEvent.requestPermission()
            .then(response => {
                if (response === 'granted') {
                    hasGyroscope = true;
                }
            })
            .catch(console.error);
    } else {
        setTimeout(() => {
            if (!hasGyroscope) {
            }
        }, 1000);
    }
}

function switchMode(mode) {
    currentMode = mode;
    
    modeButtons.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    
    editorControls.classList.toggle('show', mode === GameMode.EDITOR);
    multiplayerControls.classList.toggle('show', mode === GameMode.MULTI);
    normalControls.classList.toggle('hidden', mode === GameMode.EDITOR || mode === GameMode.MULTI);
    
    if (mode === GameMode.EDITOR) {
        gameState = GameState.EDITING;
        updateInstructions('editor');
    } else if (mode === GameMode.MULTI) {
        resetGame();
        updateInstructions('multi');
        renderPlayerList();
    } else {
        resetGame();
        updateInstructions('single');
    }
    
    draw();
}

function updateInstructions(mode) {
    const instructions = {
        single: [
            '点击屏幕或摇晃手机投掷石子',
            '按数字顺序点击格子跳过去',
            '踩线或跳错格子会扣分',
            '成功捡回石子得10分'
        ],
        multi: [
            '添加多名玩家后开始比赛',
            '每人轮流投掷石子并跳跃',
            '点击"下一位"切换玩家',
            '得分最高的玩家获胜'
        ],
        editor: [
            '拖拽鼠标/手指绘制矩形格子',
            '使用"设置数字"修改格子编号',
            '点击"保存场地"发布自定义场地',
            '在场地列表中选择已保存的场地'
        ]
    };
    
    gameInstructions.innerHTML = instructions[mode].map(text => `<li>${text}</li>`).join('');
}

function addPlayer() {
    const name = playerNameInput.value.trim();
    if (!name) {
        showMessage('请输入玩家名字');
        return;
    }
    
    if (players.some(p => p.name === name)) {
        showMessage('玩家已存在');
        return;
    }
    
    players.push({
        name: name,
        score: 0
    });
    
    playerNameInput.value = '';
    renderPlayerList();
    showMessage(`${name} 已加入游戏`);
}

function removePlayer(index) {
    const player = players[index];
    players.splice(index, 1);
    
    if (currentPlayerIndex >= players.length) {
        currentPlayerIndex = Math.max(0, players.length - 1);
    }
    
    renderPlayerList();
    showMessage(`${player.name} 已离开`);
}

function renderPlayerList() {
    playerList.innerHTML = '';
    
    players.forEach((player, index) => {
        const playerEl = document.createElement('div');
        playerEl.className = `player-item ${index === currentPlayerIndex && isRaceActive ? 'current-turn' : ''}`;
        playerEl.innerHTML = `
            <span class="player-name">${player.name}</span>
            <span class="player-score">${player.score}</span>
            ${!isRaceActive ? `<button class="player-remove" onclick="removePlayer(${index})">×</button>` : ''}
        `;
        playerList.appendChild(playerEl);
    });
    
    if (players.length === 0) {
        playerList.innerHTML = '<div style="text-align: center; color: #999; padding: 20px;">暂无玩家</div>';
    }
}

function startRace() {
    if (players.length < 2) {
        showMessage('至少需要2名玩家');
        return;
    }
    
    isRaceActive = true;
    currentPlayerIndex = 0;
    score = 0;
    scoreElement.textContent = score;
    gameState = GameState.THROWING;
    stonePosition = null;
    playerPosition = { x: 0, y: 0 };
    isReturning = false;
    currentTarget = 0;
    currentJump = 1;
    
    updateCurrentPlayerDisplay();
    renderPlayerList();
    showMessage(`${players[0].name} 的回合开始！`);
    draw();
}

function nextPlayer() {
    if (!isRaceActive) return;
    
    players[currentPlayerIndex].score = score;
    currentPlayerIndex = (currentPlayerIndex + 1) % players.length;
    score = 0;
    scoreElement.textContent = score;
    gameState = GameState.THROWING;
    stonePosition = null;
    playerPosition = { x: 0, y: 0 };
    isReturning = false;
    currentTarget = 0;
    currentJump = 1;
    
    updateCurrentPlayerDisplay();
    renderPlayerList();
    showMessage(`${players[currentPlayerIndex].name} 的回合开始！`);
    draw();
}

function updateCurrentPlayerDisplay() {
    if (players[currentPlayerIndex] && isRaceActive) {
        currentPlayerNameEl.textContent = players[currentPlayerIndex].name;
        currentPlayerScoreEl.textContent = '';
    } else {
        currentPlayerNameEl.textContent = '玩家';
        currentPlayerScoreEl.textContent = '';
    }
}

function saveCurrentArena() {
    arenaNameInput.value = '';
    arenaModal.classList.add('show');
}

function confirmSaveArena() {
    const name = arenaNameInput.value.trim();
    if (!name) {
        showMessage('请输入场地名称');
        return;
    }
    
    const arenaData = {
        id: Date.now(),
        name: name,
        grids: JSON.parse(JSON.stringify(grids))
    };
    
    customArenas.push(arenaData);
    localStorage.setItem('hopscotchArenas', JSON.stringify(customArenas));
    
    arenaModal.classList.remove('show');
    renderArenaList();
    showMessage('场地保存成功！');
}

function loadArena(arenaId) {
    const arena = customArenas.find(a => a.id === arenaId);
    if (arena) {
        grids = JSON.parse(JSON.stringify(arena.grids));
        draw();
        showMessage(`已加载场地: ${arena.name}`);
    }
}

function deleteArena(arenaId) {
    const arena = customArenas.find(a => a.id === arenaId);
    customArenas = customArenas.filter(a => a.id !== arenaId);
    localStorage.setItem('hopscotchArenas', JSON.stringify(customArenas));
    renderArenaList();
    showMessage(`已删除场地: ${arena.name}`);
}

function renderArenaList() {
    arenaList.innerHTML = '';
    
    if (customArenas.length === 0) {
        arenaList.innerHTML = '<div style="text-align: center; color: #999; padding: 20px;">暂无保存的场地</div>';
        return;
    }
    
    customArenas.forEach(arena => {
        const arenaEl = document.createElement('div');
        arenaEl.className = 'arena-item';
        arenaEl.innerHTML = `
            <span class="arena-name">${arena.name}</span>
            <div class="arena-actions">
                <button class="arena-btn use" onclick="loadArena(${arena.id})">使用</button>
                <button class="arena-btn delete" onclick="deleteArena(${arena.id})">删除</button>
            </div>
        `;
        arenaList.appendChild(arenaEl);
    });
}

function toggleGameMenu() {
    gameMenuModal.classList.toggle('show');
}

canvas.addEventListener('mousedown', handleInteraction);
canvas.addEventListener('mousemove', handleDrawing);
canvas.addEventListener('mouseup', finishDrawing);
canvas.addEventListener('mouseleave', finishDrawing);

canvas.addEventListener('touchstart', handleInteraction, { passive: false });
canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    handleDrawing(e);
}, { passive: false });
canvas.addEventListener('touchend', finishDrawing);

window.addEventListener('devicemotion', handleShake);

startBtn.addEventListener('click', startGame);
resetBtn.addEventListener('click', resetGame);
menuBtn.addEventListener('click', toggleGameMenu);
closeMenuBtn.addEventListener('click', toggleGameMenu);
gameMenuModal.addEventListener('click', (e) => {
    if (e.target === gameMenuModal) toggleGameMenu();
});

modeButtons.forEach(btn => {
    btn.addEventListener('click', () => switchMode(btn.dataset.mode));
});

toolButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        currentTool = btn.dataset.tool;
        toolButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
    });
});

saveArenaBtn.addEventListener('click', saveCurrentArena);
previewBtn.addEventListener('click', () => {
    if (getAllGrids().length === 0) {
        showMessage('请先绘制格子');
        return;
    }
    showMessage('预览模式，点击任意工具返回编辑');
});

closeArenaBtn.addEventListener('click', () => arenaModal.classList.remove('show'));
confirmSaveBtn.addEventListener('click', confirmSaveArena);
arenaModal.addEventListener('click', (e) => {
    if (e.target === arenaModal) arenaModal.classList.remove('show');
});

addPlayerBtn.addEventListener('click', addPlayer);
playerNameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addPlayer();
});
startRaceBtn.addEventListener('click', startRace);
nextPlayerBtn.addEventListener('click', nextPlayer);

window.addEventListener('resize', () => {
    initCanvas();
});

document.addEventListener('DOMContentLoaded', () => {
    checkGyroscopeSupport();
    renderArenaList();
});

highScoreElement.textContent = highScore;
initCanvas();
