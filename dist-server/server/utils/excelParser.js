import * as XLSX from 'xlsx';
export function parseExcelStudentList(buffer) {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    // Convert to JSON array of objects
    const rawRows = XLSX.utils.sheet_to_json(worksheet, {
        defval: '',
        raw: false,
    });
    const parsedStudents = [];
    let counter = 1;
    for (const row of rawRows) {
        // Normalize keys (lowercase, trim alphanumeric)
        const keys = Object.keys(row);
        const findKey = (searchTerms) => {
            return keys.find((k) => {
                const normalized = k.toLowerCase().replace(/[^a-z0-9]/g, '');
                return searchTerms.some((term) => normalized.includes(term));
            });
        };
        const idKey = findKey(['idno', 'idnum', 'studentid', 'id', 'studentno']);
        const lastKey = findKey(['lastname', 'surname', 'familyname', 'last']);
        const firstKey = findKey(['firstname', 'givenname', 'first']);
        const miKey = findKey(['mi', 'middleinitial', 'mname', 'middle']);
        const secKey = findKey(['sec', 'section', 'class', 'group']);
        const seqKey = findKey(['seq', 'no', 'num', '#']);
        const nameKey = findKey(['name', 'studentname', 'fullname']);
        const genderKey = findKey(['gender', 'sex']);
        let studentId = idKey ? String(row[idKey]).trim() : '';
        let lastName = lastKey ? String(row[lastKey]).trim() : '';
        let firstName = firstKey ? String(row[firstKey]).trim() : '';
        let middleInitial = miKey ? String(row[miKey]).trim() : '';
        let section = secKey ? String(row[secKey]).trim() : '';
        let gender = genderKey ? String(row[genderKey]).trim().toUpperCase().substring(0, 1) : 'M';
        let seqNumber = seqKey ? parseInt(String(row[seqKey]), 10) : counter;
        if (isNaN(seqNumber) || seqNumber <= 0)
            seqNumber = counter;
        // If there is a combined Name column like "Dela Cruz, Juan M."
        if ((!lastName || !firstName) && nameKey && row[nameKey]) {
            const full = String(row[nameKey]).trim();
            if (full.includes(',')) {
                const parts = full.split(',');
                lastName = parts[0].trim();
                const rest = parts[1].trim().split(' ');
                firstName = rest[0] || 'Student';
                if (rest.length > 1) {
                    middleInitial = rest[rest.length - 1].replace('.', '').substring(0, 1);
                    if (rest.length > 2) {
                        firstName = rest.slice(0, rest.length - 1).join(' ');
                    }
                }
            }
            else {
                const parts = full.split(' ');
                lastName = parts[parts.length - 1] || 'Student';
                firstName = parts.slice(0, parts.length - 1).join(' ') || 'Student';
            }
        }
        if (!lastName && !firstName && !studentId) {
            continue; // Skip empty row
        }
        if (!studentId) {
            studentId = `2025-${String(counter).padStart(5, '0')}`;
        }
        if (!lastName)
            lastName = `Student-${counter}`;
        if (!firstName)
            firstName = `Name`;
        parsedStudents.push({
            seqNumber,
            studentId,
            lastName,
            firstName,
            middleInitial: middleInitial ? middleInitial.substring(0, 2) : undefined,
            section: section || undefined,
            gender: gender === 'F' ? 'F' : 'M',
        });
        counter++;
    }
    return parsedStudents;
}
