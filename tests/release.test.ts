import { describe, expect, it } from 'vitest';
import { launchLevel } from '../src/release';
import { Game } from '../src/game';
import { LEVELS } from '../src/levels';
import { NO_INPUT } from '../src/sim';
import { BestStore, readCampaignState, writeCampaign, CAMPAIGN_KEY } from '../src/storage';
import { TUNE } from '../src/tunables';
import { memoryStorage } from './helpers';

describe('release launch and replay', () => {
  it.each([null, '', 'NaN', 'Infinity', '0', '10', '2.5', '-3'])('uses Stage 1 for invalid level %s', (raw) => {
    expect(launchLevel(raw, 9)).toBe(0);
  });
  it.each([1,2,3,4,5,6,7,8,9])('selects Stage %i', (n) => {
    expect(launchLevel(String(n), 9)).toBe(n - 1);
  });
  it('only offers recorded stages and keeps campaign progress intact during practice', () => {
    const storage = memoryStorage();
    writeCampaign(storage, { level: 3, banked: 4000, carry: 4 });
    const original = storage.getItem(CAMPAIGN_KEY);
    new BestStore(storage, LEVELS[0]!.bestKey).record({ score: 100, atoms: 1, timeTicks: 60 });
    const game = new Game(LEVELS, TUNE, storage, { intro: false, saveCampaign: false, stageCards: true });
    expect(game.completedLevels()).toEqual([0]);
    expect(game.startPractice(1)).toBe(false);
    expect(game.startPractice(0)).toBe(true);
    expect(game.practice).toBe(true);
    expect(game.hasNext).toBe(false);
    expect(game.standalone).toBe(true);
    expect(game.stageReady).toBe(false);
    for (let i = 0; i < 120; i++) game.step(NO_INPUT);
    expect(game.stageReady).toBe(true);
    expect(game.dismissStageCard()).toBe(true);
    game.sim.mode = 'cleared';
    game.step(NO_INPUT);
    expect(game.phase).toBe('results');
    expect(storage.getItem(CAMPAIGN_KEY)).toBe(original);
    game.resetForTitle();
    expect(game.practice).toBe(false);
    game.resumeCampaign(readCampaignState(storage, LEVELS.length).save!);
    expect(game.levelIndex).toBe(3);
    expect(game.shownScore).toBe(4000);
  });
});
