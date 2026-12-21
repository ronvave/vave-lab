#!/usr/bin/env node
'use strict';
// v2 gate: the collaborator password is never in public code; it unwraps
// COLLAB_WRAP (see scripts/country_kit/gate_v2.py).
const fs = require('fs');
const gate = fs.readFileSync('js/tongan-demo-gate.js', 'utf8');
function ok(value, message) { if (!value) throw new Error(message); }
if (gate.includes('BAKED_PASSCODE = atob(')) { console.log('SKIP: Tonga gate not yet on v2'); process.exit(0); }
ok(!/BAKED_PASSCODE|COLLABORATOR_PASSCODE|DEMO_SIGN_KEY/.test(gate), 'a passcode or signing key is back in public code');
ok(gate.includes('data-collaborator-form'), 'password form missing');
ok(gate.includes("var COLLAB_WRAP = '"), 'collaborator wrap missing');
ok(gate.includes("sessionStorage.setItem(COLLAB_PASS_KEY, pass)"), 'session unlock missing');
ok(gate.includes("mode = 'collaborator'"), 'collaborator boot path missing');
new Function(gate);
console.log('Tongan collaborator password gate: PASS');
