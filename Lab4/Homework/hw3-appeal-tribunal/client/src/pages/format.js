const dateTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

/** @param {string} iso */
export const formatDateTime = (iso) => dateTime.format(new Date(iso));

/** @param {{ violations: Array<{ severity: number }> }} dossier */
export const totalSeverity = (dossier) => dossier.violations.reduce((sum, v) => sum + v.severity, 0);
