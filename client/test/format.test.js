import { describe, expect, it } from 'vitest';
import { TRANSITIONS } from '../../server/src/services/transitions.js';
import { ACTIONS, PATH, STATUS, ago, closing, daysUntil, localInput, money, place, plural, timeRange } from '../src/utils/format.js';

describe('money and places', () => {
  it('groups rupees the Indian way', () => expect(money(125000)).toContain('1,25,000'));
  it('says unpaid instead of zero', () => expect(money(0)).toBe('Unpaid'));
  it('leaves the city out of remote roles', () => {
    expect(place({ city: 'Pune', mode: 'remote' })).toBe('Remote');
    expect(place({ city: 'Pune', mode: 'hybrid' })).toBe('Pune, hybrid');
  });
  it('counts one and many', () => {
    expect(plural(1, 'week')).toBe('1 week');
    expect(plural(3, 'company', 'companies')).toBe('3 companies');
  });
});

describe('dates', () => {
  const now = new Date(2027, 0, 10, 23, 30);
  it('counts whole days, however late in the evening it is', () => {
    expect(daysUntil('2027-01-10', now)).toBe(0);
    expect(daysUntil('2027-01-11', now)).toBe(1);
  });
  it('describes a deadline that is today or has passed', () => {
    expect(closing('2027-01-10', now)).toMatch(/today/i);
    expect(closing('2027-01-09', now)).toMatch(/closed/i);
  });
  it('describes the past in plain words', () => expect(ago(new Date(2027, 0, 8, 12), now)).toBe('2 days ago'));
});

describe('the website and the API agree', () => {
  const moves = Object.values(TRANSITIONS).flatMap((role) => Object.entries(role).flatMap(([from, list]) => list.map((to) => [from, to])));
  it('has a label for every stage and a button for every move the API allows', () => {
    for (const [from, to] of moves) {
      expect(STATUS[from]?.label, from).toBeTruthy();
      expect(STATUS[to]?.label, to).toBeTruthy();
      expect(ACTIONS[to], to).toBeTruthy();
    }
  });
  it('shows progress in an order the API allows', () => {
    for (let i = 1; i < PATH.length; i += 1) expect(moves).toContainEqual([PATH[i - 1], PATH[i]]);
  });
});

describe('interview times', () => {
  it('gives a time input the local time, and reads it back as the same moment', () => {
    const start = new Date(2027, 0, 5, 15, 0);
    expect(localInput(start)).toBe('2027-01-05T15:00');
    expect(new Date(localInput(start.toISOString())).getTime()).toBe(start.getTime());
  });
  it('shows when it ends, past noon too', () => expect(timeRange(new Date(2027, 0, 5, 11, 45), 30)).toMatch(/5 Jan.*11:45 am to 12:15 pm/i));
});
