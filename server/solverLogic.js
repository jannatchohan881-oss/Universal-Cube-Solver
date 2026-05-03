// server/solverLogic.js
const solver = require('cube-solver');

const solveCube = (cubeState) => {
    try {
        console.log(`[SERVER] Received Scanned Colors: ${cubeState}`);

        // 1. Map colors (W, R, G, Y, O, B) to Face Positions (U, R, F, D, L, B)
        const colorMap = {
            'W': 'U', 'R': 'R', 'G': 'F', 
            'Y': 'D', 'O': 'L', 'B': 'B'
        };

        const faceletString = cubeState.split('').map(char => colorMap[char] || char).join('');
        console.log(`[SERVER] Converted to Facelets: ${faceletString}`);

        // 2. CHECK IF SOLVED: Standard solved string for Kociemba notation
        const solvedPattern = "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB";
        
        if (faceletString === solvedPattern) {
            console.log("[SERVER] Cube is already solved.");
            return "SOLVED"; 
        }

        // 3. Execute Solver Logic
        const solve = (typeof solver === 'function') ? solver : solver.solve;

        if (typeof solve !== 'function') {
            throw new Error("Library import failed: solver is not a function");
        }

        const result = solve(faceletString);

        // If result is empty string or null, it's also considered solved by the algorithm
        if (result === "" || !result) return 'SOLVED';
        
        return result;

    } catch (error) {
        console.error("Solver Logic Crash:", error.message);
        return 'ERROR';
    }
};

module.exports = { solveCube };