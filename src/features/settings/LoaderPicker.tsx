import { useState } from 'react';
import { useServices } from '../../app/context';
import {
  DEFAULT_LOADER,
  LOADER_DEMO,
  type LoaderChoice,
} from '../../app/loader';
import { Button } from '../../shared/ui/Button';
import { Chip } from '../../shared/ui/Chip';

const ANIMS: [LoaderChoice['anim'], string][] = [
  ['wave', 'Волна'],
  ['neon', 'Неон'],
  ['film', 'Плёнка'],
];
const EXITS: [LoaderChoice['exit'], string][] = [
  ['fly', 'На место логотипа'],
  ['fade', 'Растворение'],
];

/**
 * Which loader this device shows, while one is being chosen: index.html reads the choice
 * (`loader`) before the scripts. «Показать» reloads the site with the loader held.
 */
export function LoaderPicker() {
  const { kv } = useServices();
  const [choice, setChoice] = useState(() =>
    kv.get<LoaderChoice>('loader', DEFAULT_LOADER),
  );
  const pick = (next: LoaderChoice) => {
    setChoice(next);
    kv.set('loader', next);
  };
  return (
    <section
      aria-labelledby="loader-title"
      className="mt-7 border-t border-mauve-800 pt-[18px]"
    >
      <h3
        id="loader-title"
        className="m-0 text-[13px] font-bold text-mauve-400"
      >
        Лоадер
      </h3>
      <p className="m-0 mt-1 text-[13px] text-mauve-400">
        Пока выбираем: анимация логотипа при загрузке и как он уходит.
        «Показать» перезагружает сайт и держит лоадер 3 секунды.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {ANIMS.map(([anim, name]) => (
          <Chip
            key={anim}
            pressed={choice.anim === anim}
            onClick={() => pick({ ...choice, anim })}
          >
            {name}
          </Chip>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {EXITS.map(([exit, name]) => (
          <Chip
            key={exit}
            pressed={choice.exit === exit}
            onClick={() => pick({ ...choice, exit })}
          >
            {name}
          </Chip>
        ))}
      </div>
      <Button
        variant="ghost"
        className="mt-3"
        onClick={() => {
          try {
            sessionStorage.setItem(LOADER_DEMO, '1');
          } catch {
            /* storage blocked: the loader goes as soon as it can */
          }
          location.assign(import.meta.env.BASE_URL);
        }}
      >
        Показать
      </Button>
    </section>
  );
}
