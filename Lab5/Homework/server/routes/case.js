import { Router } from 'express';
import { CASE_TIMELINE } from '../data/caseTimeline.js';

export const caseRouter = Router();

caseRouter.get('/api/v2/case/timeline', (req, res) => res.json(CASE_TIMELINE));
