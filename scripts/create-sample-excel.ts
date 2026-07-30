import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';

async function main() {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Student List');

  sheet.columns = [
    { header: 'Seq#', key: 'seq', width: 10 },
    { header: 'ID No.', key: 'id', width: 15 },
    { header: 'Last Name', key: 'lastName', width: 20 },
    { header: 'First Name', key: 'firstName', width: 25 },
    { header: 'MI', key: 'mi', width: 10 },
    { header: 'Section', key: 'section', width: 15 },
  ];

  const sampleStudents = [
    { seq: 1, id: '2025-10001', lastName: 'Mercado', firstName: 'Julianne Marie', mi: 'C', section: 'BSIT 3-A' },
    { seq: 2, id: '2025-10002', lastName: 'Nuñez', firstName: 'Gabriel Anthony', mi: 'R', section: 'BSIT 3-A' },
    { seq: 3, id: '2025-10003', lastName: 'Pangilinan', firstName: 'Rhea Mae', mi: 'D', section: 'BSIT 3-A' },
    { seq: 4, id: '2025-10004', lastName: 'Ramos', firstName: 'Mark Vincent', mi: 'L', section: 'BSIT 3-A' },
    { seq: 5, id: '2025-10005', lastName: 'Soriano', firstName: 'Clarissa Anne', mi: 'P', section: 'BSIT 3-A' },
  ];

  for (const stu of sampleStudents) {
    sheet.addRow(stu);
  }

  const outPath = path.resolve('/home/user/grading-app/sample_student_roster.xlsx');
  await workbook.xlsx.writeFile(outPath);
  console.log('Sample Excel file created at:', outPath);
}

main().catch(console.error);
