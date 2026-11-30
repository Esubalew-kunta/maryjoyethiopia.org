// Zips out/ into deploy/site.zip for a Hostinger static deploy. Files sit at the
// archive root (index.html, .htaccess, _next/...), which is how the website root
// expects them. Run after a build; `npm run package` does build + verify + this.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const SRC = path.resolve("out");
const DEST = path.resolve("deploy/site.zip");

if (!fs.existsSync(path.join(SRC, "index.html"))) {
  console.error("out/index.html not found. Run `npm run build` first.");
  process.exit(1);
}
if (typeof zlib.crc32 !== "function") {
  console.error("Needs Node 20.15+ or 22.2+ (zlib.crc32).");
  process.exit(1);
}

// Folders and files, with forward-slash paths relative to out/.
const entries = [];
(function walk(dir) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, d.name);
    const rel = path.relative(SRC, abs).split(path.sep).join("/");
    if (d.isDirectory()) {
      entries.push({ rel: rel + "/", dir: true });
      walk(abs);
    } else if (d.isFile()) {
      entries.push({ rel, abs, dir: false });
    }
  }
})(SRC);
if (entries.length > 0xffff) throw new Error("too many files for a plain zip");

const now = new Date();
const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
// Already-compressed formats are stored as-is; deflating them only costs time.
const STORE = /\.(jpe?g|png|gif|webp|pdf|woff2?|zip|gz|mp4)$/i;

fs.mkdirSync(path.dirname(DEST), { recursive: true });
const fd = fs.openSync(DEST, "w");
let offset = 0;
const write = (buf) => {
  fs.writeSync(fd, buf);
  offset += buf.length;
};
const central = [];
let files = 0;
let rawBytes = 0;

for (const e of entries) {
  const name = Buffer.from(e.rel, "utf8");
  let data = Buffer.alloc(0);
  let method = 0;
  let crc = 0;
  let size = 0;
  if (!e.dir) {
    const raw = fs.readFileSync(e.abs);
    files++;
    size = raw.length;
    rawBytes += size;
    crc = zlib.crc32(raw);
    data = raw;
    if (!STORE.test(e.rel)) {
      const deflated = zlib.deflateRawSync(raw);
      if (deflated.length < raw.length) {
        data = deflated;
        method = 8;
      }
    }
  }
  if (offset + 30 + name.length + data.length > 0xffffffff) {
    throw new Error("archive over 4 GB, needs zip64");
  }

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4); // version needed
  local.writeUInt16LE(0x0800, 6); // UTF-8 names
  local.writeUInt16LE(method, 8);
  local.writeUInt16LE(dosTime, 10);
  local.writeUInt16LE(dosDate, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(data.length, 18);
  local.writeUInt32LE(size, 22);
  local.writeUInt16LE(name.length, 26);
  const headerOffset = offset;
  write(local);
  write(name);
  write(data);

  const cd = Buffer.alloc(46);
  cd.writeUInt32LE(0x02014b50, 0);
  cd.writeUInt16LE((3 << 8) | 20, 4); // made by Unix, so the file modes below apply
  cd.writeUInt16LE(20, 6);
  cd.writeUInt16LE(0x0800, 8);
  cd.writeUInt16LE(method, 10);
  cd.writeUInt16LE(dosTime, 12);
  cd.writeUInt16LE(dosDate, 14);
  cd.writeUInt32LE(crc, 16);
  cd.writeUInt32LE(data.length, 20);
  cd.writeUInt32LE(size, 24);
  cd.writeUInt16LE(name.length, 28);
  // Unix mode in the high 16 bits (755 folders, 644 files), DOS folder flag in the low byte.
  cd.writeUInt32LE(e.dir ? 0o40755 * 0x10000 + 0x10 : 0o100644 * 0x10000, 38);
  cd.writeUInt32LE(headerOffset, 42);
  central.push(cd, name);
}

const cdStart = offset;
for (const b of central) write(b);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(entries.length, 8);
end.writeUInt16LE(entries.length, 10);
end.writeUInt32LE(offset - cdStart, 12);
end.writeUInt32LE(cdStart, 16);
write(end);
fs.closeSync(fd);

const mb = (n) => (n / 1048576).toFixed(1) + " MB";
console.log(`wrote ${path.relative(process.cwd(), DEST)}: ${files} files, ${mb(rawBytes)} -> ${mb(offset)}`);
