import { describe, expect, it } from 'vitest';
import { LINKS, parseRoute } from './router';

describe('parseRoute', () => {
  it('retrouve chaque écran depuis son lien', () => {
    expect(parseRoute('')).toEqual({ screen: 'home' });
    expect(parseRoute(LINKS.home)).toEqual({ screen: 'home' });
    expect(parseRoute(LINKS.locations)).toEqual({ screen: 'locations' });
    expect(parseRoute(LINKS.scan)).toEqual({ screen: 'scan' });
    expect(parseRoute(LINKS.settings)).toEqual({ screen: 'settings' });
    expect(parseRoute(LINKS.item('a/b'))).toEqual({ screen: 'item', id: 'a/b' });
  });

  it('revient à l’accueil pour un lien inconnu', () => {
    expect(parseRoute('#/nimporte')).toEqual({ screen: 'home' });
    expect(parseRoute('#/exemplaire')).toEqual({ screen: 'home' });
  });
});
