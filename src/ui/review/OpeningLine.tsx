import type { OpeningName } from '../../openings/book';

/** The opening on the board so far, on one line. Long names are cut short; the title has all of it. */
export function OpeningLine({ name }: { name: OpeningName | null }) {
  return (
    <p className="opening-line" title={name?.name}>
      {name ? (
        <>
          <span className="opening-eco">{name.eco}</span> · {name.name}
        </>
      ) : (
        'Starting position'
      )}
    </p>
  );
}
