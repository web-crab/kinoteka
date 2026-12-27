// Сборка сайта для стенда замеров: без PWA, адреса постеров с меткой захода, база — заглушка,
// которую сервер стенда заменяет на адрес варианта. Запускает её stand.mjs.
import {
  mergeConfig,
  type Plugin,
  type PluginOption,
  type UserConfig,
} from 'vite';

const URL_END = '${size}${path}`';

/** Каждый заход грузит постеры впервые: метку ставит harness.js. */
const freshPosters = (): Plugin => ({
  name: 'tv-perf:fresh-posters',
  enforce: 'pre',
  transform(code, id) {
    if (!/\/src\/backend\/(real|fake)\.ts$/.test(id)) return null;
    if (!code.includes(URL_END))
      this.error(`${id}: адрес постера изменился, поправьте scripts/tv-perf`);
    return code.replace(
      URL_END,
      "${size}${path}?v=${localStorage.getItem('kt-perf.visit') ?? ''}`",
    );
  },
});

/**
 * Момент, когда картинка нарисована, а не только загружена (Element Timing): по нему стенд
 * видит мигание постеров у страницы, которую нарисовали заново.
 */
const timedPictures = (): Plugin => ({
  name: 'tv-perf:timed-pictures',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('/src/shared/ui/TmdbImage.tsx')) return null;
    if (!code.includes('alt=""'))
      this.error(`${id}: картинка изменилась, поправьте scripts/tv-perf`);
    return code.replace('alt=""', 'alt="" {...{ elementtiming: "picture" }}');
  },
});

const root = process.env.TV_PERF_ROOT!;
const { default: project } = (await import(`${root}/vite.config.ts`)) as {
  default: UserConfig;
};
const plugins = (project.plugins as PluginOption[])
  .flat(9)
  .filter((p) => !(p && 'name' in p && p.name.includes('pwa')));

export default mergeConfig(
  { ...project, plugins: [] },
  {
    root,
    base: '/__base__/',
    plugins: [plugins, freshPosters(), timedPictures()],
  },
);
