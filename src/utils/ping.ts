// How good the connection is, from the ping time in milliseconds.
// null = no reply. Each quality has a label, a colour and how many of the
// four signal bars are lit.
export type PingQuality = {
  label: 'Excellent' | 'Good' | 'Fair' | 'Poor';
  color: string;
  bars: 1 | 2 | 3 | 4;
};

export function pingQuality(ms: number | null): PingQuality {
  if (ms !== null && ms <= 50)
    return { label: 'Excellent', color: '#4ADE80', bars: 4 };
  if (ms !== null && ms <= 120)
    return { label: 'Good', color: '#C4B5FD', bars: 3 };
  if (ms !== null && ms <= 250)
    return { label: 'Fair', color: '#FACC15', bars: 2 };
  return { label: 'Poor', color: '#FB7185', bars: 1 };
}
