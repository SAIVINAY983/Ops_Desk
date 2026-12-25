export const IMPACT_LEVELS = Object.freeze(['High', 'Medium', 'Low']);
export const URGENCY_LEVELS = Object.freeze(['High', 'Medium', 'Low']);

export const INCIDENT_PRIORITY_MATRIX = Object.freeze({
  High: {
    High: 'Critical',
    Medium: 'High',
    Low: 'Medium',
  },
  Medium: {
    High: 'High',
    Medium: 'Medium',
    Low: 'Low',
  },
  Low: {
    High: 'Medium',
    Medium: 'Low',
    Low: 'Low',
  },
});

export const calculateIncidentPriority = (impact, urgency) => {
  const priority = INCIDENT_PRIORITY_MATRIX[impact]?.[urgency];
  if (!priority) {
    throw new Error(`Invalid impact (${impact}) or urgency (${urgency}) for priority matrix.`);
  }
  return priority;
};
