/* public/js/scanner.js - Camera Interface & CV Logic (FR-1, FR-2, FR-7.2) */

// DOM Elements
const webcamFeed = document.getElementById('webcamFeed');
const detectionCanvas = document.getElementById('detectionCanvas');
const startScanBtn = document.getElementById('startScanBtn');
const captureFaceBtn = document.getElementById('captureFaceBtn');
const getSolutionBtn = document.getElementById('getSolutionBtn');
const statusMessage = document.getElementById('statusMessage');
const currentFaceDisplay = document.getElementById('currentFaceDisplay');
// NEW DOM Elements for Editing (FR-7.2)
const postScanEditor = document.getElementById('postScanEditor');
const validateManualScanBtn = document.getElementById('validateManualScanBtn');
const rescanAllBtn = document.getElementById('resetScanBtn'); // Use the existing Reset All button

// State Variables
let stream = null;
let currentFaceIndex = 0;
let faceCapturedCount = 0;
const SCAN_ORDER = ['U', 'L', 'F', 'R', 'B', 'D'];

// NEW STATE VARIABLES for Editing (FR-7.2)
let isEditingMode = false;
let activeColorCode = 'W'; // Default active color is White

// Global state object and CUBE_COLORS are assumed to be defined in public/js/main.js
const tempCanvas = document.createElement('canvas');
const tempCtx = tempCanvas.getContext('2d');

// --- CV IMPLEMENTATION FUNCTIONS (REMAIN AS PROVIDED) ---
const getDetectionPoints = (rectWidth, rectHeight) => {
    // Uses the actual visual dimensions of the video element
    const centerX = rectWidth / 2;
    const centerY = rectHeight / 2;
    
    // Adjust size relative to the visual screen
    const side = Math.min(rectWidth, rectHeight) * 0.7;
    const spacing = side / 3;

    let points = [];
    for (let row = -1; row <= 1; row++) {
        for (let col = -1; col <= 1; col++) {
            points.push({
                x: centerX + col * spacing,
                y: centerY + row * spacing 
            });
        }
    }
    return points;
};

const drawCVOverlay = (ctx, width, height, points) => {
    ctx.clearRect(0, 0, width, height);
    
    // Draw the dashed box centered on the grid
    const boxSize = (points[2].x - points[0].x) + (points[1].x - points[0].x);
    const startX = points[4].x - (boxSize / 2);
    const startY = points[4].y - (boxSize / 2);

    ctx.strokeStyle = '#00FF00'; // Green for visibility
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(startX, startY, boxSize, boxSize);
    
    // Draw the dots
    points.forEach(point => {
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(point.x, point.y, 8, 0, 2 * Math.PI);
        ctx.fill();
    });
};

const getAverageColor = (x, y, size) => {
    tempCanvas.width = webcamFeed.videoWidth;
    tempCanvas.height = webcamFeed.videoHeight;
    tempCtx.drawImage(webcamFeed, 0, 0, tempCanvas.width, tempCanvas.height);

    try {
        const imgData = tempCtx.getImageData(x - size / 2, y - size / 2, size, size).data;
        let r = 0, g = 0, b = 0;
        const pixelCount = imgData.length / 4;

        for (let i = 0; i < imgData.length; i += 4) {
            r += imgData[i];
            g += imgData[i + 1];
            b += imgData[i + 2];
        }
        
        return [Math.round(r / pixelCount), Math.round(g / pixelCount), Math.round(b / pixelCount)];
    } catch (e) {
        console.warn("Could not get image data (security error or out of bounds):", e);
        return [0, 0, 0];
    }
};

/* public/js/scanner.js - Updated Color Classification Logic */

const classifyColor = (r, g, b) => {
    // 1. Convert RGB (0-255) to HSV
    // Normalize RGB values to 0-1
    const rNorm = r / 255;
    const gNorm = g / 255;
    const bNorm = b / 255;

    const max = Math.max(rNorm, gNorm, bNorm);
    const min = Math.min(rNorm, gNorm, bNorm);
    const delta = max - min;

    // Calculate Hue (0 - 360)
    let h = 0;
    if (delta !== 0) {
        if (max === rNorm) {
            h = ((gNorm - bNorm) / delta) % 6;
        } else if (max === gNorm) {
            h = (bNorm - rNorm) / delta + 2;
        } else {
            h = (rNorm - gNorm) / delta + 4;
        }
        h = Math.round(h * 60);
        if (h < 0) h += 360;
    }

    // Calculate Saturation (0 - 100)
    const s = max === 0 ? 0 : (delta / max) * 100;

    // Calculate Value (0 - 100)
    const v = max * 100;

    const hsv = { h, s, v };

    // 2. Apply your "Perfect" scanning logic
    // White: High brightness, very low color saturation
    if (hsv.v > 80 && hsv.s < 20) return "W"; 
    
    // Colored Faces: Must have minimum brightness and color intensity
    if (hsv.v > 30 && hsv.s > 30) { 
        if (hsv.h < 25 || hsv.h > 330) return "R"; // Red 
        if (hsv.h < 50) return "O";                // Orange 
        if (hsv.h < 90) return "Y";                // Yellow 
        if (hsv.h < 160) return "G";               // Green 
        if (hsv.h < 260) return "B";               // Blue 
    }

    return 'X'; // Default for unrecognized/black
}
const processFace = () => {
    if (webcamFeed.videoWidth === 0) {
        const colors = ['W', 'R', 'G', 'B', 'Y', 'O'];
        return Array(9).fill().map(() => colors[Math.floor(Math.random() * colors.length)]); 
    }
    
    const faceColors = [];
    const points = getDetectionPoints(webcamFeed.videoWidth, webcamFeed.videoHeight);
    
    points.forEach((point) => {
        const [r, g, b] = getAverageColor(point.x, point.y, 5);
        const colorCode = classifyColor(r, g, b);
        faceColors.push(colorCode);
    });
    
    //const expectedCenter = CUBE_COLORS[SCAN_ORDER[currentFaceIndex]].code;
    //faceColors[4] = expectedCenter;
    
    console.log(`[CV] Detected RGBs (Sampled) for ${SCAN_ORDER[currentFaceIndex]}. Colors:`, faceColors);
    return faceColors;
};

// --- END CV IMPLEMENTATION FUNCTIONS ---


const initCamera = async () => {
    if (stream) return;
    try {
        stream = await navigator.mediaDevices.getUserMedia({ 
            video: { 
                facingMode: "environment"
            } 
        });
        webcamFeed.srcObject = stream;
        webcamFeed.onloadedmetadata = () => {
            webcamFeed.play();
            statusMessage.textContent = 'Camera ready. Align the UP face.';
            startScanBtn.disabled = true;
            captureFaceBtn.disabled = false;
            
            detectionCanvas.width = webcamFeed.videoWidth;
            detectionCanvas.height = webcamFeed.videoHeight;

            startDrawingOverlay();
        };
    } catch (err) {
        console.error("Error accessing camera:", err);
        statusMessage.textContent = 'ERROR: Could not access camera. Please check permissions.';
        startScanBtn.disabled = false;
    }
};

const startDrawingOverlay = () => {
    const ctx = detectionCanvas.getContext('2d');
    const draw = () => {
        if (!webcamFeed.paused && !webcamFeed.ended) {
            // CRITICAL: Update canvas size to match visual display size
            const rect = webcamFeed.getBoundingClientRect();
            detectionCanvas.width = rect.width;
            detectionCanvas.height = rect.height;

            const points = getDetectionPoints(rect.width, rect.height);
            drawCVOverlay(ctx, rect.width, rect.height, points);
            requestAnimationFrame(draw);
        }
    };
    draw();
};

/**
 * Renders the 3x3 sticker preview for a face and sets up the click listeners if in editing mode.
 */
const updateFaceStatusPanel = (faceCode, colors, isCaptured = true) => {
    const facePreview = document.getElementById(`face-preview-${faceCode}`);
    if (!facePreview) return;

    facePreview.innerHTML = '';
    facePreview.classList.add(isCaptured ? 'captured' : 'unscanned');
    
    colors.forEach((colorCode, index) => {
        const colorEntry = Object.keys(CUBE_COLORS).find(key => CUBE_COLORS[key].code === colorCode);
        const colorClass = colorEntry ? CUBE_COLORS[colorEntry].class : 'color-U';

        const sticker = document.createElement('div');
        sticker.classList.add('cube-sticker', colorClass);
        sticker.setAttribute('data-face', faceCode);
        sticker.setAttribute('data-index', index);
        
        // Only add click listener if we are in manual editing mode (FR-7.2)
        if (isEditingMode) {
            sticker.addEventListener('click', handleStickerEditClick);
        }
        
        facePreview.appendChild(sticker);
    });

    cubeState[faceCode] = colors;
    
    const reScanBtn = facePreview.nextElementSibling;
    if (reScanBtn) reScanBtn.style.display = 'block';
};

const handleCaptureFace = () => {
    const faceCode = SCAN_ORDER[currentFaceIndex];
    const detectedColors = processFace();

    updateFaceStatusPanel(faceCode, detectedColors);
    faceCapturedCount++;

    currentFaceIndex++;

    if (currentFaceIndex < SCAN_ORDER.length) {
        const nextFaceCode = SCAN_ORDER[currentFaceIndex];
        currentFaceDisplay.textContent = `${nextFaceCode} (${CUBE_COLORS[nextFaceCode].name})`;
        statusMessage.textContent = `Captured ${faceCode}. Align the ${nextFaceCode} face and press Capture.`;
        
    } else {
        // Scanning Complete -> Enter Editing Mode (FR-7.2)
        currentFaceDisplay.textContent = 'All Faces Scanned! (Ready for Adjustment)';
        statusMessage.textContent = 'Scan Complete. Check colors and make manual adjustments if necessary.';
        captureFaceBtn.disabled = true;
        getSolutionBtn.disabled = false;
        
        if (stream) {
             stream.getTracks().forEach(track => track.stop());
             stream = null;
        }
        
        enterEditingMode();
    }
};

// --- NEW MANUAL EDITING FUNCTIONS (FR-7.2) ---

const enterEditingMode = () => {
    isEditingMode = true;
    postScanEditor.style.display = 'block';
    
    // Re-render the status panel stickers with click listeners enabled
    SCAN_ORDER.forEach(faceCode => {
        updateFaceStatusPanel(faceCode, cubeState[faceCode], true);
    });
};

const handleColorButtonClick = (e) => {
    const btn = e.target;
    const colorCode = btn.getAttribute('data-color');
    activeColorCode = colorCode;

    // Visual highlight
    document.querySelectorAll('#colorButtons .color-picker-btn').forEach(b => {
        b.classList.remove('active-color');
    });
    btn.classList.add('active-color');
};

const handleStickerEditClick = (e) => {
    if (!isEditingMode) return;
    
    const sticker = e.target;
    const faceCode = sticker.getAttribute('data-face');
    const index = parseInt(sticker.getAttribute('data-index'));

    // 1. Find current color class to be replaced
    let currentColorClass = Array.from(sticker.classList).find(c => c.startsWith('color-'));
    
    // 2. Determine the new color class based on the activeColorCode
    const newColorClassKey = Object.keys(CUBE_COLORS).find(key => CUBE_COLORS[key].code === activeColorCode);
    const newColorClass = CUBE_COLORS[newColorClassKey].class;

    // 3. Apply the new color class and update global state
    sticker.classList.replace(currentColorClass, newColorClass);
    cubeState[faceCode][index] = activeColorCode;

    // 4. Disable solve button until re-validation
    getSolutionBtn.disabled = true;
    validateManualScanBtn.textContent = 'Validation Required';
    validateManualScanBtn.classList.remove('btn-success');
    validateManualScanBtn.classList.add('btn-warning');
};

const validateManualScan = () => {
    // 1. Collect all stickers from all faces
    const allStickers = Object.values(cubeState).flat();
    
    // 2. Count occurrences of each color
    const counts = {};
    ['W', 'R', 'G', 'B', 'Y', 'O'].forEach(c => counts[c] = 0);
    
    allStickers.forEach(color => {
        if (counts[color] !== undefined) counts[color]++;
    });

    // 3. Check if every color has exactly 9 stickers
    const isCountValid = Object.values(counts).every(count => count === 9);
    
    // 4. Check if centers are correct (Optional but recommended)
    let centersValid = true;
    SCAN_ORDER.forEach(face => {
        if (cubeState[face][4] !== CUBE_COLORS[face].code) {
            centersValid = false;
        }
    });

    if (isCountValid && centersValid) {
        validateManualScanBtn.textContent = 'Validation Successful!';
        validateManualScanBtn.className = 'btn btn-success'; // assuming Bootstrap or similar
        getSolutionBtn.disabled = false;
        statusMessage.textContent = 'Cube is valid. Ready to solve!';
    } else {
        let errorMsg = !isCountValid ? 'Each color must have 9 stickers.' : 'Face centers are incorrect.';
        console.error("Validation Failed:", counts);
        validateManualScanBtn.textContent = 'Validation Failed';
        validateManualScanBtn.className = 'btn btn-danger';
        statusMessage.textContent = `Error: ${errorMsg} (W:${counts.W}, R:${counts.R}, G:${counts.G}, B:${counts.B}, Y:${counts.Y}, O:${counts.O})`;
        getSolutionBtn.disabled = true;
    }
};
// --- END NEW MANUAL EDITING FUNCTIONS ---


const handleSolve = () => {
    const stateString = getCubeStateString();
    solveCube(stateString, 'solutionMoves');
};

const resetScan = () => {
    currentFaceIndex = 0;
    faceCapturedCount = 0;
    isEditingMode = false; // Exit editing mode
    postScanEditor.style.display = 'none'; // Hide editor
    
    CUBE_FACES.forEach(face => {
        cubeState[face] = Array(9).fill(CUBE_COLORS[face].code);
        updateFaceStatusPanel(face, cubeState[face], false);
    });
    
    currentFaceDisplay.textContent = 'UP (White)';
    statusMessage.textContent = 'Awaiting camera permissions...';
    getSolutionBtn.disabled = true;
    captureFaceBtn.disabled = true;
    startScanBtn.disabled = false;
    document.getElementById('solution-output').style.display = 'none';
    
    // Reset validation button state
    validateManualScanBtn.textContent = 'Validate & Re-check Colors';
    validateManualScanBtn.classList.remove('btn-success');
    validateManualScanBtn.classList.add('btn-warning');

    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
    }
};

// --- EVENT LISTENERS ---

document.addEventListener('DOMContentLoaded', () => {
    // Initialize panels
    CUBE_FACES.forEach(face => {
        updateFaceStatusPanel(face, cubeState[face], false);
    });
    
    // --- NEW: Attach listeners to the color buttons ---
    document.querySelectorAll('#colorButtons .color-picker-btn').forEach(button => {
        button.addEventListener('click', handleColorButtonClick);
    });
    // Set default active color
    document.querySelector('.color-picker-btn[data-color="W"]').classList.add('active-color');
    // --------------------------------------------------------
    
    startScanBtn.addEventListener('click', initCamera);
    captureFaceBtn.addEventListener('click', handleCaptureFace);
    getSolutionBtn.addEventListener('click', handleSolve);
    document.getElementById('resetScanBtn').addEventListener('click', resetScan);
    
    // NEW EDITING BUTTON LISTENERS (FR-7.2)
    validateManualScanBtn.addEventListener('click', validateManualScan);
    document.getElementById('rescanAllBtn').addEventListener('click', resetScan); // Same as Reset All

    // Event delegation for re-scan buttons (re-enters scan flow)
    document.getElementById('cube-status-panel').addEventListener('click', (e) => {
        if (e.target.classList.contains('re-scan-btn')) {
            const faceCode = e.target.getAttribute('data-face');
            currentFaceIndex = SCAN_ORDER.indexOf(faceCode);
            currentFaceDisplay.textContent = `${faceCode} (${CUBE_COLORS[faceCode].name})`;
            statusMessage.textContent = `Re-scan selected. Align the ${faceCode} face and press Capture.`;
            captureFaceBtn.disabled = false;
            getSolutionBtn.disabled = true; 
            isEditingMode = false; // Exit editing mode
            postScanEditor.style.display = 'none';
            if (!stream) initCamera();
        }
    });

    if (webcamFeed.readyState >= 3) {
        webcamFeed.onloadedmetadata();
    }
});