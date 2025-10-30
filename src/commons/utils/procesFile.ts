import * as fs from 'fs';
import ExcelJS from 'exceljs';
import { normalizeRecord } from './normalizeData'; // our normalization functions
import { NumberFormatter } from './formatNumber'; // Your NumberFormatter class

/**
 * Parses a file from the given file path (CSV or XLSX) using ExcelJS streams.
 * Processes the file in chunks so that large files are handled efficiently.
 * Normalizes each record's keys to:
 *   phoneNumber, amount, taxesInclusive, chargesInclusive
 * and adds an extra field "telecom" based on the sanitized phoneNumber.
 *
 * For CSV files, wraps the result under the key "Sheet1".
 *
 * @param filePath - The path to the file.
 * @returns An object where keys are sheet names and values are arrays of normalized records.
 * @throws Error if the file type is unsupported or a required key is missing.
 */
export async function parseFileFromPath(filePath: string): Promise<Record<string, any[]>> {
  // Determine file extension.
  const ext = filePath.split('.').pop()?.toLowerCase();
  const workbook = new ExcelJS.Workbook();
  const sheetsData: Record<string, any[]> = {};
  const nf = new NumberFormatter();

  // Helper: Process each worksheet's rows.
  async function processWorksheet(worksheet: ExcelJS.Worksheet): Promise<any[]> {
    const data: any[] = [];
    let header: string[] = [];
    let isHeader = true;

    worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      // Force row.values to be treated as an array.
      // ExcelJS row.values is typed as: ExcelJS.CellValue | ((start?: number, end?: number) => ExcelJS.CellValue[])
      // We expect it to be an array, so we cast it.
      const rowValues = (row.values as any[]).slice(1); // remove the first element (usually undefined)

      if (isHeader) {
        header = rowValues.map(val => String(val));
        isHeader = false;
      } else {
        // Skip completely empty rows.
        if (rowValues.every(val => val === null || val === undefined || val === '')) return;
        const record: any = {};
        header.forEach((col, index) => {
          record[col] = rowValues[index];
        });
        try {
          data.push(normalizeRecord(record));
        } catch (err) {
          throw err;
        }
      }
    });
    return data;
  }
  if (ext === 'csv') {
    // Process CSV using ExcelJS CSV reader.
    const stream = fs.createReadStream(filePath);
    await workbook.csv.read(stream);
    // For CSV, ExcelJS creates a single worksheet.
    const worksheet = workbook.worksheets[0];
    const sheetData = await processWorksheet(worksheet);
    sheetsData['Sheet1'] = sheetData;
  } else if (ext === 'xlsx') {
    // Process XLSX using ExcelJS.
    const stream = fs.createReadStream(filePath);
    await workbook.xlsx.read(stream);
    // Process each worksheet.
    workbook.worksheets.forEach(worksheet => {
      const sheetName = worksheet.name;
      const sheetData = processWorksheet(worksheet);
      sheetsData[sheetName] = [];
      sheetData
        .then(data => {
          sheetsData[sheetName] = data;
        })
        .catch(err => {
          throw err;
        });
    });
    // Await for all worksheets processing to complete.
    // Note: If worksheets processing is asynchronous, you may need to use Promise.all
    await Promise.all(
      workbook.worksheets.map(worksheet =>
        processWorksheet(worksheet).then(data => {
          sheetsData[worksheet.name] = data;
        }),
      ),
    );
  } else {
    throw new Error('Unsupported file type');
  }
  return sheetsData;
}
