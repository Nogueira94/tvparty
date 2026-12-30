/** The sign above the bar. Sized by font-size: everything inside is in em. */
export function Logo({ size, bulbs = true }: { size: number; bulbs?: boolean }) {
  const across = 17, down = 5;
  const dots = [
    ...Array.from({ length: across }, (_, i) => ({ left: `${(i / (across - 1)) * 100}%`, top: '0%' })),
    ...Array.from({ length: down }, (_, i) => ({ left: '100%', top: `${((i + 1) / (down + 1)) * 100}%` })),
    ...Array.from({ length: across }, (_, i) => ({ left: `${100 - (i / (across - 1)) * 100}%`, top: '100%' })),
    ...Array.from({ length: down }, (_, i) => ({ left: '0%', top: `${100 - ((i + 1) / (down + 1)) * 100}%` })),
  ];
  return (
    <h1 className="relative inline-block font-display leading-none" style={{ fontSize: `${size}rem` }} aria-label="TV Party Games">
      <span className={bulbs ? 'px px-night relative block text-center !m-0' : 'block text-center'}
        style={bulbs ? { ['--n' as string]: '0.06em', padding: '0.42em 0.62em 0.5em' } : undefined}>
        <span className="extrude block text-foam" style={{ ['--side' as string]: '#D93A72' }}>TV PARTY</span>
        <span className="extrude block text-beer" style={{ fontSize: '1.32em', marginTop: '0.02em', letterSpacing: '0.04em' }}>GAMES</span>
        {bulbs && (
          <span className="absolute" style={{ inset: '0.15em' }} aria-hidden>
            {dots.map((pos, i) => (
              <i key={i} className="absolute block bg-beer"
                style={{ ...pos, width: '0.09em', height: '0.09em', margin: '-0.045em', animation: 'bulbs 1s infinite', animationDelay: i % 2 ? '-0.5s' : '0s' }} />
            ))}
          </span>
        )}
      </span>
    </h1>
  );
}
