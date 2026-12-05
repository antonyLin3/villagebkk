import { Router } from 'express';
import { createAvatar, createLogin, createLogout, postRebuild, getStream, putLook, putWorld } from '../controllers/village.controller.js';

const router = Router();
// Only this site's own pages may change anything. Browsers say where a request comes from; a page on
// another site (or another port of this computer) is turned away, so it cannot log someone out or spend model calls.
router.use((req, res, next) =>
  req.method === 'GET' || ['same-origin', undefined].includes(req.get('sec-fetch-site'))
    ? next()
    : res.status(403).json({ error: 'That request did not come from the village page.' }),
);
router.get('/stream', getStream);
router.post('/avatars', createAvatar);
router.post('/login', createLogin);
router.post('/logout', createLogout);
router.post('/rebuild', postRebuild);
router.put('/world', putWorld);
router.put('/look', putLook);

export default router;
