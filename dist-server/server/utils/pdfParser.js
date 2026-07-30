import pdfParse from 'pdf-parse';
export async function parsePdfStudentList(buffer) {
    const data = await pdfParse(buffer);
    const text = data.text || '';
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 3);
    const parsedStudents = [];
    let counter = 1;
    // Patterns for typical class list lines:
    // e.g. "1. 2023-01045 DELA CRUZ, JUAN P. BSIT 3-A"
    // e.g. "2023-01045   SANTOS, MARIA K."
    // e.g. "01045   ALBERTO, JOSE M"
    for (const line of lines) {
        // Look for ID pattern like 2020-00123 or 202100456 or #00123
        const idMatch = line.match(/\b(20\d{2}[-\s]?\d{4,6}|\d{5,9})\b/);
        if (!idMatch) {
            // Try name with comma pattern even if ID is unusual
            const commaIndex = line.indexOf(',');
            if (commaIndex > 2 && line.length > commaIndex + 3) {
                // May be a student name without explicit ID
                const cleaned = line.replace(/^\d+[\.\)\s]+/, '').trim();
                const parts = cleaned.split(',');
                if (parts.length >= 2) {
                    const last = parts[0].trim();
                    const firstRest = parts[1].trim().split(/\s+/);
                    const first = firstRest[0] || 'Student';
                    let mi = '';
                    if (firstRest.length > 1 && firstRest[firstRest.length - 1].length <= 2) {
                        mi = firstRest[firstRest.length - 1].replace(/[\.\,]/g, '');
                    }
                    if (last.length >= 2 && /^[A-Za-z\s\-]+$/.test(last)) {
                        parsedStudents.push({
                            seqNumber: counter,
                            studentId: `2025-${String(counter).padStart(5, '0')}`,
                            lastName: last,
                            firstName: first,
                            middleInitial: mi || undefined,
                            gender: 'M',
                        });
                        counter++;
                    }
                }
            }
            continue;
        }
        const studentId = idMatch[1].trim();
        // Extract rest of text around ID
        const afterId = line.substring(line.indexOf(studentId) + studentId.length).trim();
        if (afterId.includes(',')) {
            const parts = afterId.split(',');
            const lastName = parts[0].replace(/^[-\s:\.]+/, '').trim();
            const rightParts = parts[1].trim().split(/\s+/);
            let firstName = rightParts[0] || 'Student';
            let middleInitial = '';
            let section = '';
            if (rightParts.length > 1) {
                // Check if last token is section or MI
                const lastToken = rightParts[rightParts.length - 1];
                if (lastToken.includes('-') || lastToken.length > 3) {
                    section = lastToken;
                }
                else if (lastToken.length <= 2) {
                    middleInitial = lastToken.replace('.', '');
                }
                if (rightParts.length > 2) {
                    firstName = rightParts.slice(0, rightParts.length - (section ? 2 : 1)).join(' ');
                }
            }
            if (lastName.length >= 2) {
                parsedStudents.push({
                    seqNumber: counter,
                    studentId,
                    lastName,
                    firstName,
                    middleInitial: middleInitial || undefined,
                    section: section || undefined,
                    gender: 'M',
                });
                counter++;
            }
        }
    }
    return parsedStudents;
}
