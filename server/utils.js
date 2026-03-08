import chalk from 'chalk';
import fs from 'fs';
import { CONFIG } from './config.js';

// 日志级别定义
const LOG_LEVELS = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3
};

// 当前日志级别
const LOG_LEVEL = LOG_LEVELS[CONFIG.LOG_LEVEL] || LOG_LEVELS.info;

let _logListener = null;

export function setLogListener(fn) {
    _logListener = fn;
}

export function clearLogListener() {
    _logListener = null;
}

export function log(level, ...args) {
    const icons = {
        debug: chalk.gray('🔍'),
        info: chalk.blue('ℹ️'),
        warn: chalk.yellow('⚠️'),
        error: chalk.red('❌'),
        success: chalk.green('✅'),
    };

    if (LOG_LEVELS[level] >= LOG_LEVEL) {
        const icon = icons[level] || '';

        if (level === 'error') {
            console.error(icon, chalk.red(...args));
        } else if (level === 'warn') {
            console.warn(icon, chalk.yellow(...args));
        } else if (level === 'success') {
            console.log(icon, chalk.green(...args));
        } else if (level === 'info') {
            console.log(icon, chalk.blue(...args));
        } else {
            console.log(icon, ...args);
        }

        if (_logListener) {
            try { _logListener(level, args.join(' ')); } catch (_) {}
        }
    }
}

/**
 * Reads and parses a JSON file
 * @param {string} filepath - Path to the JSON file
 * @returns {Object} Parsed JSON data
 */
export function readJSON(filepath) {
    try {
        const rawData = fs.readFileSync(filepath, 'utf8');
        return JSON.parse(rawData);
    } catch (error) {
        log('error', `Error reading JSON file ${filepath}:`, error.message);
        if (CONFIG.debug) {
            console.error(error);
        }
        return null;
    }
}

/**
 * Writes data to a JSON file
 * @param {string} filepath - Path to the JSON file
 * @param {Object} data - Data to write
 */
export function writeJSON(filepath, data) {
    try {
        fs.writeFileSync(filepath, JSON.stringify(data, null, 2));
    } catch (error) {
        log('error', `Error writing JSON file ${filepath}:`, error.message);
        if (CONFIG.debug) {
            console.error(error);
        }
    }
}
