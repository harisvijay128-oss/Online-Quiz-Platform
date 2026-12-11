// Zero-dependency script to generate js/config.js from .env
// Usage: node scripts/sync-env.js

const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const envPath = path.join(rootDir, '.env');
const configPath = path.join(rootDir, 'js', 'config.js');

const env = { ...process.env };
if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const eqIdx = line.indexOf('=');
        if (eqIdx === -1) continue;
        const key = line.slice(0, eqIdx).trim();
        let val = line.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
        }
        env[key] = val;
    }
}

const requiredKeys = [
    'FIREBASE_API_KEY',
    'FIREBASE_AUTH_DOMAIN',
    'FIREBASE_PROJECT_ID',
    'FIREBASE_STORAGE_BUCKET',
    'FIREBASE_MESSAGING_SENDER_ID',
    'FIREBASE_APP_ID'
];

const missing = requiredKeys.filter(k => !env[k]);
if (missing.length > 0) {
    console.error('Error: Missing required keys in .env:', missing.join(', '));
    process.exit(1);
}

const configObj = {
    apiKey: env.FIREBASE_API_KEY,
    authDomain: env.FIREBASE_AUTH_DOMAIN,
    projectId: env.FIREBASE_PROJECT_ID,
    storageBucket: env.FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.FIREBASE_MESSAGING_SENDER_ID,
    appId: env.FIREBASE_APP_ID
};

if (env.FIREBASE_MEASUREMENT_ID) {
    configObj.measurementId = env.FIREBASE_MEASUREMENT_ID;
}

const output = `// AUTO-GENERATED from .env by scripts/sync-env.js — do not edit or commit directly.\nconst FIREBASE_CONFIG = ${JSON.stringify(configObj, null, 4)};\n`;

fs.writeFileSync(configPath, output, 'utf8');
console.log('Synced js/config.js from .env successfully.');
