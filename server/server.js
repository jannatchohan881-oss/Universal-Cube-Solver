/* server/server.js - Fixed for cube-solver integration */

const express = require('express');
const path = require('path');
const fs = require('fs');
const os = require('os');
const chalk = require('chalk');

// FIX 1: Import the renamed function from your updated solverLogic.js
const { solveCube } = require('./solverLogic'); 

const app = express();

// --- Configuration Loading ---
const CONFIG_PATH = path.join(__dirname, 'config.json');

fs.readFile(CONFIG_PATH, 'utf8', (err, data) => {
    if (err) {
        console.error(chalk.red.inverse(`FATAL: Failed to read config file:`), err.message);
        startServer(3000); 
        return;
    }
    try {
        const config = JSON.parse(data);
        startServer(config.port || 3000);
    } catch (parseError) {
        console.error(chalk.red.inverse('FATAL: Failed to parse config.json:'), parseError.message);
        startServer(3000);
    }
});

app.use(express.json()); 
app.use(express.static(path.join(__dirname, '../public'))); 

// --- API Endpoint: /api/solve ---
app.post('/api/solve', (req, res) => {
    const cubeState = req.body.cube;

    // Validation
    if (!cubeState || typeof cubeState !== 'string' || cubeState.length !== 54) {
        console.warn(chalk.yellow(`[API] Invalid cube state received.`));
        return res.status(400).json({ error: 'Invalid or missing 54-character cube state string.' });
    }

    try {
        // FIX 2: Call the correct function name (solveCube)
        const solution = solveCube(cubeState);

        // Check if the solver returned an error string
        if (solution.includes('ERROR')) {
            console.error(chalk.red(`[SOLVER] Failed: ${solution}`));
            return res.status(422).json({ error: 'Cube state is valid but unsolvable.' });
        }

        console.log(chalk.green(`[SOLVER] Solution generated. Length: ${solution.split(' ').length} moves.`));
        
        res.json({
            status: 'solved',
            solution: solution // e.g., "R U R' F2 ..."
        });

    } catch (error) {
        console.error(chalk.red(`[SERVER] Unhandled error during solving:`), error.message);
        res.status(500).json({ error: 'Internal server error during solution calculation.' });
    }
});

const startServer = (port) => {
    const HOST = '0.0.0.0'; 
    app.listen(port, HOST, () => {
        const freeMemory = (os.freemem() / 1024 / 1024).toFixed(2);
        console.log(chalk.cyan.bold('--- Universal Cube Solver Server Status ---'));
        console.log(chalk.green(`✅ Server running at http://localhost:${port}`));
        console.log(chalk.blue(`Memory: Free ${freeMemory} MB`));
        console.log(chalk.cyan('--------------------------------------------'));
    });
};
