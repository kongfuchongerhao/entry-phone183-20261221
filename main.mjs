// Fastest Phone Normalizer: one pass over the input bytes, no per-line
// strings or regex. Each line is scanned once: digits are collected into a
// small reused buffer, noise is skipped, an extension tail is validated and
// dropped, then the prefix / calling-code / trunk / length steps run on the
// collected digits and the answer is written into a preallocated buffer.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

// Calling-code table: code -> (national-length bitmask << 1) | trunk0 flag.
// Bit L of the mask is set when a national number of L digits is allowed.
const TABLE = new Int32Array(1000);
for (const [code, value] of [
  [1, 2048], [20, 3585], [27, 1025], [30, 2048], [31, 1025], [32, 1537],
  [33, 1025], [34, 1024], [39, 8064], [40, 1025], [41, 1025], [44, 3073],
  [45, 512], [46, 1793], [47, 512], [48, 1024], [49, 8065], [51, 1537],
  [52, 2048], [55, 6145], [56, 1024], [60, 3585], [61, 1025], [64, 3585],
  [65, 512], [66, 1537], [81, 3073], [82, 3585], [84, 3073], [86, 6145],
  [90, 2049], [91, 2049], [92, 3073], [94, 1025], [212, 1025], [234, 2561],
  [254, 1025], [351, 1024], [353, 1793], [380, 1025], [420, 1024],
  [852, 512], [886, 1537], [966, 1025], [971, 1537], [972, 1537],
]) TABLE[code] = value;

let inputName = null;
try {
  inputName = readdirSync('/input')[0] ?? null;
} catch {
  inputName = null;
}
const buf = inputName ? readFileSync('/input/' + inputName) : readFileSync(0);
const out = Buffer.allocUnsafe(buf.length * 8 + 16);
const digits = new Uint8Array(64);
let o = 0;

function writeInvalid() {
  out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
  out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
}

// Case-insensitive match of a lowercase word at buf[i..]; returns end or -1.
function matchWord(i, end, word) {
  if (i + word.length > end) return -1;
  for (let k = 0; k < word.length; k++) {
    if ((buf[i + k] | 32) !== word.charCodeAt(k)) return -1;
  }
  return i + word.length;
}

let lineStart = 0;
const total = buf.length;
while (lineStart < total) {
  let lineEnd = buf.indexOf(10, lineStart);
  if (lineEnd === -1) lineEnd = total;
  let end = lineEnd;
  if (end > lineStart && buf[end - 1] === 13) end--; // CR of a CRLF ending

  let n = 0; // digits collected
  let plus = 0;
  let bad = 0;
  let i = lineStart;
  while (i < end) {
    const c = buf[i];
    if (c >= 48 && c <= 57) {
      digits[n++] = c;
      i++;
    } else if (c === 43) { // +
      if (plus || n > 0) { bad = 1; break; }
      plus = 1;
      i++;
    } else if (c === 32 || c === 9 || c === 45 || c === 46 || c === 47 ||
               c === 40 || c === 41) { // noise: space tab - . / ( )
      i++;
    } else if (c === 35 || (c >= 65 && c <= 90) || (c >= 97 && c <= 122)) {
      break; // first letter or #: extension tail starts here
    } else {
      bad = 1;
      break;
    }
  }

  if (!bad && i < end) {
    // Extension tail: marker, blanks, 1-6 digits, blanks, end of line.
    const c = buf[i];
    if (c === 35 || (c | 32) === 120) { // # or x
      i++;
    } else if ((c | 32) === 101) { // e: extension, ext. or ext
      const long = matchWord(i, end, 'extension');
      if (long !== -1) {
        i = long;
      } else {
        const short = matchWord(i, end, 'ext');
        if (short === -1) bad = 1;
        else i = buf[short] === 46 ? short + 1 : short;
      }
    } else {
      bad = 1;
    }
    if (!bad) {
      while (i < end && (buf[i] === 32 || buf[i] === 9)) i++;
      let extDigits = 0;
      while (i < end && buf[i] >= 48 && buf[i] <= 57) { i++; extDigits++; }
      while (i < end && (buf[i] === 32 || buf[i] === 9)) i++;
      if (extDigits < 1 || extDigits > 6 || i !== end) bad = 1;
    }
  }

  if (bad || n === 0) {
    writeInvalid();
  } else if (!plus && digits[0] !== 48 && n === 10 && digits[0] >= 50) {
    // Ten digits, first 2-9, no prefix: North American national number.
    out[o++] = 43;
    out[o++] = 49;
    for (let k = 0; k < 10; k++) out[o++] = digits[k];
    out[o++] = 10;
  } else {
    let start = 0;
    if (!plus && digits[0] === 48) {
      if (n >= 2 && digits[1] === 48) start = 2; // 00
      else if (n >= 3 && digits[1] === 49 && digits[2] === 49) start = 3; // 011
      else start = -1; // bare trunk 0 names no country
    }
    let value = 0;
    let codeLen = 0;
    let code = 0;
    if (start >= 0 && digits[start] !== 48) {
      const rest = n - start;
      if (rest >= 1 && digits[start] === 49) {
        code = 1; codeLen = 1; value = TABLE[1];
      } else if (rest >= 2) {
        code = (digits[start] - 48) * 10 + digits[start + 1] - 48;
        codeLen = 2;
        value = TABLE[code];
        if (!value && rest >= 3) {
          code = code * 10 + digits[start + 2] - 48;
          codeLen = 3;
          value = TABLE[code];
        }
      }
    }
    if (!value) {
      writeInvalid();
    } else {
      let national = start + codeLen;
      if ((value & 1) && national < n && digits[national] === 48) national++;
      const len = n - national;
      const first = digits[national];
      if (len > 11 || !((value >> 1) & (1 << len)) ||
          (code === 1 ? first < 50 : code !== 39 && first === 48)) {
        writeInvalid();
      } else {
        out[o++] = 43;
        for (let k = start; k < start + codeLen; k++) out[o++] = digits[k];
        for (let k = national; k < n; k++) out[o++] = digits[k];
        out[o++] = 10;
      }
    }
  }

  lineStart = lineEnd + 1;
}

if (inputName) {
  writeFileSync('/output/' + inputName.replace(/\.in$/, '.out'),
    out.subarray(0, o));
} else {
  process.stdout.write(out.subarray(0, o));
}
