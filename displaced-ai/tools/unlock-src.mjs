#!/usr/bin/env node
// Restore src/ from source.tar.gz.enc:  DAI_PASSWORD='…' node tools/unlock-src.mjs
import { webcrypto as crypto } from 'node:crypto';
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PASS = process.env.DAI_PASSWORD;
if (!PASS) { console.error('Set DAI_PASSWORD'); process.exit(1); }
const buf = readFileSync(join(ROOT, 'source.tar.gz.enc'));
if (buf.subarray(0, 4).toString() !== 'DAI1') throw new Error('not a Displacement Machine source archive');
const salt = buf.subarray(4, 20), iv = buf.subarray(20, 32), ct = buf.subarray(32);
const m = await crypto.subtle.importKey('raw', new TextEncoder().encode(PASS), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, m, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
const tar = Buffer.from(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct));
mkdirSync(join(ROOT, 'src'), { recursive: true });
execFileSync('tar', ['-xzf', '-', '-C', join(ROOT, 'src')], { input: tar });
console.log('src/ restored (copy videos/ and the walkthrough’s assets/ and vendor/ back in separately)');
