import { Router } from 'express';
import { createAvatar, createIslandPreview, createLogin, createLogout, createTalk, getStream, getVillage, postRebuild, putIsland, putLook, putThings, putWorld } from '../controllers/village.controller.js';

const router = Router();
// Only this site's own pages may change anything. Browsers say where a request comes from; a page on
// another site (or another port of this computer) is turned away, so it cannot log someone out or spend model calls.
// An older browser that does not say is judged by its Origin; only a client that sends neither (not a browser,
// so it carries nobody's cookie) is let through.
router.use((req, res, next) => {
  const site = req.get('sec-fetch-site');
  const origin = req.get('origin');
  const ours = site ? site === 'same-origin' : !origin || origin.split('//')[1] === req.get('host');
  return req.method === 'GET' || ours ? next() : res.status(403).json({ error: 'That request did not come from the village page.' });
});
router.get('/stream', getStream);
router.get('/village', getVillage);
router.post('/avatars', createAvatar);
router.post('/login', createLogin);
router.post('/logout', createLogout);
router.post('/rebuild', postRebuild);
router.put('/world', putWorld);
router.put('/look', putLook);
router.put('/things', putThings);
router.post('/talk', createTalk);
router.post('/island', createIslandPreview);
router.put('/island', putIsland);

export default router;
