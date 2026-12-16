import { useTmdb } from '../../app/context';
import type { Media } from '../../shared/domain/types';
import { useTitleDetails } from '../../shared/tmdb/queries';
import { Avatar } from '../../shared/ui/Avatar';
import { Skeleton } from '../../shared/ui/Skeleton';
import { TitleCard } from '../catalog/TitleCard';
import { Block, Strip } from '../../shared/ui/Block';

/** Directors or creators, cast and similar titles from TMDB. */
export function Credits(props: { media: Media; id: number }) {
  const hasKey = useTmdb() !== null;
  const details = useTitleDetails(props.media, props.id);
  if (!hasKey) return null;
  if (details.isError) {
    return (
      <p className="m-0 mt-[18px] text-[13px] text-violet-300">
        {details.error.message}
      </p>
    );
  }
  if (!details.data) return <Skeleton testId="credits-skeleton" />;
  const { people, cast, similar } = details.data;
  return (
    <>
      {people.list.length > 0 && (
        <Block title={people.label}>
          <Strip>
            {people.list.map((p) => (
              <Avatar key={p.id} person={p} />
            ))}
          </Strip>
        </Block>
      )}
      {cast.length > 0 && (
        <Block title="В ролях">
          <Strip>
            {cast.map((p) => (
              <Avatar key={p.id} person={p} />
            ))}
          </Strip>
        </Block>
      )}
      {similar.length > 0 && (
        <Block title="Похожее">
          <Strip>
            {similar.map((item) => (
              <TitleCard
                key={item.id}
                item={item}
                sizes="92px"
                mini
                showStatus
              />
            ))}
          </Strip>
        </Block>
      )}
    </>
  );
}
