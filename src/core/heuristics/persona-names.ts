export const personaNames = {
  BSLQ: 'personaDayShipper',
  BSLD: 'personaDayArchitect',
  BSOQ: 'personaNightShipper',
  BSOD: 'personaNightArchitect',
  BDLQ: 'personaLaunchLead',
  BDLD: 'personaDayForeman',
  BDOQ: 'personaNightLead',
  BDOD: 'personaNightForeman',
  ESLQ: 'personaDayScout',
  ESLD: 'personaDayResearcher',
  ESOQ: 'personaNightScout',
  ESOD: 'personaNightResearcher',
  EDLQ: 'personaDayNavigator',
  EDLD: 'personaExpeditionLead',
  EDOQ: 'personaNightNavigator',
  EDOD: 'personaNightExpeditionLead',
} as const;

export function personaNameKey(code: string) {
  return Object.hasOwn(personaNames, code)
    ? personaNames[code as keyof typeof personaNames]
    : undefined;
}
