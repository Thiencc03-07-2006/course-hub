export const formatVND = (amount: number | string | null | undefined): string => {
  const num = Number(amount || 0);
  if (num === 0) return 'Miễn phí';
  return `${new Intl.NumberFormat('vi-VN').format(num)} ₫`;
};

export const formatDate = (value: string | Date | null | undefined): string => {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('vi-VN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
};

export const formatDuration = (seconds: number | null | undefined): string => {
  const s = Number(seconds || 0);
  if (s <= 0) return '0:00';
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
};

