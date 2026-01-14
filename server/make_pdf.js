const { PDFDocument, rgb } = require('pdf-lib');
const fs = require('fs');

async function createPdf() {
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([600, 400]);
    page.drawText('Hello PDF Annotator!', {
        x: 50,
        y: 350,
        size: 30,
        color: rgb(0, 0.53, 0.71),
    });

    const pdfBytes = await pdfDoc.save();
    fs.writeFileSync('sample.pdf', pdfBytes);
    console.log('sample.pdf created');
}

createPdf();
