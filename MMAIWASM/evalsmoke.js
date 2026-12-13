// Smoke test for getAIMoveEval. Usage: node evalsmoke.js /abs/path/ai.js
const fs = require('fs');
const path = require('path');
const aiJs = process.argv[2];
const tmp = path.join(path.dirname(aiJs), '.evalsmoke_ai.js');

global.__EVAL_M = {
  onRuntimeInitialized: () => {
    const M = global.__EVAL_M;
    const run = (moves, level, book) => {
      const ptr = M._malloc(moves.length * 4);
      const out = M._malloc(4);
      M.HEAPU8.set(new Uint8Array(new Int32Array(moves).buffer), ptr);
      M.HEAPU8.set(new Uint8Array(4), out);
      const mv = M.ccall('getAIMoveEval', 'number',
        ['number', 'number', 'number', 'number', 'number', 'number'],
        [1, level, book, ptr, moves.length, out]);
      const score = new Int32Array(M.HEAPU8.buffer.slice(out, out + 4))[0];
      M._free(ptr); M._free(out);
      return { mv, score };
    };
    const plain = (moves, level, book) => {
      const ptr = M._malloc(moves.length * 4);
      M.HEAPU8.set(new Uint8Array(new Int32Array(moves).buffer), ptr);
      const mv = M.ccall('getAIMove', 'number',
        ['number', 'number', 'number', 'number', 'number'],
        [1, level, book, ptr, moves.length]);
      M._free(ptr);
      return mv;
    };
    const fail = (name, info) => {
      try { fs.unlinkSync(tmp); } catch (e) {}
      console.log('EVAL SMOKE FAIL: ' + name + ' ' + JSON.stringify(info));
      process.exit(1);
    };
    const win = run([176, 40, 177, 59, 178, 78, 179, 97], 4, 0);
    console.log('win', win);
    if (![175, 180].includes(win.mv) || win.score < 11000) fail('win', win);
    const loss = run([176, 40, 177, 59, 178, 78, 179], 4, 0);
    console.log('loss', loss);
    if (loss.score > -11000) fail('loss', loss);
    const bm = [180, 161, 104, 200];
    const nb = run(bm, 3, 0);
    console.log('no-book', nb);
    if (nb.score === 0) fail('no-book', nb);
    const pm = plain(bm, 3, 0);
    console.log('range', pm);
    if (!Number.isInteger(pm) || pm < 0 || pm > 360) fail('range', { pm });
    try { fs.unlinkSync(tmp); } catch (e) {}
    console.log('EVAL SMOKE PASS');
    process.exit(0);
  },
};
fs.writeFileSync(tmp, 'var Module = global.__EVAL_M;\n' + fs.readFileSync(aiJs, 'utf8'));
setInterval(() => {}, 100);
setTimeout(() => { try { fs.unlinkSync(tmp); } catch (e) {} console.log('EVAL SMOKE TIMEOUT'); process.exit(2); }, 120000);
require(tmp);
