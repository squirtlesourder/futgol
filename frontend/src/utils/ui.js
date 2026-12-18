export function cn(...values) {
  return values.flat(Infinity).filter(Boolean).join(' ');
}

export function fieldError(error, name) {
  return error?.fields?.[name] || null;
}

export function scrollToId(id) {
  const element = document.getElementById(id);
  if (element) element.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
