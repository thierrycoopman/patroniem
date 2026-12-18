import { formatNumber } from '../../shared/format.ts'

export const discoveries = {
  time: 'Wie leefde toen?',
  timeHint: 'Kies een gebeurtenis of verschuif het jaar.',
  yearHint: 'Verschuif het jaar om te zien wie toen leefde.',
  timeLabel: (name: string) => 'Jaar in het leven van ' + name,
  event: 'Gebeurtenis',
  yearOnly: 'Kies een gebeurtenis',
  family: 'Familie en betrokkenen',
  inYear: (year: number) => 'In ' + year,
  alive: 'Leefde toen',
  before: 'Nog niet geboren',
  after: 'Al overleden',
  uncertain: 'Onzeker',
  yearSummary: (year: number, count: number) =>
    count === 1
      ? 'In ' + year + ' leefde één persoon uit dit overzicht.'
      : 'In ' + year + ' leefden ' + formatNumber(count) + ' personen uit dit overzicht.',
  roleHint:
    'De bron noemt de personen met een vetgedrukte rol. Wie toen leefde, was er niet noodzakelijk bij.',
  named: 'Vermeld',
  sourceRole: 'In de bron',
  more: 'Meer personen tonen',
  firstSource: 'Eerste bron',
  secondSource: 'Tweede bron',
  compare: 'Wie zien we terug?',
  other: 'Vergelijk met',
  connections: 'Hoe zijn ze verwant?',
  from: 'Van',
  to: 'Naar',
  pathHint: 'De stamboom toont deze verbinding. De bron hoeft geen familieband te vermelden.',
  openPath: 'Bekijk de verwantschap',
  noPath: 'Binnen acht stappen is geen verbinding gevonden.',
}
