const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

export const formatPrice = (amount) => rupees.format(Number(amount) || 0);

export function formatDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? day.format(date) : null;
}

export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
