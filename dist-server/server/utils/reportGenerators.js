import ExcelJS from 'exceljs';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
export async function generateSummaryExcel(classInfo, students, results) {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Class Summary');
    sheet.mergeCells('A1:G1');
    sheet.getCell('A1').value = `${classInfo.subjectCode} - ${classInfo.subjectTitle}`;
    sheet.getCell('A1').font = { name: 'Arial', size: 16, bold: true };
    sheet.getCell('A1').alignment = { vertical: 'middle', horizontal: 'center' };
    sheet.mergeCells('A2:G2');
    sheet.getCell('A2').value = `EDP Code: ${classInfo.edpCode} | Section: ${classInfo.section} | ${classInfo.semester} AY ${classInfo.schoolYear}`;
    sheet.getCell('A2').font = { name: 'Arial', size: 11, italic: true };
    sheet.getCell('A2').alignment = { vertical: 'middle', horizontal: 'center' };
    sheet.mergeCells('A3:G3');
    sheet.getCell('A3').value = `Instructor: ${classInfo.teacherName}`;
    sheet.getCell('A3').font = { name: 'Arial', size: 11, bold: true };
    sheet.getCell('A3').alignment = { vertical: 'middle', horizontal: 'center' };
    const termCols = classInfo.termNames.map((t) => t === 'PRELIM' ? 'Prelim' : t === 'MIDTERM' ? 'Midterm' : t === 'SEMI_FINAL' ? 'Semi-Final' : 'Final');
    const headerRow = ['Seq#', 'Student ID', 'Student Name', ...termCols, 'Final Average', 'Rank', 'Remarks'];
    const headerRowObj = sheet.addRow(headerRow);
    headerRowObj.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    headerRowObj.eachCell((cell) => {
        cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF0284C7' },
        };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.border = {
            top: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
            right: { style: 'thin' },
        };
    });
    const sortedStudents = [...students].sort((a, b) => {
        const resA = results.find((r) => r.studentId === a.id);
        const resB = results.find((r) => r.studentId === b.id);
        return (resA?.rank || 999) - (resB?.rank || 999);
    });
    for (const stu of sortedStudents) {
        const res = results.find((r) => r.studentId === stu.id);
        const fullName = `${stu.lastName}, ${stu.firstName} ${stu.middleInitial || ''}`.trim();
        const termGrades = classInfo.termNames.map((t) => {
            const tg = res?.termResults[t];
            return tg ? tg.effectiveGrade.toFixed(2) : '-';
        });
        const finalAvg = res ? res.finalAverageGrade.toFixed(2) : '-';
        const rankNum = res ? res.rank : '-';
        const remarks = res && res.finalAverageGrade <= 3.0 ? 'PASSED' : 'FAILED';
        const row = sheet.addRow([
            stu.seqNumber,
            stu.studentId,
            fullName,
            ...termGrades,
            finalAvg,
            rankNum,
            remarks,
        ]);
        row.eachCell((cell, colIndex) => {
            cell.font = { name: 'Arial', size: 10 };
            cell.border = {
                top: { style: 'thin' },
                left: { style: 'thin' },
                bottom: { style: 'thin' },
                right: { style: 'thin' },
            };
            if (colIndex === 3) {
                cell.alignment = { vertical: 'middle', horizontal: 'left' };
            }
            else {
                cell.alignment = { vertical: 'middle', horizontal: 'center' };
            }
            if (colIndex >= 4 && colIndex <= 3 + classInfo.termNames.length + 1) {
                const val = parseFloat(String(cell.value));
                if (!isNaN(val)) {
                    if (val <= 1.5) {
                        cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF15803D' } };
                    }
                    else if (val <= 2.5) {
                        cell.font = { name: 'Arial', size: 10, color: { argb: 'FF0284C7' } };
                    }
                    else if (val <= 3.0) {
                        cell.font = { name: 'Arial', size: 10, color: { argb: 'FFCA8A04' } };
                    }
                    else {
                        cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFDC2626' } };
                    }
                }
            }
        });
    }
    sheet.columns = [
        { width: 8 },
        { width: 15 },
        { width: 30 },
        ...classInfo.termNames.map(() => ({ width: 14 })),
        { width: 16 },
        { width: 10 },
        { width: 15 },
    ];
    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
}
export function generateSummaryPdf(classInfo, students, results) {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text(`${classInfo.subjectCode} - ${classInfo.subjectTitle}`, 40, 40);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text(`EDP Code: ${classInfo.edpCode} | Section: ${classInfo.section} | ${classInfo.semester} AY ${classInfo.schoolYear}`, 40, 58);
    doc.text(`Instructor: ${classInfo.teacherName}`, 40, 74);
    const termCols = classInfo.termNames.map((t) => t === 'PRELIM' ? 'Prelim' : t === 'MIDTERM' ? 'Midterm' : t === 'SEMI_FINAL' ? 'Semi-Final' : 'Final');
    const head = [['Seq#', 'Student ID', 'Student Name', ...termCols, 'Final Avg', 'Rank', 'Remarks']];
    const sortedStudents = [...students].sort((a, b) => {
        const resA = results.find((r) => r.studentId === a.id);
        const resB = results.find((r) => r.studentId === b.id);
        return (resA?.rank || 999) - (resB?.rank || 999);
    });
    const body = sortedStudents.map((stu) => {
        const res = results.find((r) => r.studentId === stu.id);
        const fullName = `${stu.lastName}, ${stu.firstName} ${stu.middleInitial || ''}`.trim();
        const termGrades = classInfo.termNames.map((t) => {
            const tg = res?.termResults[t];
            return tg ? tg.effectiveGrade.toFixed(2) : '-';
        });
        const finalAvg = res ? res.finalAverageGrade.toFixed(2) : '-';
        const rankNum = res ? res.rank : '-';
        const remarks = res && res.finalAverageGrade <= 3.0 ? 'PASSED' : 'FAILED';
        return [stu.seqNumber, stu.studentId, fullName, ...termGrades, finalAvg, rankNum, remarks];
    });
    autoTable(doc, {
        startY: 90,
        head,
        body,
        styles: { fontSize: 9, cellPadding: 5 },
        headStyles: { fillColor: [2, 132, 199], textColor: 255 },
        didParseCell: function (data) {
            if (data.section === 'body' && data.column.index >= 3 && data.column.index <= 3 + classInfo.termNames.length) {
                const val = parseFloat(String(data.cell.raw));
                if (!isNaN(val)) {
                    if (val <= 1.5) {
                        data.cell.styles.textColor = [21, 128, 61];
                        data.cell.styles.fontStyle = 'bold';
                    }
                    else if (val > 3.0) {
                        data.cell.styles.textColor = [220, 38, 38];
                        data.cell.styles.fontStyle = 'bold';
                    }
                }
            }
        },
    });
    const arrayBuffer = doc.output('arraybuffer');
    return Buffer.from(arrayBuffer);
}
export function generateStudentReportCardPdf(classInfo, student, res) {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('OFFICIAL STUDENT REPORT CARD', 40, 50);
    doc.setFontSize(13);
    doc.text(`${classInfo.subjectCode} - ${classInfo.subjectTitle}`, 40, 75);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`EDP Code: ${classInfo.edpCode} | Section: ${classInfo.section}`, 40, 95);
    doc.text(`Semester: ${classInfo.semester} AY ${classInfo.schoolYear}`, 40, 110);
    doc.text(`Instructor: ${classInfo.teacherName}`, 40, 125);
    doc.setDrawColor(200);
    doc.setFillColor(245, 247, 250);
    doc.rect(40, 140, 515, 60, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.text('Student Name:', 55, 162);
    doc.text('Student ID No:', 55, 184);
    doc.setFont('helvetica', 'normal');
    doc.text(`${student.lastName}, ${student.firstName} ${student.middleInitial || ''}`, 150, 162);
    doc.text(`${student.studentId}`, 150, 184);
    doc.setFont('helvetica', 'bold');
    doc.text('Class Rank:', 380, 162);
    doc.text('Final Status:', 380, 184);
    doc.setFont('helvetica', 'normal');
    doc.text(`Rank #${res.rank}`, 460, 162);
    doc.text(`${res.finalAverageGrade <= 3.0 ? 'PASSED' : 'FAILED'}`, 460, 184);
    const head = [['Term', 'Quiz %', 'Lab %', 'Attendance %', 'Exam %', 'Period Grade', 'Remarks']];
    const body = Object.entries(res.termResults).map(([term, tg]) => {
        const termLabel = term === 'PRELIM' ? 'Prelim' : term === 'MIDTERM' ? 'Midterm' : term === 'SEMI_FINAL' ? 'Semi-Final' : 'Final';
        return [
            termLabel,
            `${tg.quizPercent.toFixed(1)}%`,
            `${tg.labPercent.toFixed(1)}%`,
            `${tg.attendancePercent.toFixed(1)}%`,
            `${tg.examPercent.toFixed(1)}%`,
            tg.effectiveGrade.toFixed(2),
            tg.effectiveGrade <= 3.0 ? 'Passed' : 'Failed',
        ];
    });
    autoTable(doc, {
        startY: 220,
        head,
        body,
        styles: { fontSize: 10, cellPadding: 8 },
        headStyles: { fillColor: [2, 132, 199], textColor: 255 },
    });
    const finalY = doc.lastAutoTable.finalY + 30;
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(`Final Course Average: ${res.finalAverageGrade.toFixed(2)} (${res.finalAverageGrade <= 3.0 ? 'PASSED' : 'FAILED'})`, 40, finalY);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'italic');
    doc.text('Grading System: 1.00 (Excellent) to 3.00 (Passing), 5.00 (Failed)', 40, finalY + 20);
    const arrayBuffer = doc.output('arraybuffer');
    return Buffer.from(arrayBuffer);
}
