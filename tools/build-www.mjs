// Copia los archivos de la web a www/, que es la carpeta que Capacitor mete dentro del .apk.
// Uso: npm run build:www
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'www');
const files = ['index.html', 'styles.css', 'styles-extra.css', 'app.js', 'file-export.js', 'backup.js', 'weight-history.js', 'tracks-store.js', 'app-update.js', 'changelog.js', 'weight-chart.js', 'changelog-ui.js', 'gym-motivation.js', 'settings-blocks.js', 'info-hints-data.js', 'info-hints.js', 'weight-xlsx.js', 'weight-extras.js', 'ranges.js', 'chart-ranges.js', 'gym.js', 'gym-workout.js', 'gym-hevy.js', 'gym-exercise-page.js', 'gym-rest-state.js', 'gym-active-backup.js', 'gym-portability.js', 'gym-history-search.js', 'gym-dashboard-analysis.js', 'gym-summary-comparison.js', 'routine-history.js', 'gym-routine-page.js', 'routine-templates.js', 'routine-templates-ui.js', 'body-map.js', 'muscle-pop.js', 'exercise-guide.js', 'exercise-tabs.js', 'exercise-insights.js', 'exercise-catalog.js', 'exercise-images.js', 'exercise-image-match.js', 'exercise-bank.js', 'exercise-bank-match.js', 'exercise-thumbs.js', 'exercise-bank-picker.js', 'exercise-bank-filter.js', 'exercise-muscle-guess.js', 'exercise-regions.js', 'exercise-picker-search.js', 'exercise-picker-filters.js', 'gym-exercise-enhancements.js', 'gym-exercise-picker.js', 'gym-muscle-search.js', 'run-ui.js', 'run-activity.js', 'run-record.js', 'run-native-gps.js', 'run-intervals-ui.js', 'run-insights.js', 'run-shoes-ui.js', 'map-view.js', 'run-routes-ui.js', 'gymcalc.js', 'warmup.js', 'warmup-ui.js', 'exercise-records.js', 'plateau.js', 'gym-plus.js', 'gym-calendar-calc.js', 'workout-muscle.js', 'gym-calendar.js', 'gym-units.js', 'geo.js', 'gpx.js', 'run-stats.js', 'intervals.js', 'run-predict.js', 'run-compare.js', 'shoes.js', 'route-plan.js', 'body.js', 'photos-store.js', 'photos.js', 'photos-ui.js', 'photos-calendar.js', 'photos-compare.js', 'photos-zip.js', 'photos-backup.js', 'photo-folder.js', 'native.js', 'nutri.js', 'foods.js', 'prepared-foods.js', 'foods-db.js', 'foods-usda.js', 'diet.js', 'diet-option-editor.js', 'diet-foods.js', 'diet-adjustment.js', 'diet-adjustment-ui.js', 'activity-ui.js', 'health-import.js', 'health-note.js', 'health-ui.js', 'links-ui.js', 'links-guide.js', 'text.js', 'dates.js', 'num.js', 'steps.js', 'home.js', 'steps-page.js', 'steps-calendar.js', 'steps-calendar-ui.js', 'steps-xlsx.js', 'steps-hours.js', 'steps-day-ui.js', 'steps-compare.js', 'steps-goal.js', 'steps-badges.js', 'steps-weight.js', 'week-summary.js', 'steps-insights-ui.js', 'steps-badges-ui.js', 'week-summary-ui.js', 'weigh-nudge.js', 'apk-version.js', 'apk-update-ui.js', 'apk-notice.js', 'manifest.webmanifest', 'sw.js'];

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of files) cpSync(join(root, f), join(out, f));
cpSync(join(root, 'icons'), join(out, 'icons'), { recursive: true });
cpSync(join(root, 'img'), join(out, 'img'), { recursive: true });
cpSync(join(root, 'vendor'), join(out, 'vendor'), { recursive: true });
cpSync(join(root, 'native', 'offline.html'), join(out, 'offline.html'));
console.log('www/ lista:', files.length + 2, 'elementos');
