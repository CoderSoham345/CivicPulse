import React from 'react';
import { formatExactTimestamp, formatRelativeTimestamp } from '../utils/time';

export function RelativeTimestamp({ value }: { value: string }) {
  const label = formatRelativeTimestamp(value);
  const exact = formatExactTimestamp(value);

  if (!exact) {
    return <span title="Exact date/time unavailable">{label}</span>;
  }

  return (
    <time dateTime={value} title={exact}>
      {label}
      <span className="sr-only"> ({exact})</span>
    </time>
  );
}
