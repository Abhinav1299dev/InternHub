/** One small set, drawn on a 20 by 20 grid. Always decorative: the text beside it carries the meaning. */
const PATHS = {
  search: 'M9 15A6 6 0 1 0 9 3a6 6 0 0 0 0 12ZM13.5 13.5 17 17',
  place: 'M10 17.5s5.5-4.7 5.5-9a5.5 5.5 0 0 0-11 0c0 4.3 5.5 9 5.5 9ZM10 10.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  pay: 'M2.5 5.5h15v9h-15zM10 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM5 10h.01M15 10h.01',
  clock: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM10 6v4l2.5 2',
  bell: 'M5 13.5V9a5 5 0 0 1 10 0v4.5l1.5 1.5h-13L5 13.5ZM8.5 17.5h3',
  down: 'm5.5 8 4.5 4.5L14.5 8',
  close: 'm5.5 5.5 9 9M14.5 5.5l-9 9',
  save: 'M5.5 3h9v14L10 13.5 5.5 17V3Z',
  software: 'm7 6-4 4 4 4M13 6l4 4-4 4',
  data: 'M4 16.5V10M10 16.5v-13M16 16.5V7.5',
  electronics: 'M6 6h8v8H6zM8.5 6V3M11.5 6V3M8.5 17v-3M11.5 17v-3M6 8.5H3M6 11.5H3M17 8.5h-3M17 11.5h-3',
  mechanical: 'M12.5 3.5a4.5 4.5 0 0 0-3.6 6.3l-5.4 5.4 1.5 1.5 5.4-5.4a4.5 4.5 0 0 0 6-5.5L13.6 8.5l-2.1-2.1 2.7-2.7a4.5 4.5 0 0 0-1.7-.2Z',
  design: 'm4 16 1-4 8.5-8.5 3 3L8 15l-4 1ZM11.5 5.5l3 3',
  business: 'M3 7h14v9H3zM7.5 7V4h5v3M3 11h14',
};

export function Icon({ name, size = 20, filled }) {
  return (
    <svg className="icon" viewBox="0 0 20 20" width={size} height={size} fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
