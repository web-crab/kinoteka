/** Имя сайта; названия мест над карточками берут его кегль и шрифт (`PlaceTitle`). */
export function Logo() {
  return (
    <h1 className="font-display text-2xl leading-[1.05] font-bold tracking-[-0.01em]">
      Кино
      <i className="text-accent not-italic">тека</i>
    </h1>
  );
}
