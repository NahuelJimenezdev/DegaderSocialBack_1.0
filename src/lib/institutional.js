// helpers para emails institucionales
function parseInstitutionalEmail(email) {
  if (!email || !email.includes('@')) return null;
  const host = email.split('@')[1].toLowerCase();
  const parts = host.split('.');
  // Esperamos al menos: area.nivel.fhsyl.org
  if (parts.length < 4) return null;
  const area = parts[0];
  const nivel = parts[1];
  const domain = parts.slice(2).join('.');
  return { area, nivel, domain };
}

module.exports = { parseInstitutionalEmail };
