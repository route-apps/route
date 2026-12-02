/** ISO timestamp `offset` days from today at h:m local time (keeps sample events in the near future). */
export const day = (offset, h, m = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};
