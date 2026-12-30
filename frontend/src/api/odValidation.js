function offsetDate(day, offset) {
  return new Date(Date.parse(day) + offset * 86400000).toISOString().slice(0, 10);
}

export function odDates() {
  const today = new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'});
  return {earliest:offsetDate(today,1), latest:offsetDate(today,365)};
}

export function validateOD({event,institution,venue,starts,ends}) {
  const errors = {};
  for (const [key,label,value] of [['event','Event name',event],['institution','Host college or organisation',institution],['venue','Venue or city',venue]]) {
    const text = value?.trim() || '';
    if (!text) errors[key] = label+' is required.';
    else if (text.length < 3 || !/\p{L}.*\p{L}/u.test(text)) errors[key] = label+' needs at least 3 characters, including 2 letters.';
    else if (text.length > 150) errors[key] = label+' must be 150 characters or fewer.';
  }
  const {earliest,latest}=odDates();
  const valid = day=>/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) && offsetDate(day,0)===day;
  if (!valid(starts)) errors.starts='Choose a valid OD start date.';
  else if (starts<earliest) errors.starts='Choose tomorrow or later. Apply at least one day in advance.';
  else if (starts>latest) errors.starts='Choose a start date within the next 365 days.';
  if (ends && !valid(ends)) errors.ends='Choose a valid end date.';
  else if (ends && valid(starts)) {
    if (ends<starts) errors.ends='The end date cannot be before the start date.';
    else if (ends>offsetDate(starts,6)) errors.ends='Choose an earlier end date (seven days maximum).';
  }
  return errors;
}

export {offsetDate};
