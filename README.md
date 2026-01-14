# PDF Assessments Annotator

A working web app MVP for annotating PDF assessments, built with React, PDF.js, and Node.js.

## Features

- **Student Mode**: Open local PDFs, annotate (Highlight, Pen, Rect, Note), save drafts, and submit.
- **Tutor Mode**: Review submissions, add corrections, export flattened PDFs or JSON data.
- **Local Storage**: Files and annotations are stored locally in the `server` directory.

## Prerequisities

- Node.js (v16+)
- npm

## Setup & Running

1. **Install Dependencies**

   ```bash
   # Server
   cd server
   npm install

   # Client
   cd ../client
   npm install
   ```

2. **Start the Application**

   You can run both client and server independently.

   **Server** (Port 3000)
   ```bash
   cd server
   npm run dev
   # OR
   npm start
   ```

   **Client** (Port 5173)
   ```bash
   cd client
   npm run dev
   ```

3. **Usage**
   - Open browser at `http://localhost:5173`.
   - Use the UI to upload a PDF and start annotating.

## Project Structure

- `client/`: React + TypeScript + Vite frontend.
- `server/`: Node.js + Express backend.
  - `uploads/`: Stores uploaded PDFs.
  - `db/`: Stores annotation JSON files (simulated DB).
