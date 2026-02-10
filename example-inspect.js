/**
 * Standalone test script for checking CS2 item inspection data.
 *
 * This script is NOT part of the library - it's a standalone utility for debugging
 * and verifying inspection responses from the Game Coordinator.
 *
 * Prerequisites:
 *   - Steam account credentials
 *   - CS2 must be owned on the account
 *
 * Usage:
 *   node example-inspect.js "steam://rungame/730/..."
 *   node example-inspect.js <owner_steamid> <assetid> <d_param>
 *
 * Example:
 *   node example-inspect.js "steam://rungame/730/76561202255233023/+csgo_econ_action_preview%20S76561198000000000A12345678901D12345678901234567"
 *
 * Output includes:
 *   - Full raw JSON response from GC
 *   - Key fields: defindex, paintindex, paintseed, paintwear
 *   - Stickers array (if present)
 *   - Keychains array (if present) - includes wrapped_sticker for sticker slabs
 */

const SteamUser = require('steam-user');
const GlobalOffensive = require('./index.js');
const readline = require('readline');

const client = new SteamUser();
const csgo = new GlobalOffensive(client);

// Parse inspect link or individual params
let owner, assetid, d;

if (process.argv[2]?.startsWith('steam://')) {
    const link = process.argv[2];
    const match = link.match(/[SM](\d+)A(\d+)D(\d+)/);
    if (match) {
        owner = match[1];
        assetid = match[2];
        d = match[3];
    } else {
        console.error('Invalid inspect link format');
        process.exit(1);
    }
} else if (process.argv.length >= 5) {
    owner = process.argv[2];
    assetid = process.argv[3];
    d = process.argv[4];
} else {
    console.log('Standalone test script for checking CS2 item inspection data.\n');
    console.log('Usage:');
    console.log('  node example-inspect.js "steam://rungame/730/..."');
    console.log('  node example-inspect.js <owner_steamid> <assetid> <d_param>');
    console.log('\nGet inspect links from Steam inventory or market listings.');
    process.exit(1);
}

console.log(`\nWill inspect: owner=${owner}, assetid=${assetid}, d=${d}\n`);

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

// Get credentials
rl.question('Steam username: ', (username) => {
    rl.question('Steam password: ', (password) => {
        rl.close();

        console.log('\nLogging in...');

        client.logOn({
            accountName: username,
            password: password
        });
    });
});

client.on('steamGuard', (domain, callback) => {
    const rl2 = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    const prompt = domain
        ? `Steam Guard code (sent to ${domain}): `
        : 'Steam Guard mobile code: ';

    rl2.question(prompt, (code) => {
        rl2.close();
        callback(code);
    });
});

client.on('loggedOn', () => {
    console.log('Logged into Steam! Launching CS2...');
    client.gamesPlayed([730]);
});

client.on('error', (err) => {
    console.error('Steam error:', err);
    process.exit(1);
});

csgo.on('connectedToGC', () => {
    console.log('Connected to CS2 GC!');
    console.log('Inspecting item...\n');

    csgo.inspectItem(owner, assetid, d, (item) => {
        console.log('='.repeat(60));
        console.log('RAW INSPECTION RESPONSE:');
        console.log('='.repeat(60));
        console.log(JSON.stringify(item, null, 2));
        console.log('='.repeat(60));

        // Highlight important fields
        console.log('\n--- KEY FIELDS ---');
        console.log('defindex:', item.defindex);
        console.log('paintindex:', item.paintindex);
        console.log('paintseed:', item.paintseed);
        console.log('paintwear:', item.paintwear);

        if (item.stickers?.length) {
            console.log('\nstickers:', JSON.stringify(item.stickers, null, 2));
        }

        if (item.keychains?.length) {
            console.log('\nkeychains:', JSON.stringify(item.keychains, null, 2));
        }

        console.log('\n--- END ---');

        // Exit after inspection
        setTimeout(() => {
            client.logOff();
            process.exit(0);
        }, 1000);
    });
});

csgo.on('inspectItemTimedOut', (assetid) => {
    console.error('Inspection timed out for asset:', assetid);
    client.logOff();
    process.exit(1);
});

// Timeout for GC connection (5 minutes)
setTimeout(() => {
    if (!csgo.haveGCSession) {
        console.error('Failed to connect to CS2 GC within 5 minutes');
        client.logOff();
        process.exit(1);
    }
}, 5 * 60 * 1000);
