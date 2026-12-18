import { useCatalog } from '../../app/context';
import type { Item } from '../../shared/domain/types';
import { usePersonPage } from '../../shared/tmdb/queries';
import { Block } from '../../shared/ui/Block';
import { NavRow } from '../../shared/ui/NavRow';
import { PersonPhoto } from '../../shared/ui/PersonPhoto';
import { Skeleton } from '../../shared/ui/Skeleton';
import { TitleCard } from '../catalog/TitleCard';

function Filmography(props: { title: string; items: Item[] }) {
  if (!props.items.length) return null;
  return (
    <Block title={`${props.title} · ${props.items.length}`}>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-2.5">
        {props.items.map((item) => (
          <TitleCard key={item.id} item={item} sizes="110px" mini showStatus />
        ))}
      </div>
    </Block>
  );
}

/** A director or an actor: photo, birth line, bio and filmography, the bigger part first. */
export function PersonPage(props: { id: number }) {
  const person = usePersonPage(props.id);
  const { catalog } = useCatalog();

  if (!person.data) {
    return (
      <>
        <h2 id="window-title" tabIndex={-1} className="sr-only">
          Человек
        </h2>
        {person.isError ? (
          <p className="m-0 text-[13px] text-mauve-400">
            {person.error.message}
          </p>
        ) : (
          <Skeleton lines={4} testId="person-skeleton" />
        )}
        <NavRow />
      </>
    );
  }

  const p = person.data;
  const own = new Set(
    [...p.directed, ...p.acted]
      .map((i) => i.id)
      .filter((id) => catalog.items.some((m) => m.id === id)),
  );
  const directed = <Filmography title="Режиссёр" items={p.directed} />;
  const acted = <Filmography title="Актёр" items={p.acted} />;
  return (
    <>
      <div className="flex gap-4">
        <PersonPhoto
          person={p}
          sizes="96px"
          className="w-24 flex-none self-start text-3xl"
        />
        <div>
          <h2
            id="window-title"
            tabIndex={-1}
            className="m-0 mb-1.5 font-display text-xl leading-[1.15] font-bold"
          >
            {p.name}
          </h2>
          <div className="text-[13px] leading-tight text-mauve-400">
            {[p.born, p.place].filter(Boolean).join(' · ')}
          </div>
          {own.size > 0 && (
            <div className="mt-1.5 text-[13px] leading-tight font-bold text-mauve-300">
              В ваших списках: {own.size}
            </div>
          )}
          {p.bio && (
            <p className="m-0 mt-3 line-clamp-5 text-sm text-mauve-400">
              {p.bio}
            </p>
          )}
        </div>
      </div>
      {p.directed.length >= p.acted.length ? (
        <>
          {directed}
          {acted}
        </>
      ) : (
        <>
          {acted}
          {directed}
        </>
      )}
      <NavRow />
    </>
  );
}
