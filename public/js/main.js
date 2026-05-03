/* public/js/main.js - Shared Front-end Logic, Utilities, and API Communication (FR-3) */

// Constants for Cube Faces and Colors
const CUBE_FACES = ['U', 'L', 'F', 'R', 'B', 'D'];
const CUBE_COLORS = {
    U: { code: 'W', name: 'White', class: 'color-U' },
    L: { code: 'O', name: 'Orange', class: 'color-L' },
    F: { code: 'G', name: 'Green', class: 'color-F' },
    R: { code: 'R', name: 'Red', class: 'color-R' },
    B: { code: 'B', name: 'Blue', class: 'color-B' },
    D: { code: 'Y', name: 'Yellow', class: 'color-D' }
};

// Global state object for the cube (54 stickers)
// Initialized with a solved state (W-White, O-Orange, etc.)
let cubeState = {
    U: Array(9).fill(CUBE_COLORS.U.code),
    L: Array(9).fill(CUBE_COLORS.L.code),
    F: Array(9).fill(CUBE_COLORS.F.code),
    R: Array(9).fill(CUBE_COLORS.R.code),
    B: Array(9).fill(CUBE_COLORS.B.code),
    D: Array(9).fill(CUBE_COLORS.D.code),
};

// Helper function to convert the 54-char string into a clear, numbered list (FR-5)
const renderSolution = (solutionString, outputElementId) => {
    const outputElement = document.getElementById(outputElementId);
    
    if (!outputElement) {
        console.error(`Solution output element #${outputElementId} not found.`);
        return;
    }

    if (solutionString === 'ERROR') {
        outputElement.innerHTML = '<span class="text-danger">Error: Invalid cube state detected. Please check your input.</span>';
        return;
    }

    // Solution moves are typically space-separated (e.g., "R U R' U'")
    const moves = solutionString.trim().split(/\s+/);
    
    let html = '<ol>';
    moves.forEach((move, index) => {
        // Highlight the move type for clarity (FR-6)
        let formattedMove = move;
        if (move.includes('2')) {
            formattedMove = `<strong style="color:var(--color-cube-red);">${move}</strong>`;
        } else if (move.includes("'")) {
            formattedMove = `<strong style="color:var(--color-cube-blue);">${move}</strong>`;
        } else {
             formattedMove = `<strong style="color:var(--color-cube-green);">${move}</strong>`;
        }

        html += `<li>${formattedMove}</li>`;
    });
    html += '</ol>';

    outputElement.innerHTML = html;
    // Show the solution box
    const solutionBox = outputElement.closest('.card');
    if (solutionBox) {
        solutionBox.style.display = 'block';
    }
};

// Function to concatenate the cube state into the 54-character Kociemba string
// Order is typically U, R, F, D, L, B
const getCubeStateString = () => {
    // The standard string format is typically URRFFDLLBB, but Kociemba solver requires: 
    // U (9), R (9), F (9), D (9), L (9), B (9)
    return cubeState.U.join('') + 
           cubeState.R.join('') + 
           cubeState.F.join('') + 
           cubeState.D.join('') + 
           cubeState.L.join('') + 
           cubeState.B.join('');
};

/**
 * Sends the cube state to the Node.js backend for solving (FR-3, FR-4)
 * @param {string} cubeStateString - The 54-character representation of the cube state.
 * @param {string} outputElementId - The DOM ID where the solution should be rendered.
 */
const solveCube = async (cubeStateString, outputElementId) => {
    const solveBtn = document.getElementById(outputElementId === 'solutionMoves' ? 'getSolutionBtn' : 'solveManualBtn');
    const originalText = solveBtn ? solveBtn.textContent : '';
    if (solveBtn) {
        solveBtn.textContent = 'Solving... Please wait.';
        solveBtn.disabled = true;
    }

    try {
        const response = await fetch('/api/solve', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ cube: cubeStateString }),
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || `HTTP error! Status: ${response.status}`);
        }

        const data = await response.json();
        
        if (data.solution) {
            renderSolution(data.solution, outputElementId);
        } else {
            renderSolution('ERROR', outputElementId);
        }

    } catch (error) {
        console.error('Solve API Error:', error);
        alert(`Failed to solve cube: ${error.message}.`);
        renderSolution('ERROR', outputElementId);
    } finally {
        if (solveBtn) {
            solveBtn.textContent = originalText;
            // Re-enable only if it was a valid state submission, otherwise manual/scanner logic should handle enabling
            if (outputElementId === 'manualSolutionMoves') {
                const validateBtn = document.getElementById('validateManualBtn');
                if (validateBtn.disabled) solveBtn.disabled = false;
            } else {
                 solveBtn.disabled = false;
            }
        }
    }
};

// Initialization check for pages that use shared logic
document.addEventListener('DOMContentLoaded', () => {
    // Logic can be extended here if needed
});