import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Reverse the lines of a text file, byte for byte. Lines are separated
// by LF (0x0A); a CR inside a line is content and stays put, as does
// every other byte, so no decoding step can alter the text.
function reversedLines(data: Buffer): Buffer {
  if (data.length === 0) return Buffer.alloc(0);

  // Record the start offset of each line, scanning with the native
  // indexOf so a 64 MiB input stays fast. A trailing LF terminates the
  // last line rather than starting a new empty one, so a start offset
  // equal to the file length is never recorded.
  const starts: number[] = [0];
  for (let at = data.indexOf(10); at !== -1; at = data.indexOf(10, at + 1)) {
    if (at + 1 < data.length) starts.push(at + 1);
  }

  // Emit lines last-to-first into one preallocated buffer: the output
  // is the input's size, plus one LF when the final line had none.
  // Each line runs from its start to just before its LF (or to end of
  // file for a final unterminated line), followed by a single LF.
  const out = Buffer.alloc(data.length + (data[data.length - 1] === 10 ? 0 : 1));
  let pos = 0;
  for (let k = starts.length - 1; k >= 0; k--) {
    const start = starts[k];
    let end = k + 1 < starts.length ? starts[k + 1] - 1 : data.length;
    if (end > start && data[end - 1] === 10) end -= 1;
    pos += data.copy(out, pos, start, end);
    out[pos++] = 10;
  }
  return out.subarray(0, pos);
}

const argPath = process.argv[2];
if (argPath) {
  // Brief mode: input path as first argument, result to standard output.
  process.stdout.write(reversedLines(readFileSync(argPath)));
} else {
  // Grader mode: every <id>.in in the input directory becomes <id>.out
  // in the output directory, processed in sorted order.
  const inputDir = process.env.MAKEFUN_INPUT_DIR?.trim() || "/input";
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR?.trim() || "/output";
  mkdirSync(outputDir, { recursive: true });
  for (const name of readdirSync(inputDir).sort()) {
    if (!name.endsWith(".in")) continue;
    const data = readFileSync(join(inputDir, name));
    writeFileSync(join(outputDir, name.slice(0, -3) + ".out"), reversedLines(data));
  }
}
