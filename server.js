const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { randomUUID } = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const UPLOAD_DIR = path.join(__dirname, "uploads");
const RECORDS_FILE = path.join(DATA_DIR, "records.json");

for (const dir of [DATA_DIR, UPLOAD_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}
if (!fs.existsSync(RECORDS_FILE)) {
  fs.writeFileSync(RECORDS_FILE, "[]", "utf8");
}

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
app.use("/vendor/gsap", express.static(path.join(__dirname, "node_modules/gsap/dist")));
app.use("/vendor/lenis", express.static(path.join(__dirname, "node_modules/lenis/dist")));

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, UPLOAD_DIR),
  filename: (_req, file, callback) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    callback(null, `${Date.now()}-${safeName}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const allowed = new Set(["application/pdf", "image/png", "image/jpeg"]);
    callback(allowed.has(file.mimetype) ? null : new Error("Only PDF, PNG, and JPG files are allowed."), allowed.has(file.mimetype));
  }
});

function readRecords() {
  return JSON.parse(fs.readFileSync(RECORDS_FILE, "utf8"));
}

function writeRecords(records) {
  fs.writeFileSync(RECORDS_FILE, JSON.stringify(records, null, 2), "utf8");
}

function validateRecordInput(body) {
  const title = String(body.title || "").trim();
  const category = String(body.category || "").trim();
  const reference = String(body.reference || "").trim();
  const description = String(body.description || "").trim();

  if (!title || !category) {
    return { error: "Title and category are required." };
  }
  return { value: { title, category, reference, description } };
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "archive-system" });
});

app.get("/api/records", (req, res) => {
  const query = String(req.query.q || "").trim().toLowerCase();
  const records = readRecords()
    .filter((record) => {
      const searchable = [record.title, record.category, record.reference, record.description]
        .join(" ")
        .toLowerCase();
      return !query || searchable.includes(query);
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  res.json(records);
});

app.post("/api/records", upload.single("document"), (req, res) => {
  const validation = validateRecordInput(req.body);
  if (validation.error) {
    if (req.file) fs.unlinkSync(req.file.path);
    return res.status(400).json({ error: validation.error });
  }

  const record = {
    id: randomUUID(),
    ...validation.value,
    fileName: req.file ? req.file.filename : null,
    originalFileName: req.file ? req.file.originalname : null,
    createdAt: new Date().toISOString()
  };

  const records = readRecords();
  records.push(record);
  writeRecords(records);
  res.status(201).json(record);
});

app.get("/api/records/:id", (req, res) => {
  const record = readRecords().find((item) => item.id === req.params.id);
  if (!record) return res.status(404).json({ error: "Record not found." });
  res.json(record);
});

app.delete("/api/records/:id", (req, res) => {
  const records = readRecords();
  const record = records.find((item) => item.id === req.params.id);
  if (!record) return res.status(404).json({ error: "Record not found." });

  const remaining = records.filter((item) => item.id !== req.params.id);
  writeRecords(remaining);

  if (record.fileName) {
    const filePath = path.join(UPLOAD_DIR, path.basename(record.fileName));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  res.json({ ok: true });
});

app.get("/files/:fileName", (req, res) => {
  const filePath = path.join(UPLOAD_DIR, path.basename(req.params.fileName));
  if (!fs.existsSync(filePath)) return res.status(404).send("File not found.");
  res.sendFile(filePath);
});

app.use((error, _req, res, _next) => {
  res.status(400).json({ error: error.message || "Request failed." });
});

app.listen(PORT, () => {
  console.log(`Archive System running at http://localhost:${PORT}`);
});
