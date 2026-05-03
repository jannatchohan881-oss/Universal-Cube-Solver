/* public/js/manual.js - Manual Input and Validation Logic (FR-7.1) */

const faces = ['U', 'L', 'F', 'R', 'B', 'D'];
const colorCodes = ['W', 'R', 'G', 'B', 'Y', 'O']; // White, Red, Green, Blue, Yellow, Orange

const solveManualBtn = document.getElementById('solveManualBtn');
const validateManualBtn = document.getElementById('validateManualBtn');
const manualStatus = document.getElementById('manual-status');

// --- NEW STATE VARIABLE ---
let activeColorCode = 'W'; // Default active color is White

/**
 * Generates the 3x3 grid stickers for a single face.
 */
const generateFaceGrid = (faceCode) => {
    const faceElement = document.getElementById(`face-${faceCode}`);
    if (!faceElement) return;

    faceElement.innerHTML = '';
    
    for (let i = 0; i < 9; i++) {
        const sticker = document.createElement('div');
        sticker.classList.add('cube-sticker');
        sticker.setAttribute('data-face', faceCode);
        sticker.setAttribute('data-index', i);
        
        // Initialize with the color code from the global state
        const initialColorCode = cubeState[faceCode][i];
        const initialColorClass = CUBE_COLORS[Object.keys(CUBE_COLORS).find(key => CUBE_COLORS[key].code === initialColorCode)].class;
        sticker.classList.add(initialColorClass);
        
        // Add click listener for color setting (NEW LOGIC)
        sticker.addEventListener('click', handleStickerClick);
        
        faceElement.appendChild(sticker);
    }
};

/**
 * Handles setting the color of a sticker to the currently active color.
 * (Replaces the old cycling logic)
 */
const handleStickerClick = (e) => {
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

    // 4. Reset validation/solve buttons
    solveManualBtn.disabled = true;
    validateManualBtn.disabled = false;
    manualStatus.textContent = 'Cube modified. Please click "Validate Colors" before solving.';
};

/**
 * Handles setting the active color when a button in the color picker is clicked.
 */
const handleColorButtonClick = (e) => {
    const btn = e.target;
    const colorCode = btn.getAttribute('data-color');
    
    // 1. Update the global active state
    activeColorCode = colorCode;

    // 2. Visually highlight the active button
    document.querySelectorAll('#colorButtons .color-picker-btn').forEach(b => {
        b.classList.remove('active-color');
    });
    btn.classList.add('active-color');
    
    manualStatus.textContent = `Active color set to ${CUBE_COLORS[Object.keys(CUBE_COLORS).find(key => CUBE_COLORS[key].code === activeColorCode)].name}. Click a sticker to apply.`;
};


/**
 * Validates the current cube state (e.g., checks for 9 of each color).
 * @returns {boolean} True if state is valid, false otherwise.
 */
const validateCubeState = () => {
    const totalColors = {};
    let allValid = true;

    // 1. Count total stickers of each color
    for (const face of faces) {
        for (const colorCode of cubeState[face]) {
            totalColors[colorCode] = (totalColors[colorCode] || 0) + 1;
        }
    }

    // 2. Check if there are exactly 9 of each color
    for (const color of colorCodes) {
        if (totalColors[color] !== 9) {
            manualStatus.innerHTML = `<span class="text-danger">Error: Invalid count for ${color} (${CUBE_COLORS[Object.keys(CUBE_COLORS).find(key => CUBE_COLORS[key].code === color)].name}). Found ${totalColors[color]}, expected 9.</span>`;
            allValid = false;
            break;
        }
    }
    
    // 3. (Advanced, but critical) Check center piece integrity 
    // This check ensures center colors are correctly oriented
    if (allValid) {
        if (
            (cubeState.U[4] === 'W' && cubeState.D[4] === 'Y') && 
            (cubeState.F[4] === 'G' && cubeState.B[4] === 'B') && 
            (cubeState.L[4] === 'O' && cubeState.R[4] === 'R')
        ) {
            manualStatus.innerHTML = '<span class="text-success">Validation Successful. Cube state is ready for solving!</span>';
            validateManualBtn.disabled = true;
            solveManualBtn.disabled = false;
            return true;
        } else {
             manualStatus.innerHTML = '<span class="text-danger">Error: Center piece integrity check failed. Cube centers must match the standard color scheme (e.g., W opposite Y, G opposite B, O opposite R).</span>';
             allValid = false;
        }
    }

    return allValid;
};

// --- EVENT LISTENERS ---

document.addEventListener('DOMContentLoaded', () => {
    // Generate all 6 face grids
    faces.forEach(generateFaceGrid);
    
    // --- NEW: Attach event listeners to the color buttons ---
    document.querySelectorAll('#colorButtons .color-picker-btn').forEach(button => {
        button.addEventListener('click', handleColorButtonClick);
    });

    // Manually activate the default color (White)
    document.querySelector('.color-picker-btn[data-color="W"]').classList.add('active-color');
    // --------------------------------------------------------

    // Manual Solve Flow
    validateManualBtn.addEventListener('click', validateCubeState);
    // Update this specific block in your manual.js
  solveManualBtn.addEventListener('click', async () => {
        const stateString = getCubeStateString(); 
        const solutionMovesContainer = document.getElementById('manualSolutionMoves');
        const solutionOutputWrapper = document.getElementById('manual-solution-output');
        
        manualStatus.innerHTML = '<span class="text-info">Calculating numbered solution...</span>';
        solveManualBtn.disabled = true;

        try {
            const response = await fetch('/api/solve', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cube: stateString })
            });

            const data = await response.json();
            solutionOutputWrapper.style.display = 'block';

            if (data.solution === "SOLVED") {
                manualStatus.innerHTML = '<span class="text-success"> Already Solved!</span>';
                solutionMovesContainer.innerHTML = 'The cube is already solved.';
            } else if (data.error) {
                manualStatus.innerHTML = `<span class="text-danger">Error: ${data.error}</span>`;
                solutionMovesContainer.innerHTML = 'Could not calculate solution.';
            } else {
                manualStatus.innerHTML = '<span class="text-success">Solution Found!</span>';
                
                // --- NUMBERED SOLUTION LOGIC ---
                // 1. Split the string by spaces to get individual moves
                const moveArray = data.solution.trim().split(/\s+/);
                
                // 2. Map moves into numbered list items
                let numberedListHtml = '<ol class="mt-2" style="column-count: 2; padding-left: 20px;">';
                moveArray.forEach(move => {
                    numberedListHtml += `<li class="mb-1" style="font-weight: bold; font-size: 1.1rem;">${move}</li>`;
                });
                numberedListHtml += '</ol>';

                // 3. Inject the HTML
                solutionMovesContainer.innerHTML = numberedListHtml;
            }
        } catch (err) {
            console.error("Fetch error:", err);
            manualStatus.innerHTML = '<span class="text-danger">Server error.</span>';
        } finally {
            solveManualBtn.disabled = false;
        }
    });
    // Initial state check
    manualStatus.textContent = 'Default solved state loaded. Select a color above and click on stickers to edit.';
});
