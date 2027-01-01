function escapeText(text) {
  return text
    .replaceAll('\\', '\\\\')
    .replace(/[\r\n]+/g, ' ')
    .replace(/[,;]/g, '\\$&');
}
function fold(line) {
  const encoder = new TextEncoder();
  let width = 0,
    result = '';
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (width + bytes > 75) {
      result += '\r\n ';
      width = 1;
    }
    result += char;
    width += bytes;
  }
  return result;
}
export function calendarFile({ date, label, job, id, key }) {
  const title = escapeText(label + ' · ' + job.company + ' · ' + job.title);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Inceptron//Career//EN',
    'BEGIN:VEVENT',
    'UID:' + id + '-' + key + '@career.inceptron',
    'DTSTAMP:' +
      new Date()
        .toISOString()
        .replace(/[-:]/g, '')
        .replace(/\.\d+Z$/, 'Z'),
    'DTSTART;VALUE=DATE:' + date.replaceAll('-', ''),
    'SUMMARY:' + title,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-PT15H',
    'DESCRIPTION:' + title,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n');
}
export function downloadReminder(item) {
  const url = URL.createObjectURL(
    new Blob([calendarFile(item)], { type: 'text/calendar;charset=utf-8' }),
  );
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'career-' + item.date + '.ics';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
