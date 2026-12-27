import type { DetectorRule } from '../types';
import { awsAccessKeyIdRule } from './aws';
import { databaseUrlRule } from './database_url';
import {
  defaultMvpRules,
  githubPatClassicRule,
  githubPatFineGrainedRule,
} from './github_pat';
import { jwtRule } from './jwt';
import { openaiApiKeyRule } from './openai';

export * from './aws';
export * from './database_url';
export * from './github_pat';
export * from './jwt';
export * from './openai';

/**
 * Default built-in rule set covering supported credentials and credential-bearing database URLs.
 */
export const defaultRules: readonly DetectorRule[] = [
  ...defaultMvpRules,
  openaiApiKeyRule,
  awsAccessKeyIdRule,
  jwtRule,
  databaseUrlRule,
];

export {
  awsAccessKeyIdRule,
  githubPatClassicRule,
  githubPatFineGrainedRule,
  openaiApiKeyRule,
};
