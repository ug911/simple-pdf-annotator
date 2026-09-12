const express = require('express');
const cors = require('cors');
const multer = require('multer');
const fs = require('fs-extra');
const path = require('path');
const { PDFDocument, rgb } = require('pdf-lib');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Storage Paths
const UPLOADS_DIR = path.join(__dirname, '../uploads');
const DB_DIR = path.join(__dirname, '../db');
const SUBMISSIONS_FILE = path.join(DB_DIR, 'submissions.json');
const PROCTORING_DIR = path.join(DB_DIR, 'proctoring');
const EVIDENCE_DIR = path.join(UPLOADS_DIR, 'evidence');

// Ensure directories exist
fs.ensureDirSync(UPLOADS_DIR);
fs.ensureDirSync(DB_DIR);
fs.ensureDirSync(PROCTORING_DIR);
fs.ensureDirSync(EVIDENCE_DIR);

// Initialize DB
if (!fs.existsSync(SUBMISSIONS_FILE)) {
  fs.writeJsonSync(SUBMISSIONS_FILE, {});
}

// Multer Setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  }
});
const upload = multer({ storage });

// Helper: Read/Write DB
const getSubmissions = () => fs.readJsonSync(SUBMISSIONS_FILE);
const saveSubmissions = (data) => fs.writeJsonSync(SUBMISSIONS_FILE, data);

// Routes

// 1. Upload PDF
app.post('/api/pdfs/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const documentId = req.file.filename;
  res.json({ documentId, originalName: req.file.originalname });
});

// 1b. Load PDF from URL
app.post('/api/pdfs/url', async (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ error: 'URL is required' });

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch PDF');

    const buffer = await response.arrayBuffer();
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const fileName = `${uniqueSuffix}-remote.pdf`;
    const filePath = path.join(UPLOADS_DIR, fileName);

    await fs.writeFile(filePath, Buffer.from(buffer));

    res.json({ documentId: fileName, originalName: url.split('/').pop() || 'remote.pdf' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to download PDF' });
  }
});

// 2. Serve PDF
app.get('/api/pdfs/:documentId', (req, res) => {
  const filePath = path.join(UPLOADS_DIR, req.params.documentId);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File not found' });
  res.sendFile(filePath);
});

// 3. Create Submission (or get existing)
app.post('/api/submissions', (req, res) => {
  const { documentId, studentId } = req.body;
  const submissions = getSubmissions();

  // Simple ID generation: documentId + studentId
  const submissionId = `${documentId}_${studentId}`;

  if (!submissions[submissionId]) {
    submissions[submissionId] = {
      id: submissionId,
      documentId,
      studentId,
      status: 'draft', // draft | submitted
      createdAt: new Date().toISOString()
    };
    saveSubmissions(submissions);
  }

  res.json(submissions[submissionId]);
});

// 4. List Submissions
app.get('/api/submissions', (req, res) => {
  const submissions = getSubmissions();
  res.json(Object.values(submissions));
});

// 5. Get Submission Annotations
app.get('/api/submissions/:submissionId/annotations', (req, res) => {
  const { submissionId } = req.params;
  const annotationFile = path.join(DB_DIR, `${submissionId}.json`);

  if (fs.existsSync(annotationFile)) {
    const data = fs.readJsonSync(annotationFile);
    res.json(data);
  } else {
    // Return empty structure
    res.json({
      documentId: submissionId.split('_')[0],
      submissionId,
      version: 0,
      updatedAt: new Date().toISOString(),
      authors: [],
      pages: {}
    });
  }
});

// 6. Save Annotations (Draft)
app.post('/api/submissions/:submissionId/annotations', (req, res) => {
  const { submissionId } = req.params;
  const annotationData = req.body;

  const annotationFile = path.join(DB_DIR, `${submissionId}.json`);
  fs.writeJsonSync(annotationFile, annotationData);

  res.json({ success: true });
});

// 7. Submit (Finalize)
app.post('/api/submissions/:submissionId/submit', (req, res) => {
  const { submissionId } = req.params;
  const submissions = getSubmissions();

  if (submissions[submissionId]) {
    submissions[submissionId].status = 'submitted';
    submissions[submissionId].submittedAt = new Date().toISOString();
    saveSubmissions(submissions);
  }

  res.json({ success: true });
});

// 8. Export Flattened PDF
app.get('/api/submissions/:submissionId/export/pdf', async (req, res) => {
  try {
    const { submissionId } = req.params;
    const submissions = getSubmissions();
    const submission = submissions[submissionId];

    if (!submission) return res.status(404).json({ error: 'Submission not found' });

    const originalPdfPath = path.join(UPLOADS_DIR, submission.documentId);
    const annotationFile = path.join(DB_DIR, `${submissionId}.json`);

    if (!fs.existsSync(originalPdfPath)) return res.status(404).json({ error: 'Original PDF not found' });

    const originalPdfBytes = fs.readFileSync(originalPdfPath);
    const pdfDoc = await PDFDocument.load(originalPdfBytes);
    const pages = pdfDoc.getPages();

    let annotations = { pages: {} };
    if (fs.existsSync(annotationFile)) {
      annotations = fs.readJsonSync(annotationFile);
    }

    for (const [pageIndexStr, pageAnns] of Object.entries(annotations.pages)) {
      const pageIndex = parseInt(pageIndexStr) - 1;
      if (pageIndex < 0 || pageIndex >= pages.length) continue;

      const page = pages[pageIndex];
      const { width, height } = page.getSize();

      for (const ann of pageAnns) {
        switch (ann.type) {
          case 'highlight_rect':
            page.drawRectangle({
              x: ann.x,
              y: height - ann.y - ann.h,
              width: ann.w,
              height: ann.h,
              color: rgb(1, 1, 0),
              opacity: 0.3,
            });
            break;

          case 'rect':
            page.drawRectangle({
              x: ann.x,
              y: height - ann.y - ann.h,
              width: ann.w,
              height: ann.h,
              borderColor: rgb(1, 0, 0),
              borderWidth: ann.strokeWidth || 2,
              opacity: 0,
            });
            break;

          case 'note':
            page.drawText('Note: ' + ann.text, {
              x: ann.x,
              y: height - ann.y,
              size: 10,
              color: rgb(0, 0, 1),
            });
            break;

          case 'pen_path':
            if (ann.points && ann.points.length > 1) {
              for (let i = 0; i < ann.points.length - 1; i++) {
                const p1 = ann.points[i];
                const p2 = ann.points[i + 1];
                page.drawLine({
                  start: { x: p1.x, y: height - p1.y },
                  end: { x: p2.x, y: height - p2.y },
                  thickness: ann.strokeWidth || 2,
                  color: rgb(0, 0, 0),
                });
              }
            }
            break;

          case 'bubble':
            page.drawRectangle({
              x: ann.x,
              y: height - ann.y - ann.h,
              width: ann.w,
              height: ann.h,
              color: rgb(1, 1, 1),
              borderColor: rgb(0, 0, 0),
              borderWidth: 1,
            });
            page.drawText(ann.text || '', {
              x: ann.x + 5,
              y: height - ann.y - 15,
              size: 10,
              color: rgb(0, 0, 0),
              maxWidth: ann.w - 10,
              lineHeight: 12,
            });
            break;
        }
      }
    }

    const pdfBytes = await pdfDoc.save();

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=submission_${submissionId}.pdf`);
    res.send(Buffer.from(pdfBytes));

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Export failed' });
  }
});

// 9. Export JSON
app.get('/api/submissions/:submissionId/export/json', (req, res) => {
  // Redirects to standard get annotations
  res.redirect(`/api/submissions/${req.params.submissionId}/annotations`);
});

// --- Proctoring Routes ---

// 10. Log Proctoring Event
app.post('/api/submissions/:submissionId/proctoring/events', (req, res) => {
  const { submissionId } = req.params;
  const { type, timestamp, metadata, severity } = req.body;

  const proctoringFile = path.join(PROCTORING_DIR, `${submissionId}.json`);
  let data = { events: [], metadata: { submissionId, startedAt: new Date().toISOString() } };

  if (fs.existsSync(proctoringFile)) {
    data = fs.readJsonSync(proctoringFile);
  }

  data.events.push({
    id: uuidv4(),
    type,
    timestamp: timestamp || new Date().toISOString(),
    metadata: metadata || {},
    severity: severity || 'info'
  });

  fs.writeJsonSync(proctoringFile, data);
  res.json({ success: true });
});

// 11. Upload Proctoring Evidence (Clips/Snapshots)
const evidenceUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, EVIDENCE_DIR),
    filename: (req, file, cb) => {
      const { submissionId } = req.params;
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, `${submissionId}-${uniqueSuffix}-${file.originalname}`);
    }
  })
});

app.post('/api/submissions/:submissionId/proctoring/evidence', evidenceUpload.single('file'), (req, res) => {
  const { submissionId } = req.params;
  const { type, startTime, endTime } = req.body;

  if (!req.file) return res.status(400).json({ error: 'No evidence file uploaded' });

  const proctoringFile = path.join(PROCTORING_DIR, `${submissionId}.json`);
  let data = { events: [], metadata: { submissionId, startedAt: new Date().toISOString() } };

  if (fs.existsSync(proctoringFile)) {
    data = fs.readJsonSync(proctoringFile);
  }

  const evidenceUrl = `/api/proctoring/evidence/${req.file.filename}`;

  data.events.push({
    id: uuidv4(),
    type: 'evidence',
    timestamp: new Date().toISOString(),
    metadata: {
      evidenceType: type, // 'video' | 'image' | 'screen'
      url: evidenceUrl,
      startTime,
      endTime,
      fileName: req.file.filename
    },
    severity: 'info'
  });

  fs.writeJsonSync(proctoringFile, data);
  res.json({ success: true, url: evidenceUrl });
});

// 12. Serve Proctoring Evidence
app.get('/api/proctoring/evidence/:filename', (req, res) => {
  const filePath = path.join(EVIDENCE_DIR, req.params.filename);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Evidence not found' });
  res.sendFile(filePath);
});

// 13. Get Proctoring Timeline
app.get('/api/submissions/:submissionId/proctoring/timeline', (req, res) => {
  const { submissionId } = req.params;
  const proctoringFile = path.join(PROCTORING_DIR, `${submissionId}.json`);

  if (fs.existsSync(proctoringFile)) {
    res.json(fs.readJsonSync(proctoringFile));
  } else {
    res.json({ events: [], metadata: { submissionId } });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
