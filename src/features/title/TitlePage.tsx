import { useState } from 'react';
import { useCatalog, useServices, useTmdb } from '../../app/context';
import { useSheetNav } from '../../app/nav';
import {
  commitMessage,
  removeItem,
  setKind,
  setStatus,
} from '../../shared/domain/catalog';
import type { Kind, Media } from '../../shared/domain/types';
import { useTitleDetails } from '../../shared/tmdb/queries';
import { buttonClass } from '../../shared/ui/buttonClass';
import { ConfirmButton } from '../../shared/ui/ConfirmButton';
import { EmptyState } from '../../shared/ui/EmptyState';
import { NavRow } from '../../shared/ui/NavRow';
import { Skeleton } from '../../shared/ui/Skeleton';
import { Credits } from './Credits';
import { KindSelect } from './KindSelect';
import { StatusPicker } from './StatusPicker';
import { TagPicker } from './TagPicker';
import { TitleHeader } from './TitleHeader';

/** A film or a series: kind, status, tags and what TMDB knows about it. */
export function TitlePage(props: { media: Media; id: number }) {
  const { media, id } = props;
  const itemId = `${media}:${id}`;
  const services = useServices();
  const { catalog } = useCatalog();
  const nav = useSheetNav();
  const hasKey = useTmdb() !== null;
  const details = useTitleDetails(media, id);
  const [draftKind, setDraftKind] = useState<Kind | null>(null);

  const mine = catalog.items.find((i) => i.id === itemId);
  const base =
    mine ??
    (nav.item?.id === itemId ? nav.item : undefined) ??
    details.data?.item;

  if (!base) {
    return (
      <>
        <h2 id="sheet-title" className="sr-only">
          {media === 'tv' ? 'Сериал' : 'Фильм'}
        </h2>
        {!hasKey ? (
          <EmptyState title="Нужен ключ TMDB">
            Чтобы открыть эту страницу, добавьте ключ в настройках.
          </EmptyState>
        ) : details.isError ? (
          <p className="m-0 text-[13px] text-mauve-400">
            {details.error.message}
          </p>
        ) : (
          <Skeleton lines={4} testId="credits-skeleton" />
        )}
        <NavRow />
      </>
    );
  }

  const kind = mine?.kind ?? draftKind ?? base.kind;
  const now = () => new Date().toISOString();

  return (
    <>
      <TitleHeader
        item={base}
        extra={details.data?.extra ?? ''}
        rating={details.data?.rating ?? base.rating ?? null}
        overview={base.overview || details.data?.item.overview || ''}
        kindSelect={
          <KindSelect
            value={kind}
            onChange={(next) => {
              if (mine) {
                services.catalog.change(
                  setKind(mine.id, next, now()),
                  commitMessage.kind(mine.title),
                );
              } else {
                setDraftKind(next);
              }
            }}
          />
        }
      />
      <StatusPicker
        value={mine?.status}
        onPick={(s) => {
          services.catalog.change(
            setStatus(base, s.key, kind, now()),
            commitMessage.status(s.name, base.title),
          );
          services.notify(`«${base.title}» → ${s.name}`);
        }}
      />
      <TagPicker item={mine} />
      <Credits media={media} id={id} />
      <NavRow
        extra={
          <>
            <a
              className={buttonClass('ghost')}
              href={`https://www.themoviedb.org/${media}/${id}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              TMDB
            </a>
            {mine && (
              <ConfirmButton
                label="Удалить"
                confirmLabel="Точно удалить?"
                onConfirm={() => {
                  services.catalog.change(
                    removeItem(mine.id),
                    commitMessage.remove(mine.title),
                  );
                  services.notify('Удалено');
                  if (nav.depth > 1) nav.back();
                  else nav.close();
                }}
              />
            )}
          </>
        }
      />
    </>
  );
}
